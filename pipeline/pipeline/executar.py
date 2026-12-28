"""Uma execução do pipeline: decide, recolhe, valida, junta e grava.

Princípios:
- Cada pedido a uma fonte é feito no máximo uma vez por execução, mesmo que
  sirva várias séries (deduplicação).
- Cada série falha sozinha: uma fonte em baixo não impede as outras.
- Se algo falhar, os dados anteriores ficam intactos e o estado diz porquê.
"""

from __future__ import annotations

import os
import sys
import time

import hashlib
import json
import logging
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path

from . import agenda, armazenamento, catalogo, distritos, indice, mapas
from .adapters import (
    Contexto,
    RespostaInesperada,
    Tabela,
    chave_pedido,
    obter_adaptador,
    periodos_estimados,
    selecionar,
)
from .modelos import Definicao, FicheiroSerie, agora_utc, iso, url_do_valor
from .periodos import PeriodoInvalido, chave as chave_periodo
from .rede import Cliente, FonteIndisponivel, PedidoInvalido
from .validacao import validar

log = logging.getLogger("pipeline")

# Uma série que falha fica com o último valor válido e volta a ser tentada na execução
# seguinte. Só se assinala a execução como falhada (o GitHub envia então um email)
# quando a mesma série falha há pelo menos estes dias: um soluço da fonte resolve-se
# sozinho e não precisa de ninguém.
DIAS_ATE_ALERTA = 3
# Dias seguidos sem a fonte publicar um período recente que o site mostra, até o site o retirar
DIAS_ATE_RETIRAR = 3
# Pedidos da verificação semanal de revisões por execução (o resto fica para a seguinte).
LIMITE_REVISOES_POR_EXECUCAO = 120
# Depois deste tempo a fazer pedidos, a execução não começa pedidos novos (as séries que faltam
# voltam na execução seguinte). O GitHub cancela a execução aos 90 minutos.
TEMPO_MAXIMO_PEDIDOS = timedelta(minutes=30)


@dataclass
class ResultadoSerie:
    id: str
    acao: str                    # "ignorada", "sem alteracoes", "atualizada", "falhou", "por confirmar"
    motivo: str = ""
    estado: str | None = None
    novos_periodos: list[str] = field(default_factory=list)
    revisoes: int = 0
    avisos: list[str] = field(default_factory=list)
    erros: list[str] = field(default_factory=list)
    persistente: bool = False    # falha há DIAS_ATE_ALERTA dias ou mais
    essencial: bool = False      # a série principal de uma página do site (tem slug)


@dataclass
class Relatorio:
    momento: str
    pedidos_feitos: int = 0
    series: list[ResultadoSerie] = field(default_factory=list)
    ficheiros_alterados: list[str] = field(default_factory=list)
    avisos: list[str] = field(default_factory=list)

    @property
    def falhas(self) -> list[ResultadoSerie]:
        return [s for s in self.series if s.acao == "falhou"]

    @property
    def alertas(self) -> list[ResultadoSerie]:
        """Falhas que já duram o suficiente para merecer um alerta."""
        return [s for s in self.falhas if s.persistente]

    @property
    def alertas_essenciais(self) -> list[ResultadoSerie]:
        """Os alertas das séries principais das páginas: só estes deixam a execução "falhada".
        As outras (comparações com outros países, vistas, distritos) aparecem no resumo semanal
        (workflow "Resumo das falhas"), porque a página continua a mostrar o último valor bom."""
        return [s for s in self.alertas if s.essencial]

    def texto(self) -> str:
        linhas = [f"Execução {self.momento} — {self.pedidos_feitos} pedido(s) às fontes"]
        linhas += [f"  aviso: {a}" for a in self.avisos]
        for s in self.series:
            extra = f" | novos: {_lista_curta(s.novos_periodos)}" if s.novos_periodos else ""
            extra += f" | revisões: {s.revisoes}" if s.revisoes else ""
            marca = f" (a falhar há {DIAS_ATE_ALERTA} dias ou mais{', série principal' if s.essencial else ''})" if s.persistente else ""
            linhas.append(f"  [{s.acao}] {s.id}: {s.motivo}{extra}{marca}")
            linhas += [f"      aviso: {a}" for a in s.avisos]
            linhas += [f"      erro: {e}" for e in s.erros]
        linhas.append(
            f"Falhas: {len(self.falhas)} (a durar há {DIAS_ATE_ALERTA} dias ou mais: {len(self.alertas)}, "
            f"das quais em séries principais: {len(self.alertas_essenciais)})"
        )
        linhas.append(f"Ficheiros alterados: {len(self.ficheiros_alterados)}")
        return "\n".join(linhas)


def _lista_curta(periodos: list[str], maximo: int = 6) -> str:
    """Na primeira recolha chegam centenas de períodos; basta o primeiro, o último e quantos."""
    if len(periodos) <= maximo:
        return ", ".join(periodos)
    return f"{periodos[0]} … {periodos[-1]} ({len(periodos)} períodos)"


def _guardar_bruto(pasta_dados: Path, chave: str, tabela: Tabela, momento: str) -> None:
    """Guarda a resposta original fora do Git (data/brutos/), para auditoria."""
    if tabela.bruto is None:
        return
    nome = hashlib.sha1(chave.encode()).hexdigest()[:12]
    pasta = pasta_dados / "brutos"
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / f"{nome}.txt").write_text(f"# {chave}\n# {tabela.url}\n# {momento}\n{tabela.bruto}", encoding="utf-8")


def _registar_falha(f: FicheiroSerie, estado: str, mensagem: str, momento: str) -> None:
    f.estado = estado  # type: ignore[assignment]
    f.mensagem_estado = mensagem
    f.datas.ultima_tentativa = momento
    f.datas.falha_desde = f.datas.falha_desde or momento


def _falha_persistente(f: FicheiroSerie, agora: datetime) -> bool:
    if not f.datas.falha_desde:
        return False
    inicio = datetime.fromisoformat(f.datas.falha_desde.replace("Z", "+00:00"))
    return agora - inicio >= timedelta(days=DIAS_ATE_ALERTA)


def _e_data(texto: str) -> bool:
    """A data de publicação vem da fonte e aparece no site: só se aceita uma data ISO 8601."""
    if len(texto) > 40:
        return False
    try:
        datetime.fromisoformat(texto.replace("Z", "+00:00"))
    except ValueError:
        return False
    return True


def _processar(
    d: Definicao, f: FicheiroSerie, tabela: Tabela, agora: datetime, resultado: ResultadoSerie
) -> None:
    momento = iso(agora)
    datas_antes = f.datas.model_copy()
    f.datas.ultima_tentativa = momento

    if tabela.nao_modificado:
        f.datas.ultima_verificacao = momento
        f.datas.falha_desde = None
        f.estado, f.mensagem_estado = agenda.estado_depois_de_verificar(d, f.datas.ultimo_periodo, agora)
        resultado.acao, resultado.motivo, resultado.estado = "sem alteracoes", "a fonte indica que nada mudou", f.estado
        return

    try:
        novas = selecionar(tabela, d.fonte.seletor, d.frequencia, d.fonte.escala, d.fonte.aceitar_estimativas)
        estimados = set() if d.fonte.aceitar_estimativas else periodos_estimados(tabela, d.fonte.seletor, d.frequencia)
    except (RespostaInesperada, PeriodoInvalido) as e:
        _registar_falha(f, "validacao_falhou", f"Resposta da fonte em formato inesperado: {e}", momento)
        resultado.acao, resultado.erros, resultado.estado = "falhou", [str(e)], f.estado
        return

    validacao = validar(d, novas, f.observacoes, estimados)
    resultado.avisos = validacao.avisos
    if not validacao.aceite:
        _registar_falha(f, "validacao_falhou", "Dados novos rejeitados pela validação; mantido o último valor válido.", momento)
        resultado.acao, resultado.erros, resultado.estado = "falhou", validacao.erros, f.estado
        return

    juncao = armazenamento.juntar(f.observacoes, novas, momento)
    # Um valor já guardado que a fonte entretanto passou a dar só como estimativa deixou de existir como valor oficial:
    # sai, em vez de ficar no site um número que a fonte já não publica
    recebidos = {o.periodo for o in novas}
    retirados = {o.periodo for o in juncao.observacoes if o.periodo in estimados and o.periodo not in recebidos}
    if retirados:
        juncao.observacoes = [o for o in juncao.observacoes if o.periodo not in retirados]
        juncao.retirados = sorted(retirados)
        resultado.avisos.append(f"passaram a estimativa na fonte e saíram: {', '.join(juncao.retirados)}")
    # A fonte já não tem os períodos mais recentes que o site mostra: pode ser uma resposta antiga de um servidor dela. Se durar
    # vários dias, retirou-os (por exemplo, para os corrigir), e o site deixa de os mostrar.
    ultimo_recebido = max((chave_periodo(o.periodo, d.frequencia) for o in novas if o.valor is not None), default=None)
    a_mais = [
        o.periodo for o in juncao.observacoes
        if ultimo_recebido is not None and o.valor is not None and o.periodo not in recebidos
        and chave_periodo(o.periodo, d.frequencia) > ultimo_recebido
    ]
    if not a_mais:
        f.datas.retirado_desde = None
    elif f.datas.retirado_desde is None:
        f.datas.retirado_desde = momento
        resultado.avisos.append(f"a fonte deixou de publicar {', '.join(a_mais[:4])}; sai do site se durar {DIAS_ATE_RETIRAR} dias")
    elif agora - datetime.fromisoformat(f.datas.retirado_desde.replace("Z", "+00:00")) >= timedelta(days=DIAS_ATE_RETIRAR):
        juncao.observacoes = [o for o in juncao.observacoes if o.periodo not in a_mais]
        juncao.retirados = sorted({*juncao.retirados, *a_mais})
        f.datas.retirado_desde = None
        resultado.avisos.append(f"retirados pela fonte e retirados do site: {', '.join(a_mais[:4])}")
    f.observacoes = juncao.observacoes
    assinatura = armazenamento.assinatura(d)
    revisoes = armazenamento.revisoes_da_fonte(f, juncao.revisoes, assinatura)
    if len(revisoes) < len(juncao.revisoes):
        resultado.avisos.append(
            f"definição alterada no catálogo: {len(juncao.revisoes)} valores substituídos sem registo de revisão"
        )
    armazenamento.acrescentar_revisoes(f, revisoes)
    f.assinatura_fonte = assinatura
    f.ordenar()

    com_valor = [o.periodo for o in f.observacoes if o.valor is not None]
    f.datas.ultimo_periodo = com_valor[-1] if com_valor else None
    if tabela.atualizado_em and _e_data(tabela.atualizado_em):
        f.datas.publicado_pela_fonte = tabela.atualizado_em
    if f.datas.recolhido_em is None and com_valor:
        f.datas.entrou_no_site = momento
    if juncao.mudou or f.datas.recolhido_em is None:
        f.datas.recolhido_em = momento
    f.datas.ultima_verificacao = momento
    esperada = agenda.proxima_publicacao(d, f.datas.ultimo_periodo)
    f.datas.proxima_publicacao_esperada = esperada.isoformat() if esperada else None
    f.estado, f.mensagem_estado = agenda.estado_depois_de_verificar(d, f.datas.ultimo_periodo, agora)

    if d.fonte.adaptador == "derivada" and not juncao.mudou:
        # Recalculada em cada execução: sem mudanças, o ficheiro fica como estava
        # (senão cada execução gravaria uma data nova e geraria um commit inútil),
        # menos a data de publicação, que vem da versão de origem mais recente.
        publicado, retirado = f.datas.publicado_pela_fonte, f.datas.retirado_desde
        f.datas = datas_antes
        f.datas.retirado_desde = retirado
        if publicado and _e_data(publicado):
            f.datas.publicado_pela_fonte = publicado
    f.datas.falha_desde = None
    resultado.novos_periodos = juncao.novos_periodos
    resultado.revisoes = len(revisoes)
    resultado.estado = f.estado
    resultado.acao = "atualizada" if juncao.mudou else "sem alteracoes"
    resultado.motivo = resultado.motivo or ("dados novos aceites" if juncao.mudou else "sem dados novos")


def executar(
    raiz: Path,
    agora: datetime | None = None,
    apenas: set[str] | None = None,
    forcar: bool = False,
    incluir_por_confirmar: bool = False,
    cliente: Cliente | None = None,
) -> Relatorio:
    agora = agora or agora_utc()
    momento = iso(agora)
    pasta_catalogo, pasta_dados = raiz / "catalogo", raiz / "data"
    definicoes = catalogo.carregar(pasta_catalogo / "series.yaml")
    relatorio = Relatorio(momento=momento)

    proprio = cliente is None
    cliente = cliente or Cliente()

    # 0. Índices de atualização das fontes (o que mudou desde a última execução) -----
    ind = None
    if not forcar:
        usadas = [d for d in definicoes if (not apenas or d.id in apenas) and not (d.por_confirmar and not incluir_por_confirmar)]
        ind = indice.obter(
            cliente,
            {d.fonte.adaptador for d in usadas},
            [str(d.fonte.parametros.get("serie")) for d in usadas if d.fonte.adaptador == "bpstat" and d.fonte.parametros.get("serie")],
        )
        relatorio.avisos.extend(f"Índice de atualizações indisponível: {e}" for e in ind.erros)

    # 1. Decidir que séries verificar e agrupá-las por pedido -----------------
    grupos: dict[str, list[tuple[Definicao, FicheiroSerie, ResultadoSerie]]] = defaultdict(list)
    ficheiros: dict[str, FicheiroSerie] = {}
    for d in definicoes:
        if apenas and d.id not in apenas:
            continue
        r = ResultadoSerie(id=d.id, acao="ignorada")
        relatorio.series.append(r)
        if d.por_confirmar and not incluir_por_confirmar:
            r.acao, r.motivo = "por confirmar", "código ou formato ainda não confirmados na fonte (Fase 0)"
            continue
        f = armazenamento.ler(pasta_dados, d.id) or FicheiroSerie.novo(d)
        f.atualizar_metadados(d)
        ficheiros[d.id] = f
        if d.fonte.adaptador == "derivada":
            # Cálculo local e barato: refaz-se sempre, com os dados mais recentes das origens.
            verificar, motivo = True, "série derivada: recalculada em cada execução"
        else:
            verificar, motivo = agenda.deve_verificar(d, f if f.datas.ultimo_periodo else None, agora, ind)
        r.motivo = motivo
        if verificar or forcar:
            grupos[chave_pedido(d.fonte.adaptador, d.fonte.parametros)].append((d, f, r))

    # 1b. Repartir a verificação semanal por várias execuções ------------------
    # Todas as séries ficam com a verificação semanal no mesmo dia (a da semana anterior); de
    # uma só vez seriam centenas de pedidos e uma execução de mais de uma hora. Fazem-se as mais
    # antigas primeiro, até ao limite; as outras ficam para a execução seguinte (uma hora depois).
    if not forcar and not apenas:
        semanais = [k for k, m in grupos.items() if m[0][0].fonte.adaptador != "derivada" and all(r.motivo == agenda.MOTIVO_SEMANAL for _, _, r in m)]
        if len(semanais) > LIMITE_REVISOES_POR_EXECUCAO:
            semanais.sort(key=lambda k: min(f.datas.ultima_verificacao or "" for _, f, _ in grupos[k]))
            for k in semanais[LIMITE_REVISOES_POR_EXECUCAO:]:
                for _, _, r in grupos.pop(k):
                    r.motivo = "verificação semanal adiada para a próxima execução (limite de pedidos por execução)"

    # 2. Pedidos: em paralelo entre fontes diferentes, um de cada vez em cada fonte --------
    # Cada fonte (servidor) continua a receber um pedido de cada vez, com a pausa de cortesia;
    # mas o INE, o Eurostat e o Banco de Portugal são perguntados ao mesmo tempo, o que reduz o
    # tempo de cada execução (e os minutos gastos no GitHub) a cerca de um terço.
    # As séries derivadas vão no fim, para usarem os dados acabados de recolher.
    ordenados = sorted(grupos.items(), key=lambda kv: kv[1][0][0].fonte.adaptador == "derivada")
    progresso = bool(os.environ.get("PIPELINE_PROGRESSO"))
    inicio_pedidos = time.monotonic()
    feitos: set[str] = set()
    respostas: dict[str, Tabela | BaseException] = {}

    def contexto_de(membros) -> Contexto:
        verificacoes = [m[1].datas.ultima_verificacao for m in membros]
        desde = None
        if all(verificacoes) and not forcar:
            desde = min(datetime.fromisoformat(v.replace("Z", "+00:00")) for v in verificacoes if v)
        return Contexto(pasta_catalogo=pasta_catalogo, desde=desde, series=ficheiros)

    def pedir_fonte(lista: list[tuple[str, list]]) -> None:
        for chave, membros in lista:
            d0 = membros[0][0]
            # Tempo máximo: uma fonte lenta não pode atrasar as execuções seguintes. O que fica
            # por perguntar mantém a data da última verificação e volta na execução seguinte.
            if not forcar and not apenas and time.monotonic() - inicio_pedidos > TEMPO_MAXIMO_PEDIDOS.total_seconds():
                for _, _, r in membros:
                    r.motivo = "adiada para a próxima execução (tempo máximo da execução)"
                continue
            if progresso:
                print(f"[{d0.fonte.adaptador}] {d0.id} (+{len(membros) - 1})", file=sys.stderr, flush=True)
            try:
                respostas[chave] = obter_adaptador(d0.fonte.adaptador)(cliente, d0.fonte.parametros, contexto_de(membros))
            except BaseException as e:  # noqa: BLE001 - tratado a seguir, série a série
                respostas[chave] = e
            feitos.add(chave)

    por_fonte: dict[str, list] = defaultdict(list)
    for chave, membros in ordenados:
        if membros[0][0].fonte.adaptador != "derivada":
            por_fonte[membros[0][0].fonte.adaptador].append((chave, membros))
    # Em cada fonte, primeiro o que está há mais tempo por verificar: o que ficou adiado numa execução (fonte
    # lenta) vai à frente na seguinte, em vez de ficarem sempre para o fim as mesmas séries do catálogo.
    # (Com a mesma data mantém-se a ordem do catálogo.)
    for lista in por_fonte.values():
        lista.sort(key=lambda cm: min((m[1].datas.ultima_verificacao or "") for m in cm[1]))
    try:
        if len(por_fonte) <= 1:
            for lista in por_fonte.values():
                pedir_fonte(lista)
        else:
            with ThreadPoolExecutor(max_workers=len(por_fonte)) as ex:
                for fut in [ex.submit(pedir_fonte, lista) for lista in por_fonte.values()]:
                    fut.result()

        for chave, membros in ordenados:
            d0 = membros[0][0]
            if d0.fonte.adaptador == "derivada":
                # Cálculo local, depois de todas as recolhas.
                try:
                    respostas[chave] = obter_adaptador("derivada")(cliente, d0.fonte.parametros, contexto_de(membros))
                except BaseException as e:  # noqa: BLE001
                    respostas[chave] = e
                feitos.add(chave)
            if chave not in respostas:
                continue  # adiada (tempo máximo)
            relatorio.pedidos_feitos += 1
            tabela = respostas[chave]
            if isinstance(tabela, (KeyboardInterrupt, SystemExit)):
                raise tabela
            if isinstance(tabela, PedidoInvalido):
                for d, f, r in membros:
                    _registar_falha(f, "fonte_indisponivel", "A fonte recusou o pedido.", momento)
                    r.acao, r.erros, r.estado = "falhou", [f"pedido recusado (código errado?): {tabela}"], f.estado
                continue
            if isinstance(tabela, FonteIndisponivel):
                for d, f, r in membros:
                    _registar_falha(f, "fonte_indisponivel", "Fonte temporariamente indisponível; mantido o último valor válido.", momento)
                    r.acao, r.erros, r.estado = "falhou", [str(tabela)], f.estado
                continue
            if isinstance(tabela, (RespostaInesperada, ValueError, KeyError)):
                for d, f, r in membros:
                    _registar_falha(f, "validacao_falhou", f"Resposta da fonte em formato inesperado: {tabela}", momento)
                    r.acao, r.erros, r.estado = "falhou", [f"{type(tabela).__name__}: {tabela}"], f.estado
                continue
            if isinstance(tabela, BaseException):
                for d, f, r in membros:
                    _registar_falha(f, "validacao_falhou", "Erro inesperado ao ler a fonte; mantido o último valor válido.", momento)
                    r.acao, r.erros, r.estado = "falhou", [f"{type(tabela).__name__}: {tabela}"], f.estado
                continue
            _guardar_bruto(pasta_dados, chave, tabela, momento)
            for d, f, r in membros:
                try:
                    _processar(d, f, tabela, agora, r)
                except Exception as e:  # noqa: BLE001
                    _registar_falha(f, "validacao_falhou", "Erro inesperado ao tratar os dados; mantido o último valor válido.", momento)
                    r.acao, r.erros, r.estado = "falhou", [f"{type(e).__name__}: {e}"], f.estado
        # Valores por distrito e por concelho/região: só das séries com dados novos nesta
        # execução, das que tiveram a verificação semanal (revisões), das que ainda não os têm e
        # daquelas cujo indicador territorial o INE atualizou (data do catálogo do INE).
        # (As séries são verificadas várias vezes por dia; refazer os mapas de todas sempre
        # gastaria centenas de pedidos ao INE sem mudar nada.)
        verificadas = {
            d.id for chave, membros in grupos.items() if chave in feitos for d, _, r in membros
            if r.acao == "atualizada" or r.motivo == agenda.MOTIVO_SEMANAL or forcar
        }
        relatorio.ficheiros_alterados += distritos.atualizar(
            [d for d in definicoes if not apenas or d.id in apenas], verificadas, pasta_dados, pasta_catalogo, cliente,
        )
        # ... e por concelho ou região NUTS
        relatorio.ficheiros_alterados += mapas.atualizar(
            [d for d in definicoes if not apenas or d.id in apenas], verificadas, pasta_dados, pasta_catalogo, cliente,
        )
    finally:
        if proprio:
            cliente.fechar()

    for r in relatorio.series:
        if r.acao == "falhou" and r.id in ficheiros:
            r.persistente = _falha_persistente(ficheiros[r.id], agora)
            r.essencial = bool(ficheiros[r.id].slug)

    # 3. Gravar só o que mudou --------------------------------------------------
    # Todas as séries, não só as verificadas: o catálogo pode ter mudado textos,
    # unidades ou comparações sem que a fonte tenha publicado nada de novo.
    por_id = {d.id: d for d in definicoes}
    for serie_id in ficheiros:
        f = ficheiros[serie_id]
        if serie_id in por_id:
            f.atualizar_metadados(por_id[serie_id])  # a ligação para o valor depende do último período
            ligar_derivada(f, por_id[serie_id], por_id)
        if f.datas.ultimo_periodo is None and f.estado == "sem_dados" and not f.observacoes:
            continue
        if armazenamento.gravar(pasta_dados, f):
            relatorio.ficheiros_alterados.append(f"data/series/{serie_id}.json")

    if _gravar_estado(pasta_dados, definicoes):
        relatorio.ficheiros_alterados.append("data/estado.json")
    return relatorio


def ligar_derivada(f: FicheiroSerie, d: Definicao, por_id: dict[str, Definicao]) -> None:
    """Numa série encadeada (várias séries da fonte juntas), a ligação para o último valor é a
    da série mais recente da cadeia, que é de onde vem esse valor."""
    if d.fonte.adaptador != "derivada" or d.fonte.parametros.get("metodo") != "encadear":
        return
    ultima = (d.fonte.parametros.get("series") or [None])[-1]
    origem = por_id.get(ultima) if ultima else None
    if origem is None:
        return
    url = url_do_valor(origem, f.datas.ultimo_periodo)
    if url:
        f.fonte["url_valor"] = url
    if origem.fonte.escala != 1.0:
        f.fonte["escala"] = origem.fonte.escala


def _gravar_estado(pasta_dados: Path, definicoes: list[Definicao]) -> bool:
    """Resumo para a página /fontes: uma linha por série do catálogo."""
    linhas = []
    for d in definicoes:
        f = armazenamento.ler(pasta_dados, d.id)
        linhas.append({
            "id": d.id,
            "slug": d.slug,
            "nome": d.nome,
            "tema": d.tema,
            "fonte": d.fonte.entidade,
            "frequencia": d.frequencia,
            "por_confirmar": d.por_confirmar,
            "estado": f.estado if f else "sem_dados",
            "mensagem_estado": f.mensagem_estado if f else None,
            "datas": f.datas.model_dump() if f else None,
        })
    return armazenamento.escrever_json_por_linhas(pasta_dados / "estado.json", "series", linhas)


def relatorio_json(rel: Relatorio) -> str:
    return json.dumps(
        {
            "momento": rel.momento,
            "pedidos_feitos": rel.pedidos_feitos,
            "falhas": len(rel.falhas),
            "alertas": len(rel.alertas),
            "alertas_essenciais": len(rel.alertas_essenciais),
            "avisos": rel.avisos,
            "series": [r.__dict__ for r in rel.series],
            "ficheiros_alterados": rel.ficheiros_alterados,
        },
        ensure_ascii=False,
        indent=2,
    )
