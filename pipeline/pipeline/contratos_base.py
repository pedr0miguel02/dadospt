"""Os contratos que ainda não estão no ficheiro do IMPIC, lidos no próprio Portal BASE.

O IMPIC publica o ficheiro dos contratos em dados.gov.pt cerca de duas vezes por semana, e o dados.gov.pt às vezes não responde. Entre
um ficheiro e o seguinte faltavam vários dias de contratos (na última semana de dezembro de 2026, mais de cinco mil). Este passo lê no
Portal BASE os contratos publicados depois do último dia do ficheiro e junta-os a data/contratos/recentes.json.

O IMPIC permite a extração automática e gratuita («The public data contained in the BASE Portal can be extracted automatically»), com
regras, na secção «Uso responsável» da política de privacidade do portal. Este passo cumpre-as todas:
- não faz pedidos entre as 9h e as 18h de Lisboa;
- lê no máximo MAXIMO contratos por sessão (o limite do portal é de 2000);
- faz um pedido de cada vez, com PAUSA segundos entre eles, identificado com o nome do site, e nunca mais de PEDIDOS por sessão: a
  firewall do portal deixa de responder ao pedido 230;
- se o portal recusar um pedido, espera ESPERA segundos e tenta uma só vez; à segunda recusa seguida, a sessão acaba.

Como se lê um dia: a lista da pesquisa (50 contratos por pedido) dá o número de cada contrato; o resto (NIF, local, CPV) vem do botão
«Exportar resultados» do portal, um CSV com até 250 contratos por pedido. O CSV não tem páginas nem o número do contrato: pede-se por
intervalos de preço com menos de 250 contratos e liga-se à lista pela ordem, que é a mesma, confirmando objeto, preço, data e entidade.
Quando só faltam uns poucos, ou a exportação não diz com certeza quem ganhou o contrato (vários vencedores), abre-se a ficha.

Lê primeiro os dias mais recentes. O que não couber numa sessão fica para a seguinte; em «faltam» fica quantos contratos de cada dia
estão por ler, e o site diz isso mesmo.
"""

from __future__ import annotations

import csv
import io
import json
import math
import re
import time
import zlib
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from . import contratos_alteracoes_base, contratos_camaras, contratos_lupa, contratos_mandatos, contratos_rever, contratos_totais
from . import registo as registo_das_recolhas
from .contratos import _com_nomes_certos
from .contratos_recentes import DIAS, Recentes, registo
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

URL = "https://www.base.gov.pt/Base4/pt/resultados/"
SAIDA = Path(__file__).resolve().parents[2] / "data" / "contratos" / "recentes.json"
LISBOA = ZoneInfo("Europe/Lisbon")
MAXIMO = 1900
MINUTOS = 55
PEDIDOS = 200
PEDIDOS_ANUNCIOS = 120
# Dos pedidos de cada sessão, os que ficam para as alterações aos contratos e para confirmar os já publicados. Sem isto, abrir os concursos de
# que ainda não se sabe quem concorreu, que são centenas, gastava-os todos
RESERVA = 80
RESERVA_REVER = 25
RESERVA_MAXIMA = 150
PAUSA = 1.5
ESPERA = 180.0
POR_PAGINA = 50
POR_EXPORTACAO = 250
FICHAS = 36  # até este número de contratos em falta num dia, sai mais barato abrir a ficha de cada um


class SessaoTerminada(RuntimeError):
    """O portal recusou dois pedidos seguidos, acabou o tempo ou chegou a hora em que não se pode ler."""


def permitido(quando: datetime) -> bool:
    """O IMPIC reserva o período das 9h às 18h para as pessoas. Fica uma folga de cinco minutos antes das 9h."""
    h = quando.astimezone(LISBOA)
    return h.hour >= 18 or (h.hour, h.minute) < (8, 55)


def _data(t: str | None) -> str:
    m = re.fullmatch(r"(\d{2})-(\d{2})-(\d{4})", (t or "").strip())
    return f"{m[3]}-{m[2]}-{m[1]}" if m else ""


def _preco(t: str | None) -> float:
    """«257.500,00 €» → 257500.0"""
    x = re.sub(r"[^\d,]", "", t or "").replace(",", ".")
    try:
        return float(x)
    except ValueError:
        return 0.0


def como_no_ficheiro(d: dict) -> dict:
    """A ficha do portal com os nomes dos campos do ficheiro do IMPIC, para passar pelas mesmas regras."""
    def gente(lista, vencedor: bool = False) -> list[dict]:
        r = []
        for x in lista or []:
            nif = (x.get("nif") or "").strip()
            e = {"nifEntContrato": nif, "descEntContrato": x.get("description")}
            # O portal não diz o país. Nas pessoas singulares esconde o NIF («-»); outro número que não seja português é de um fornecedor de fora
            if vencedor and nif not in ("", "-") and not re.fullmatch(r"\d{9}", nif):
                e["codPaisEntContrato"] = "ZZZ"
            r.append(e)
        return r

    # Com vários códigos CPV, o portal diz qual é o principal: «Suplementar | Principal»
    onde = re.split(r"\s*<br\s*/?>\s*", d.get("executionPlace") or "", flags=re.I)
    codigos, nomes, tipos = ([y.strip() for y in (d.get(k) or "").split(" | ")] for k in ("cpvs", "cpvsDesignation", "cpvsType"))
    i = tipos.index("Principal") if "Principal" in tipos and len(tipos) == len(codigos) else 0
    cpv, nome = codigos[i], nomes[i] if len(nomes) == len(codigos) else nomes[0]
    proc, prazo = d.get("contractingProcedureType") or "", re.match(r"(\d{1,6}) dia", (d.get("executionDeadline") or "").strip())
    # Quem concorreu e quem foi convidado só vem na ficha do contrato, e só interessa nos concursos e nas consultas prévias
    por_abrir = "contestants" not in d and re.match(r"concurso p[úu]blico|consulta pr[ée]via", proc, re.I)
    regiao = "PT2" if any("Região Autónoma dos Açores" in x for x in onde) else "PT3" if any("Região Autónoma da Madeira" in x for x in onde) else ""
    return _com_nomes_certos({
        "idcontrato": str(d.get("id") or ""), "dataPublicacao": _data(d.get("publicationDate")), "dataCelebracaoContrato": _data(d.get("signingDate")),
        "adjudicante": gente(d.get("contracting")), "adjudicatarios": gente(d.get("contracted"), vencedor=True),
        "precoContratual": _preco(d.get("initialContractualPrice")), "tipoprocedimento": d.get("contractingProcedureType"),
        "tipoContrato": [x.strip() for x in re.split(r"<br\s*/?>|;|\s\|\s", d.get("contractTypes") or "", flags=re.I) if x.strip()],
        "objectoContrato": d.get("objectBriefDescription"), "descContrato": d.get("description"), "CPV": [{"cpvID": cpv, "cpvdescricao": nome}] if cpv else [],
        "localExecucao": onde,
        # O que só a análise usa (contratos_lupa.py). O preço-base fica por saber: o portal só dá um valor estimado, que em muitos contratos é outro
        "idprocedimento": procedimento(d), "fundamentacao": d.get("contractFundamentationType") or "", "regime": d.get("regime") or "", "prazoExecucao": int(prazo[1]) if prazo else None,
        "precoBaseProcedimento": 0.0, "PrecoTotalEfetivo": _preco(d.get("totalEffectivePrice")), "CausasAlteraPreco": d.get("causesPriceChange") or "", "regiaoDoLocal": regiao,
        **({"porAbrir": True} if por_abrir else {
            "concorrentes": [f"{x.get('nif') or '-'}-{x.get('description') or ''}" for x in d.get("contestants") or []],
            "entidadesConvidadas": [{"NIPCEntidade": x.get("nif") or "", "Entidade": x.get("description") or ""} for x in d.get("invitees") or []]}),
    })


def procedimento(d: dict) -> str:
    """Os contratos do mesmo concurso (um por lote) têm de contar como um. O portal não dá o número do procedimento: serve a ligação para
    as peças, que nos ficheiros do IMPIC é uma por procedimento. Como algumas entidades põem sempre a mesma morada geral, junta-se a entidade e
    o preço-base."""
    ligacao = (d.get("contractingProcedureUrl") or "").strip()
    if not ligacao:
        return f"i{d.get('id') or ''}"
    chave = "|".join((ligacao, ((d.get("contracting") or [{}])[0].get("nif") or ""), d.get("contractingProcedureType") or "", str(_preco(d.get("estimatedBasePrice")))))
    return f"u{zlib.crc32(chave.encode()):08x}"


def _ler_csv(texto: str) -> list[dict]:
    linhas = list(csv.DictReader(io.StringIO(texto.lstrip("\ufeff")), delimiter=";"))
    if "Objeto do Contrato" not in texto[:200]:
        raise ValueError(texto[:200])
    return linhas


def como_na_ficha(x: dict, ident: str) -> dict:
    """Uma linha da exportação com os nomes dos campos da ficha do contrato."""
    def gente(t: str) -> list[dict]:
        r = []
        for e in re.split(r"\s*<br\s*/?>\s*", t or "", flags=re.I):
            m = re.fullmatch(r"(.*\S)\s*\(\s*([A-Za-z]{0,3}[ \-]?\d[\w .\-]{3,24})\s*\)", e.strip(), flags=re.S)
            if e.strip():
                r.append({"nif": m[2] if m else "-", "description": m[1] if m else e.strip()})  # às pessoas singulares, o portal esconde o NIF
        return r

    return {
        "id": ident, "publicationDate": x["Data de Publicação"], "signingDate": x["Data de Celebração do Contrato"], "executionPlace": x["Local de Execução"],
        "contracting": gente(x["Entidade(s) Adjudicante(s)"]), "contracted": gente(x["Entidade(s) Adjudicatária(s)"]), "cpvs": x["CPV"],
        "cpvsDesignation": x["CPV Designação"], "cpvsType": x.get("CPV Tipo ") or x.get("CPV Tipo"), "initialContractualPrice": x["Preço Contratual"],
        "contractingProcedureType": x["Tipo de Procedimento"], "contractTypes": x.get("Tipo(s) de Contrato"), "objectBriefDescription": x["Objeto do Contrato"],
        "contractFundamentationType": x.get("Fundamentação"), "regime": x.get("Regime"), "executionDeadline": x.get("Prazo de Execução"), "estimatedBasePrice": x.get("Valor Estimado Procedimento"),
        "totalEffectivePrice": x.get("Preço Total Efetivo"), "causesPriceChange": x.get("Causas das Alterações ao Preço"), "contractingProcedureUrl": x.get("Ligação para Peças do Procedimento"),
    }


def _plano(t: str | None) -> str:
    return " ".join((t or "").split())


def _marca_da_lista(x: dict) -> tuple:
    return _plano(x.get("objectBriefDescription"))[:80], _preco(x.get("initialContractualPrice")), x.get("signingDate") or "", _plano(x.get("contracting"))[:40]


def _marca_do_csv(x: dict) -> tuple:
    return _plano(x["Objeto do Contrato"])[:80], _preco(x["Preço Contratual"]), x["Data de Celebração do Contrato"], re.sub(r"\s*\(\d{9}\).*$", "", _plano(x["Entidade(s) Adjudicante(s)"]))[:40]


def ligar(linhas: list[dict], exportados: list[dict]) -> dict[str, dict]:
    """O número de cada contrato exportado. Os que não se conseguirem ligar com certeza ficam de fora (leem-se depois, na ficha)."""
    if len(linhas) == len(exportados) and all(_marca_da_lista(a) == _marca_do_csv(b) for a, b in zip(linhas, exportados)):
        return {str(a["id"]): b for a, b in zip(linhas, exportados)}
    na_lista, no_csv = defaultdict(list), defaultdict(list)
    for a in linhas:
        na_lista[_marca_da_lista(a)].append(a)
    for b in exportados:
        no_csv[_marca_do_csv(b)].append(b)
    return {str(a["id"]): b for m, v in na_lista.items() if len(v) == len(no_csv.get(m, [])) for a, b in zip(v, no_csv[m])}


def confere(linha: dict, ficha: dict) -> bool:
    """Se a exportação diz com certeza quem contratou e quem ganhou. Separa os nomes por vírgulas, que os nomes também têm: só serve quando
    há uma entidade e um vencedor, com o mesmo nome da lista, e o NIF de ambos (às pessoas singulares, o portal esconde-o)."""
    from .contratos import fornecedor, sem_html

    for campo in ("contracting", "contracted"):
        gente, na_lista = ficha[campo], _plano(sem_html(linha.get(campo)))
        if "; ".join(_plano(sem_html(e["description"])) for e in gente) != na_lista or ";" in na_lista:
            return False
        if any(e["nif"] == "-" and (campo == "contracting" or fornecedor({"nifEntContrato": "", "descEntContrato": e["description"]}) == "empresa") for e in gente):
            return False
    return True


def intervalos(precos: list[float], em_falta: list[float], maximo: int = POR_EXPORTACAO) -> list[tuple[int, int]]:
    """Os intervalos de preço, em euros inteiros, que apanham todos os contratos em falta sem passar de `maximo` contratos cada um."""
    quantos = lambda de, ate: sum(de <= p <= ate for p in precos)  # noqa: E731
    r, falta = [], sorted(em_falta)
    while falta:
        de, ate = math.floor(falta[0]), math.ceil(falta[0])
        for p in falta:
            if quantos(de, math.ceil(p)) > maximo:
                break
            ate = math.ceil(p)
        if quantos(de, ate) <= maximo:
            r.append((de, ate))
        falta = [p for p in falta if p > ate]
    return r


class Portal:
    def __init__(self, cliente: Cliente | None = None, relogio=None, dormir=time.sleep, minutos: float = MINUTOS):
        self.http = cliente or Cliente(tempo_limite=240)
        self.relogio = relogio or (lambda: datetime.now(timezone.utc))
        self.dormir = dormir
        self.fim = self.relogio() + timedelta(minutes=minutos)
        self.pedidos = self.recusas = self.registos = 0
        self.maximo_de_pedidos = PEDIDOS
        self._ultimo: datetime | None = None
        self._listas: dict[str, tuple[int, list[dict]]] = {}

    def _pedir(self, quem: str, ler, **pedido):
        agora = self.relogio()
        if not permitido(agora) or agora >= self.fim:
            raise SessaoTerminada("acabou o tempo desta sessão")
        if self.pedidos >= self.maximo_de_pedidos:
            raise SessaoTerminada("chegou ao máximo de pedidos desta sessão")
        if self._ultimo:
            falta = PAUSA - (agora - self._ultimo).total_seconds()
            if falta > 0:
                self.dormir(falta)
        self._ultimo = self.relogio()
        self.pedidos += 1
        try:
            return ler(self.http.obter(URL, **pedido).texto)
        except (PedidoInvalido, ValueError) as e:  # a firewall do portal responde com o estado 999 e uma página de aviso
            self.recusas += 1
            print(f"  recusado ao pedido {self.pedidos}: {quem} ({' '.join(re.sub('<[^>]*>', ' ', str(e)).split())[:90]})")
            return None

    def _insistir(self, quem: str, ler, **pedido):
        for tentativa in range(2):
            r = self._pedir(quem, ler, **pedido)
            if r is not None:
                return r
            if tentativa == 0:
                self.dormir(ESPERA)
        raise SessaoTerminada("o portal recusou dois pedidos seguidos")

    def perguntar(self, **campos) -> dict:
        return self._insistir(str(campos.get("id") or campos.get("query", "")[-10:]), json.loads, formulario=campos)

    def exportar(self, dia: str, de: int, ate: int) -> list[dict]:
        """O botão «Exportar resultados» do portal: os contratos do dia com preço entre `de` e `ate` euros."""
        r = self._insistir(f"exportação de {dia}", _ler_csv, params={
            "type": "csv_contratos", "tipo": "0", "tipocontrato": "0", "desdedatapublicacao": dia, "atedatapublicacao": dia,
            "desdeprecocontrato": str(de), "ateprecocontrato": str(ate), "sort": "-publicationDate"})
        self.registos += len(r)
        return r

    def pagina(self, dia: str, n: int) -> tuple[int, list[dict]]:
        r = self.perguntar(type="search_contratos", version="177.0", query=f"tipo=0&tipocontrato=0&desdedatapublicacao={dia}&atedatapublicacao={dia}",
                           sort="-publicationDate", page=str(n), size=str(POR_PAGINA))
        return int(r.get("total") or 0), r.get("items") or []

    def lista(self, dia: str, toda: bool = False) -> tuple[int, list[dict]]:
        """Quantos contratos há no dia e a lista deles (só a primeira página, se não for pedida toda)."""
        total, linhas = self._listas.get(dia) or self.pagina(dia, 0)
        n = 1
        while toda and len(linhas) < total and n <= total // POR_PAGINA:
            linhas = list({x["id"]: x for x in [*linhas, *self.pagina(dia, n)[1]]}.values())
            n += 1
        self._listas[dia] = total, linhas
        return total, linhas

    def de_natal(self, dia: str, n: int) -> tuple[int, list[dict]]:
        r = self.perguntar(type="search_contratos", version="177.0", query=f"texto=natal&tipo=0&tipocontrato=0&desdedatapublicacao={dia}&atedatapublicacao={dia}",
                           sort="-publicationDate", page=str(n), size=str(POR_PAGINA))
        return int(r.get("total") or 0), r.get("items") or []

    def ficha(self, ident: int) -> dict:
        self.registos += 1
        return self.perguntar(type="detail_contratos", version="177.0", id=str(ident))

    def anuncios(self, dia: str, n: int) -> tuple[int, list[dict]]:
        r = self.perguntar(type="search_anuncios", version="177.0", query=f"tipoacto=0&tipomodelo=0&tipocontrato=0&desdedatapublicacao={dia}&atedatapublicacao={dia}",
                           sort="-drPublicationDate", page=str(n), size=str(POR_PAGINA))
        return int(r.get("total") or 0), r.get("items") or []

    def ficha_do_anuncio(self, ident: int) -> dict:
        return self.perguntar(type="detail_anuncios", version="177.0", id=str(ident))


def ler_dia(portal: Portal, dia: str, quais, receber, resta: int, guardar=lambda: None) -> tuple[int, int]:
    """Lê os contratos do dia que ainda não se têm. `quais()` devolve os números dos que já se têm e `receber(ficha)` guarda um contrato
    e diz se ele ficou guardado. Devolve (lidos agora, quantos ficaram por ler)."""
    total, linhas = portal.lista(dia)
    antes, sem_registo, inicio = len(quais()), 0, portal.registos
    por_ler = lambda: max(0, total - len(quais()) - sem_registo)  # noqa: E731
    lidos = lambda: len(quais()) - antes + sem_registo  # noqa: E731
    ha_lugar = lambda n: portal.registos + n <= inicio + resta  # noqa: E731

    def juntar(ficha: dict) -> None:
        nonlocal sem_registo
        sem_registo += not receber(ficha)

    def em_falta() -> list[dict]:
        tem = quais()
        return [x for x in linhas if str(x.get("id")) not in tem]

    try:
        if por_ler():
            # A lista completa do dia: dá o número e o preço de todos
            total, linhas = portal.lista(dia, toda=True)
        falta, exportados_ja = em_falta() if por_ler() else [], set()
        if len(falta) > FICHAS:
            precos = [_preco(x.get("initialContractualPrice")) for x in linhas]
            for de, ate in intervalos(precos, [_preco(x.get("initialContractualPrice")) for x in falta]):
                dentro = [x for x, p in zip(linhas, precos) if de <= p <= ate]
                if not ha_lugar(len(dentro)):
                    continue
                exportados = portal.exportar(dia, de, ate)
                tem, na_lista = quais(), {str(x["id"]): x for x in dentro}
                exportados_ja |= set(na_lista)
                for ident, x in ligar(dentro, exportados).items():
                    f = como_na_ficha(x, ident)
                    if ident not in tem and confere(na_lista[ident], f):
                        juntar(f)
                guardar()
            # Os que a exportação não disse com certeza. Os dos intervalos que não couberam ficam para a sessão seguinte
            falta = [x for x in em_falta() if str(x["id"]) in exportados_ja] if por_ler() else []
        for x in falta[: 2 * FICHAS]:
            if not ha_lugar(1):
                break
            juntar(portal.ficha(int(x["id"])))
    except (SessaoTerminada, FonteIndisponivel) as e:
        e.dia = (lidos(), por_ler())  # type: ignore[attr-defined]
        raise
    return lidos(), por_ler()


def recolher(portal: Portal | None = None, saida: Path | None = None, maximo: int = MAXIMO, reserva: int = 0) -> bool:
    from . import contratos_totais as totais
    from .parlamento import _gravar

    saida = saida or SAIDA
    if not saida.exists():
        print("Portal BASE: ainda não há contratos recentes do ficheiro.")
        return False
    agora = portal.relogio() if portal else datetime.now(timezone.utc)
    if not permitido(agora):
        print("Portal BASE: entre as 9h e as 18h não se lê (regras do IMPIC).")
        return False
    portal = portal or Portal()
    antigo = json.loads(saida.read_text(encoding="utf-8"))
    ficheiro_ate = antigo.get("ficheiro_ate") or antigo["ate"]
    r = Recentes()
    r.juntar_guardados(antigo)
    hoje = agora.astimezone(LISBOA).date()
    de = max(date.fromisoformat(ficheiro_ate) + timedelta(days=1), hoje - timedelta(days=DIAS - 1))
    dias = [(hoje - timedelta(days=i)).isoformat() for i in range((hoje - de).days + 1)]
    # Até um dia ficar lido, conta como incompleto (-1: ainda não se sabe quantos faltam)
    faltam: dict[str, int] = {d: (antigo.get("faltam") or {}).get(d, -1) for d in dias if d in (antigo.get("faltam") or {}) or not r.dias.get(d)}
    base = {k: antigo[k] for k in ("fonte", "url", "atualizado") if k in antigo}
    # Os mesmos contratos, com o que os totais do ano precisam de saber (contratos_totais.py)
    contas = totais.ler(saida.parent / totais.FICHEIRO)
    novos = totais.Novos.abrir(saida.parent, contas["ate"]) if contas else None
    lidos_agora, motivo = 0, ""

    def guardar() -> None:
        lido = portal.relogio().astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        _gravar(saida, {**base, "ficheiro_ate": ficheiro_ate, "base_lido": lido, "faltam": dict(sorted(faltam.items())), **r.resumo()})
        if novos:
            novos.gravar(saida.parent)

    def receber(dia: str, ficha: dict) -> bool:
        c = como_no_ficheiro(ficha)
        if novos and dia > novos.depois_de:
            novos.juntar(dia, c)
        x = registo(c)
        if not x or x[0] != dia:
            return False
        if x[1] not in (r.dias.get(dia) or {}):
            r.juntar_registo(x)
        return True

    def ler(dia: str, quais, receber, em_falta: dict[str, int]) -> None:
        nonlocal lidos_agora, motivo
        try:
            lidos, por_ler = ler_dia(portal, dia, quais, receber, maximo - portal.registos, guardar)
        except (SessaoTerminada, FonteIndisponivel) as e:
            motivo = str(e)
            lidos, por_ler = getattr(e, "dia", (0, em_falta.get(dia, -1)))
        lidos_agora += lidos
        em_falta[dia] = por_ler
        if not por_ler:
            del em_falta[dia]

    # Primeiro os contratos recentes, do dia mais novo para o mais antigo
    for dia in dias:
        faltam.setdefault(dia, 0)
        ler(dia, lambda: r.dias.get(dia) or {}, lambda f: receber(dia, f), faltam)
        if motivo:
            break
    # Depois, os que ainda faltam às contas do ano, do dia mais antigo para o mais novo: o total só avança quando um dia fica inteiro
    antes = json.dumps(novos.resumo()["faltam"]) + novos.ate() if novos else ""
    for dia in novos.por_ler(hoje.isoformat()) if novos and not motivo else []:
        ler(dia, lambda: novos.dias.get(dia) or {}, lambda f: receber(dia, f) or True, novos.faltam)
        if motivo:
            break
        if dia < hoje.isoformat() or novos.dias.get(dia):  # o dia de hoje só conta quando já tem contratos
            novos.vistos.add(dia)
    # Com o que sobra da sessão, o que a análise precisa: os dias de que só se têm os totais e, depois, quem concorreu a cada concurso
    completos = sum(map(len, novos.fichas.values())) if novos else 0
    for dia in novos.incompletos() if novos and not motivo else []:
        ler(dia, lambda: novos.fichas.get(dia) or {}, lambda f: receber(dia, f) or True, {})
        if motivo:
            break
    completos = (sum(map(len, novos.fichas.values())) if novos else 0) - completos
    abertos = 0
    if novos and not motivo:
        limite, portal.maximo_de_pedidos = portal.maximo_de_pedidos, max(portal.pedidos, portal.maximo_de_pedidos - reserva)
        try:
            abertos = abrir_concursos(portal, novos, maximo, guardar)
        except (SessaoTerminada, FonteIndisponivel) as e:
            motivo, abertos = str(e), getattr(e, "abertos", 0)
        portal.maximo_de_pedidos = limite
    print(f"Portal BASE: {lidos_agora} contratos novos em {portal.pedidos} pedidos ({portal.recusas} recusados){'; ' + motivo if motivo else ''}. Por ler: {faltam or 'nenhum'}.")
    if novos:
        print(f"Portal BASE: contas do ano com os contratos publicados até {novos.ate()}. Por ler: {novos.resumo()['faltam'] or 'nenhum'}.")
        print(f"Portal BASE: análise com os contratos publicados até {novos.analise_ate()}. Concursos e consultas abertos agora: {abertos}; por abrir: {len(novos.por_abrir())}.")
    if motivo and portal.recusas and not lidos_agora:
        raise RuntimeError(f"Portal BASE: {motivo}")
    if not lidos_agora and not abertos and not completos and faltam == (antigo.get("faltam") or {}) and (not novos or json.dumps(novos.resumo()["faltam"]) + novos.ate() == antes):
        print("Portal BASE: sem contratos novos.")
        return False
    guardar()
    return True


def abrir_concursos(portal: Portal, novos, maximo: int, guardar=lambda: None) -> int:
    """Abre a ficha dos concursos e das consultas prévias, do mais recente para o mais antigo, para saber quem concorreu e quem foi convidado.
    Os contratos do mesmo procedimento (um por lote) têm a mesma lista: basta abrir um. Devolve quantos procedimentos abriu."""
    n, vistos = 0, set()
    try:
        for dia, ident in novos.por_abrir():
            if ident in vistos:
                continue
            if portal.registos >= maximo or portal.pedidos >= portal.maximo_de_pedidos:
                break
            c = como_no_ficheiro(portal.ficha(int(ident)))
            proc = novos.fichas[dia][ident]["idprocedimento"]
            novos.juntar(dia, c)
            n += 1
            for d, fichas in novos.fichas.items():
                for i, x in fichas.items():
                    if x.get("porAbrir") and proc.startswith("u") and x["idprocedimento"] == proc:
                        del x["porAbrir"]
                        x["concorrentes"], x["entidadesConvidadas"] = c["concorrentes"], c["entidadesConvidadas"]
                        vistos.add(i)
            if n % 25 == 0:
                guardar()
    except (SessaoTerminada, FonteIndisponivel) as e:
        e.abertos = n  # type: ignore[union-attr]
        raise
    return n


# ---- Os anúncios de concursos que o ficheiro ainda não tem ----

CONCURSOS = SAIDA.parent / "concursos.json"
ALTERACAO = "alteração"


def anuncio(linha: dict, d: dict, regioes: dict[str, str]) -> dict | None:
    """Um concurso com a forma dos de concursos.json. O portal não dá os critérios nem os lotes, que só vêm no ficheiro."""
    from .contratos import NOMES_CERTOS
    from .contratos_anuncios import _url, _valor
    from .contratos_lupa import _nome

    ent = (d.get("contractingEntities") or [{}])[0]
    nif, n, pub, fim = re.sub(r"\D", "", ent.get("nif") or ""), (d.get("announcementNumber") or "").strip(), _data(d.get("drPublicationDate")), _data(linha.get("proposalDeadline"))
    if not re.fullmatch(r"\d+/20\d\d", n) or not pub or not fim or not nif:
        return None
    t = (d.get("contractType") or "").lower()
    cpvs = [re.match(r"(\d{8}-\d),\s*(.+)", x.strip()) for x in re.split(r"<br\s*/?>", d.get("cpvs") or "", flags=re.I)]
    r = {
        "n": n, "p": pub, "l": fim, "e": [nif, NOMES_CERTOS.get(nif) or _nome(ent.get("description"))], "o": _nome(d.get("contractDesignation")),
        "t": "o" if "empreitada" in t else "c" if "concess" in t else "s" if "serviços" in t else "b" if "bens" in t else "x",
        "v": _valor(_preco(d.get("basePrice"))), "c": [[m[1], m[2].strip()] for m in cpvs if m][:6], "m": _nome(d.get("modelType")), "k": [], "nl": 0,
        "d": _url(d.get("reference"), "files.diariodarepublica.pt", "dre.pt", "diariodarepublica.pt"), "s": _url(d.get("contractingProcedureUrl")), "b": 1,
    }
    if nif in regioes:
        r["r"] = regioes[nif]
    if "urgente" in ((d.get("type") or "") + r["m"]).lower():
        r["u"] = 1
    return r


def _alterado(r: dict, lista: dict[str, dict]) -> str | None:
    """O anúncio que este altera. O portal não o diz: é o da mesma entidade com as mesmas peças ou, se só houver um, com o mesmo objeto."""
    from .contratos_lupa import _chave_nome

    seus = [x for x in lista.values() if x["e"][0] == r["e"][0] and x["n"] != r["n"] and x["p"] <= r["p"]]
    iguais = [x for x in seus if r["s"] and x["s"] == r["s"]] or [x for x in seus if _chave_nome(x["o"][:100]) == _chave_nome(r["o"][:100])]
    return iguais[0]["n"] if len(iguais) == 1 else None


def recolher_anuncios(portal: Portal, saida: Path | None = None, maximo: int = MAXIMO) -> int:
    """Junta a concursos.json os anúncios publicados depois do último dia do ficheiro que ainda aceitam propostas. Devolve os que leu."""
    from .parlamento import _gravar

    saida = saida or CONCURSOS
    if not saida.exists():
        return 0
    d = json.loads(saida.read_text(encoding="utf-8"))
    hoje = portal.relogio().astimezone(LISBOA).date()
    ficheiro_ate = d.get("ficheiro_ate") or d["ate"]
    dias, vistos = [], {int(k): v for k, v in (d.get("base_vistos") or {}).items() if v > ficheiro_ate}
    dia = date.fromisoformat(ficheiro_ate) + timedelta(days=1)
    while dia <= hoje:
        if dia.weekday() < 5:  # o Diário da República só sai nos dias úteis
            dias.append(dia.isoformat())
        dia += timedelta(days=1)
    lista = {r["n"]: r for r in d["abertos"]}
    lidos, ultimo, erro = 0, d["ate"], None
    try:
        for dia in dias:
            total, linhas = portal.anuncios(dia, 0)
            n, vi = 0, 0
            while linhas:
                for x in linhas:
                    vi += 1
                    ident = int(x["id"])
                    if ident in vistos:
                        continue
                    if _data(x.get("proposalDeadline")) >= hoje.isoformat():
                        if lidos >= maximo:
                            raise SessaoTerminada("chegou ao máximo de registos desta sessão")
                        lidos += 1
                        r = anuncio(x, portal.ficha_do_anuncio(ident), d.get("regioes") or {})
                        if r:
                            if ALTERACAO in (x.get("type") or "").lower() and (antes := _alterado(r, lista)):
                                r["a"] = [antes, lista.pop(antes)["p"]]
                            lista[r["n"]] = r
                    vistos[ident] = dia
                n += 1
                linhas = portal.anuncios(dia, n)[1] if vi < total else []
            if total:
                ultimo = max(ultimo, dia)
    except (SessaoTerminada, FonteIndisponivel) as e:
        erro = e
    print(f"Portal BASE: {lidos} anúncios de concursos novos{'; ' + str(erro) if erro else ''}. Anúncios até {ultimo}.")
    if lidos or ultimo != d["ate"]:
        d.update({"ate": ultimo, "ficheiro_ate": ficheiro_ate, "base_vistos": {str(k): v for k, v in sorted(vistos.items())},
                  "base_lido": portal.relogio().astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                  "abertos": sorted((r for r in lista.values() if r["l"] >= hoje.isoformat()), key=lambda r: (r["l"], r["n"]))})
        _gravar(saida, d)
    if isinstance(erro, SessaoTerminada) and portal.recusas > 1:
        raise erro
    return lidos


# ---- Os contratos de Natal ----

def recolher_natal(portal: Portal, saida: Path | None = None) -> int:
    """Junta a natal.json os contratos de Natal publicados depois do último dia do ficheiro. O portal procura a palavra no texto do contrato."""
    from .contratos_natal import _NATAL, Natal, e_de_natal
    from .parlamento import _gravar

    saida = saida or SAIDA.parent / "natal.json"
    if not saida.exists():
        return 0
    d = json.loads(saida.read_text(encoding="utf-8"))
    ficheiro_ate, hoje = d.get("ficheiro_ate") or d["ate"], portal.relogio().astimezone(LISBOA).date()
    natal, vistos = Natal(d), set(d.get("base_vistos") or [])
    # O último dia lido volta a ver-se: pode ter ficado a meio
    dia, ate, lidos, erro = max(date.fromisoformat(ficheiro_ate) + timedelta(days=1), date.fromisoformat(d["ate"])), d["ate"], 0, None
    try:
        while dia <= hoje:
            total, linhas = portal.de_natal(dia.isoformat(), 0)
            n = 1
            while len(linhas) < total and n <= total // POR_PAGINA:
                linhas += portal.de_natal(dia.isoformat(), n)[1]
                n += 1
            for x in linhas:
                ident, objeto = str(x["id"]), x.get("objectBriefDescription") or ""
                if ident in natal.linhas or ident in vistos:
                    continue
                if e_de_natal(objeto) or not _NATAL.search(objeto):
                    natal.juntar(como_no_ficheiro(portal.ficha(int(ident))))
                    lidos += 1
                vistos.add(ident)
            if dia < hoje or linhas:
                ate = dia.isoformat()
            dia += timedelta(days=1)
    except (SessaoTerminada, FonteIndisponivel) as e:
        erro = e
    print(f"Portal BASE: {lidos} contratos de Natal vistos{'; ' + str(erro) if erro else ''}. Até {ate}.")
    if lidos or ate != d["ate"]:
        _gravar(saida, {**{k: d[k] for k in ("fonte", "url", "atualizado") if k in d}, "ate": ate, "ficheiro_ate": ficheiro_ate, "base_vistos": sorted(vistos), **natal.resumo()})
    if isinstance(erro, SessaoTerminada) and portal.recusas > 1:
        raise erro
    return lidos


def sessao() -> None:
    """Uma sessão completa: primeiro os concursos, que são poucos e têm prazos a correr, depois os contratos de Natal e todos os outros."""
    if not permitido(datetime.now(timezone.utc)):
        print("Portal BASE: entre as 9h e as 18h não se lê (regras do IMPIC).")
        return
    portal = Portal()
    portal.maximo_de_pedidos = PEDIDOS_ANUNCIOS
    portal.registos += recolher_anuncios(portal)
    portal.maximo_de_pedidos = PEDIDOS
    mudaram = 0
    try:
        recolher_natal(portal)
        # Com muitas alterações em atraso, ficam-lhes mais pedidos até se porem em dia
        recolher(portal, reserva=min(RESERVA_MAXIMA, max(RESERVA, RESERVA_REVER + 15 + contratos_alteracoes_base.atrasadas(SAIDA.parent))))
        # Se a última conferência falhou, esta sessão só traz os contratos novos: uma correção que estragasse as contas não pode parar tudo
        if not registo_das_recolhas.a_falhar("contratos-conferir"):
            portal.maximo_de_pedidos = PEDIDOS - RESERVA_REVER
            contratos_alteracoes_base.recolher(portal, SAIDA.parent, MAXIMO)
            portal.maximo_de_pedidos = PEDIDOS
            # Com o que sobra, os contratos dos últimos três meses que mudaram depois de publicados
            mudaram = contratos_rever.rever(portal, SAIDA.parent, MAXIMO)
    finally:
        contratos_totais.completar()
        contratos_camaras.completar(SAIDA.parent)
        contratos_lupa.analisar(SAIDA.parent, forcar=bool(mudaram))
        contratos_mandatos.gravar(SAIDA.parent)
