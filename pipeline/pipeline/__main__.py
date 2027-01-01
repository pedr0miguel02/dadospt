"""Linha de comandos do pipeline.

    python -m pipeline executar                 # execução normal (o agendamento usa isto)
    python -m pipeline executar --forcar        # ignora a janela de publicação
    python -m pipeline executar --serie ID      # só uma série
    python -m pipeline catalogo                 # valida o catálogo e lista as séries
    python -m pipeline sondar ine varcd=0008273 # mostra o que a fonte devolve (Fase 0)
    python -m pipeline na-fonte                 # onde está cada série do INE no quadro do INE
    python -m pipeline auditar                  # compara o último valor de cada indicador com a fonte
    python -m pipeline eleicoes [--rede] [--freguesias [TIPO[/ID]]]  # resultados eleitorais (sítios do MAI)
    python -m pipeline imi [--forcar]           # taxas do IMI por município (Portal das Finanças)
    python -m pipeline parlamento [--forcar]    # composição do Parlamento e votações (dados abertos da AR)
    python -m pipeline parlamento-europeu [--forcar]  # eurodeputados portugueses e votações nominais (dados abertos do PE)
    python -m pipeline contratos [--forcar]     # contratos públicos do Portal BASE (dados.gov.pt), em totais por ano
    python -m pipeline contratos-base           # contratos publicados depois do último ficheiro, lidos no Portal BASE
    python -m pipeline fundos [--forcar]        # fundos europeus: PRR e Portugal 2030 (dados.gov.pt), em totais
    python -m pipeline meteorologia             # IPMA: avisos, risco de incêndio, precipitação por concelho; Lua (USNO)
    python -m pipeline financas-locais [--forcar]  # DGAL: dívida, prazo de pagamentos, contas, trabalhadores e FFD
    python -m pipeline contas-historico [--pasta P]  # DGAL: contas das câmaras de 2003 a 2019 (à mão: não mudam)
    python -m pipeline paises [--forcar]        # ficha de cada Estado-membro da UE (uma vez por semana)
    python -m pipeline brasoes [--forcar]       # brasões dos municípios (DGAL), só quando é preciso
    python -m pipeline simbolos [--forcar]      # símbolos dos partidos (Tribunal Constitucional)
    python -m pipeline eurostat [--minutos N]   # cópias dos indicadores do Eurostat sem página própria
    python -m pipeline bportugal [--minutos N]  # cópias dos indicadores do Banco de Portugal sem página própria
    python -m pipeline fontes [--minutos N]     # cópias dos indicadores do BCE, CE, SNS, OCDE e Banco Mundial sem página própria

Correr a partir da pasta `pipeline/`.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import catalogo
from .adapters import Contexto, _resumo_dimensoes, obter_adaptador
from .executar import executar, relatorio_json
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]


def _parametros(pares: list[str]) -> dict:
    """Converte "chave=valor" em dicionário. Valores JSON são aceites: filtros={"geo":"PT"}."""
    resultado: dict = {}
    for par in pares:
        chave, _, valor = par.partition("=")
        try:
            resultado[chave] = json.loads(valor)
        except json.JSONDecodeError:
            resultado[chave] = valor
    return resultado


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="pipeline")
    sub = p.add_subparsers(dest="comando", required=True)

    e = sub.add_parser("executar", help="recolhe, valida e grava os dados")
    e.add_argument("--forcar", action="store_true", help="ignora a janela de publicação")
    e.add_argument("--serie", action="append", help="só esta série (pode repetir)")
    e.add_argument("--incluir-por-confirmar", action="store_true", help="inclui séries ainda por confirmar")
    e.add_argument("--relatorio", type=Path, help="grava o relatório em JSON neste ficheiro")

    sub.add_parser("catalogo", help="valida o catálogo e lista as séries")

    nf = sub.add_parser("na-fonte", help="grava onde está cada série do INE no quadro do INE")
    nf.add_argument("--tudo", action="store_true", help="refaz o ficheiro todo")

    ci = sub.add_parser("catalogo-ine", help="grava o catálogo completo dos indicadores do INE (base de dados do site)")
    ci.add_argument("--xml", type=Path, help="usa este ficheiro XML em vez de o pedir ao INE")

    ri = sub.add_parser("resumos-ine", help="guarda a escolha por omissão de cada indicador do INE (para o site abrir logo)")
    ri.add_argument("--minutos", type=float, default=45, help="tempo máximo a pedir ao INE")

    mi = sub.add_parser("mapas-ine", help="valores por concelho, distrito e região dos indicadores do INE do site")
    mi.add_argument("--minutos", type=float, default=40, help="tempo máximo a pedir ao INE")

    eu = sub.add_parser("eurostat", help="cópias dos indicadores do Eurostat sem página própria (catalogo/eurostat-indicadores.json)")
    eu.add_argument("--minutos", type=float, default=15, help="tempo máximo a pedir ao Eurostat")

    bp = sub.add_parser("bportugal", help="cópias dos indicadores do Banco de Portugal sem página própria (catalogo/bportugal-indicadores.json)")
    bp.add_argument("--minutos", type=float, default=5, help="tempo máximo a pedir ao BPstat")

    fo = sub.add_parser("fontes", help="cópias dos indicadores do BCE, CE, SNS, OCDE e Banco Mundial sem página própria (catalogo/fontes-indicadores.json)")
    fo.add_argument("--minutos", type=float, default=5, help="tempo máximo a pedir às fontes")

    a = sub.add_parser("auditar", help="compara o último valor de cada indicador com a fonte")
    a.add_argument("--fonte", action="append", choices=["ine", "eurostat"], help="só esta fonte (pode repetir)")
    a.add_argument("--relatorio", type=Path, help="grava o resultado em JSON neste ficheiro")

    el = sub.add_parser("eleicoes", help="resultados eleitorais dos sítios do MAI")
    el.add_argument("--rede", action="store_true", help="volta a descarregar os ficheiros do MAI")
    el.add_argument("--freguesias", nargs="?", const="", default=None, metavar="TIPO[/ID]",
                    help="resultados por freguesia (desde 2009), todos ou só de um tipo ou de uma eleição")

    im = sub.add_parser("imi", help="taxas do IMI por município (Portal das Finanças)")
    im.add_argument("--forcar", action="store_true", help="verifica já, mesmo que a última verificação seja recente")
    pa = sub.add_parser("parlamento", help="composição do Parlamento e votações das iniciativas (dados abertos da AR)")
    pa.add_argument("--forcar", action="store_true", help="verifica já, mesmo que a última verificação seja recente")
    pe = sub.add_parser("parlamento-europeu", help="eurodeputados portugueses e votações nominais (dados abertos do Parlamento Europeu)")
    pe.add_argument("--forcar", action="store_true", help="verifica já, mesmo que a última verificação seja recente")
    og = sub.add_parser("organizacoes", help="Portugal na NATO (despesa em defesa) e na ONU (Conselho de Segurança, missões de paz e quota)")
    og.add_argument("--forcar", action="store_true", help="verifica já, mesmo que a última verificação seja recente")
    ct = sub.add_parser("contratos", help="contratos públicos do Portal BASE (dados.gov.pt), em totais por ano")
    ct.add_argument("--forcar", action="store_true", help="lê de novo todos os anos, mesmo os que não mudaram")
    sub.add_parser("contratos-base", help="contratos publicados depois do último ficheiro do IMPIC, lidos no Portal BASE (só entre as 18h e as 9h)")
    sub.add_parser("contratos-conferir", help="conta outra vez os números dos contratos que o site mostra; termina com 1 se algum não bater certo")
    fu = sub.add_parser("fundos", help="fundos europeus: PRR e Portugal 2030 (dados.gov.pt), em totais")
    fu.add_argument("--forcar", action="store_true", help="lê de novo os ficheiros, mesmo que não tenham mudado")
    sub.add_parser("meteorologia", help="IPMA: avisos, risco de incêndio, precipitação por concelho; Lua (USNO)")
    sub.add_parser("mapas-tempo", help="ECMWF: os campos do tempo para os mapas da meteorologia (pasta tempo/, fora do repositório)")
    sub.add_parser("filtros", help="os filtros que as fontes têm em cada indicador (sexo, idade, região…): Eurostat, INE e Banco de Portugal")
    ch = sub.add_parser("contas-historico", help="DGAL: contas das câmaras de 2003 a 2019 (à mão: não mudam)")
    ch.add_argument("--pasta", type=Path, help="usa os ficheiros já descarregados desta pasta ({ano}-{quadro}.bin)")

    fl = sub.add_parser("financas-locais", help="DGAL: dívida e prazo médio de pagamentos das câmaras municipais")
    fl.add_argument("--forcar", action="store_true", help="lê de novo todos os PDF")
    pa_ue = sub.add_parser("paises", help="ficha de cada Estado-membro da UE (european-union.europa.eu)")
    pa_ue.add_argument("--forcar", action="store_true", help="verifica já, mesmo que a última verificação seja recente")
    br = sub.add_parser("brasoes", help="brasões dos municípios (Portal Autárquico da DGAL), para as páginas dos concelhos")
    br.add_argument("--forcar", action="store_true", help="descarrega de novo todas as imagens")
    si = sub.add_parser("simbolos", help="símbolos dos partidos (registo do Tribunal Constitucional), para as eleições")
    si.add_argument("--forcar", action="store_true", help="descarrega de novo todas as imagens")
    ex = sub.add_parser("extras", help="serviços públicos (ARTE), migrações (Eurostat), água balnear, exames e Segurança Social")
    ex.add_argument("--forcar", action="store_true", help="lê de novo, mesmo que as fontes não tenham mudado")
    s = sub.add_parser("sondar", help="mostra o que uma fonte devolve, para preencher o catálogo")
    s.add_argument("adaptador", choices=["ine", "bpstat", "eurostat", "bce", "ocde", "petroleo", "sns", "manual", "bancomundial"])
    s.add_argument("parametros", nargs="+", help='pares chave=valor, ex.: varcd=0008273 ou filtros=\'{"geo":"PT"}\'')

    args = p.parse_args(argv)

    if args.comando == "catalogo":
        for d in catalogo.carregar(RAIZ / "catalogo" / "series.yaml"):
            marca = "por confirmar" if d.por_confirmar else "confirmada"
            print(f"{d.id:45} {d.fonte.entidade:20} {d.frequencia:11} {marca}")
        return 0

    if args.comando == "eleicoes":
        from .eleicoes.gerar import gerar as gerar_eleicoes, gerar_freguesias
        if args.freguesias is not None:
            gerar_freguesias(rede=args.rede, so=args.freguesias or None)
        else:
            gerar_eleicoes(rede=args.rede)
        return 0

    if args.comando == "imi":
        from .imi import recolher
        recolher(forcar=args.forcar)
        return 0

    if args.comando == "parlamento":
        from .parlamento import recolher as recolher_parlamento
        recolher_parlamento(forcar=args.forcar)
        # A agenda e as comissões: em todas as recolhas (uma falha não estraga o resto)
        from .parlamento_agenda import recolher as recolher_agenda
        try:
            recolher_agenda()
        except Exception as e:  # noqa: BLE001
            print(f"::warning::A agenda da AR falhou ({e}); fica a anterior.")
        return 0

    if args.comando == "parlamento-europeu":
        from .parlamento_europeu import recolher as recolher_europeu
        recolher_europeu(forcar=args.forcar)
        return 0

    if args.comando == "organizacoes":
        from .organizacoes import recolher as recolher_organizacoes
        recolher_organizacoes(forcar=args.forcar)
        return 0

    if args.comando == "contratos":
        from .contratos import recolher as recolher_contratos
        recolher_contratos(forcar=args.forcar)
        from .contratos_lupa import recolher as recolher_lupa
        recolher_lupa(forcar=args.forcar)
        from .contratos import SAIDA as SAIDA_CONTRATOS
        from .contratos_mandatos import gravar as gravar_mandatos
        gravar_mandatos(SAIDA_CONTRATOS.parent)
        return 0

    if args.comando == "contratos-base":
        from .contratos_base import sessao as sessao_do_portal
        sessao_do_portal()
        return 0

    if args.comando == "contratos-conferir":
        from .contratos import SAIDA as SAIDA_CONTRATOS
        from .contratos_conferir import conferir_e_reparar
        return 0 if conferir_e_reparar(SAIDA_CONTRATOS.parent) else 1

    if args.comando == "fundos":
        from .fundos import recolher as recolher_fundos
        recolher_fundos(forcar=args.forcar)
        return 0

    if args.comando == "meteorologia":
        from .meteorologia import recolher as recolher_meteorologia
        recolher_meteorologia()
        return 0

    if args.comando == "mapas-tempo":
        from .tempo_mapas import recolher as recolher_mapas_tempo
        recolher_mapas_tempo()
        return 0

    if args.comando == "filtros":
        from . import filtros_bportugal, filtros_eurostat, filtros_ine
        for m in (filtros_eurostat, filtros_bportugal, filtros_ine):
            try:
                m.atualizar()
            except Exception as e:  # noqa: BLE001 - as outras fontes seguem; fica o que havia
                print(f"::warning::{m.__name__} falhou ({e}); ficam os filtros anteriores.")
        try:
            filtros_eurostat.atualizar_base()
        except Exception as e:  # noqa: BLE001
            print(f"::warning::filtros dos indicadores sem página própria falharam ({e}); ficam os anteriores.")
        return 0

    if args.comando == "contas-historico":
        from .contas_historico import recolher as recolher_historico

        return 0 if recolher_historico(pasta_local=args.pasta) else 1

    if args.comando == "financas-locais":
        from .autarquias_balanco import recolher as recolher_balanco
        from .autarquias_dgal import recolher as recolher_dgal
        from .financas_locais import recolher as recolher_financas
        recolher_financas(forcar=args.forcar)
        recolher_dgal(forcar=args.forcar)
        recolher_balanco(forcar=args.forcar)
        return 0

    if args.comando == "extras":
        from .extras import recolher as recolher_extras
        from .registo import regista
        recolher_extras(forcar=args.forcar, registar=regista)
        return 0

    if args.comando == "paises":
        from .paises import recolher as recolher_paises
        recolher_paises(forcar=args.forcar)
        return 0

    if args.comando == "brasoes":
        from .brasoes import recolher as recolher_brasoes
        recolher_brasoes(forcar=args.forcar)
        return 0

    if args.comando == "simbolos":
        from .simbolos import recolher as recolher_simbolos
        recolher_simbolos(forcar=args.forcar)
        return 0

    if args.comando == "na-fonte":
        from .na_fonte import gerar
        n, problemas = gerar(RAIZ, tudo=args.tudo)
        print(f"Séries tratadas: {n}")
        for x in problemas:
            print(f"  {x}")
        return 0

    if args.comando == "catalogo-ine":
        from .catalogo_ine import atualizar
        from .rede import FonteIndisponivel, PedidoInvalido
        try:
            mudou, n = atualizar(RAIZ, args.xml.read_text(encoding="utf-8") if args.xml else None)
        except FonteIndisponivel as e:
            # O INE às vezes fecha a ligação sem responder: fica o catálogo que já está guardado e a
            # execução seguinte (no mesmo dia) tenta outra vez. Não é uma falha do site, por isso não
            # marca a execução como falhada (nem manda email); fica um aviso no registo da execução.
            print(f"::warning::Catálogo do INE: o INE não respondeu ({e}). Fica o catálogo guardado; a próxima execução tenta de novo.")
            return 0
        except PedidoInvalido as e:
            # O servidor do INE recusa às vezes a máquina que o GitHub atribui (HTTP 403): é passageiro, como a falta de resposta.
            # Qualquer outra recusa (endereço que mudou, por exemplo) continua a falhar e a avisar por email.
            if "HTTP 403" not in str(e):
                raise
            print("::warning::Catálogo do INE: o INE recusou o pedido desta máquina (HTTP 403). Fica o catálogo guardado; a próxima execução tenta de novo.")
            return 0
        print(f"Catálogo do INE: {n} indicadores ({'gravado' if mudou else 'sem alterações'}).")
        return 0

    if args.comando == "resumos-ine":
        from .resumos_ine import atualizar as atualizar_resumos
        contas = atualizar_resumos(RAIZ, args.minutos)
        print("Cópias do INE: " + ", ".join(f"{k} {v}" for k, v in contas.items()))
        return 0

    if args.comando == "mapas-ine":
        from .mapas_ine import atualizar as atualizar_mapas_ine
        contas = atualizar_mapas_ine(RAIZ, args.minutos)
        print("Valores por território do INE: " + ", ".join(f"{k} {v}" for k, v in contas.items()))
        return 0

    if args.comando == "eurostat":
        from .eurostat_indicadores import atualizar as atualizar_eurostat
        contas = atualizar_eurostat(RAIZ, args.minutos)
        print("Indicadores do Eurostat: " + ", ".join(f"{k} {v}" for k, v in contas.items()))
        return 0

    if args.comando == "fontes":
        from .fontes_indicadores import atualizar as atualizar_fontes
        contas = atualizar_fontes(RAIZ, args.minutos)
        print("Indicadores de outras fontes: " + ", ".join(f"{k} {v}" for k, v in contas.items()))
        return 0

    if args.comando == "bportugal":
        from .bportugal_indicadores import atualizar as atualizar_bportugal
        contas = atualizar_bportugal(RAIZ, args.minutos)
        print("Indicadores do Banco de Portugal: " + ", ".join(f"{k} {v}" for k, v in contas.items()))
        return 0

    if args.comando == "auditar":
        from .auditoria import auditar, como_json, escalas_ine, resumo
        linhas = auditar(RAIZ, set(args.fonte or ["ine", "eurostat"]))
        print(resumo(linhas))
        escalas = escalas_ine(RAIZ)
        for aviso in escalas:
            print(f"  [escala] {aviso}")
        if args.relatorio:
            args.relatorio.write_text(como_json(linhas), encoding="utf-8")
        return 1 if escalas or any(l.resultado in ("desatualizado", "diferente") for l in linhas) else 0

    if args.comando == "sondar":
        parametros = _parametros(args.parametros)
        with Cliente() as cliente:
            tabela = obter_adaptador(args.adaptador)(cliente, parametros, Contexto(RAIZ / "catalogo"))
        print(f"URL: {tabela.url}")
        print(f"Atualizado pela fonte: {tabela.atualizado_em}")
        print(f"Linhas: {len(tabela.linhas)}")
        print("Dimensões (até 8 valores cada):")
        for k, v in _resumo_dimensoes(tabela).items():
            print(f"  {k}: {v}")
        print("Primeiras linhas:")
        for linha in tabela.linhas[:10]:
            print(f"  {linha.periodo_bruto:>16}  {linha.valor!s:>12}  {linha.dimensoes}")
        return 0

    rel = executar(
        RAIZ,
        apenas=set(args.serie) if args.serie else None,
        forcar=args.forcar,
        incluir_por_confirmar=args.incluir_por_confirmar,
    )
    print(rel.texto())
    if args.relatorio:
        args.relatorio.write_text(relatorio_json(rel), encoding="utf-8")
    # Código 1 (execução "falhada" no GitHub, com email) só para falhas que já duram e numa série
    # principal de uma página; as restantes vão para o resumo semanal (workflow "Resumo das falhas").
    return 1 if rel.alertas_essenciais else 0


def main_vigiado() -> int:
    """Corre o comando e deixa registado se correu bem (data/recolhas.json; ver registo.py)."""
    from .registo import PASSOS, regista

    passo = sys.argv[1] if len(sys.argv) > 1 else ""
    if passo not in PASSOS:
        return main()
    try:
        codigo = main()
    except Exception as e:  # noqa: BLE001 — regista-se e o erro segue o seu caminho
        regista(passo, PASSOS[passo], str(e) or type(e).__name__)
        raise
    regista(passo, PASSOS[passo], None if codigo == 0 else f"terminou com o código {codigo}")
    return codigo


if __name__ == "__main__":
    sys.exit(main_vigiado())
