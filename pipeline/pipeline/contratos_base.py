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
Quando só faltam uns poucos, abre-se a ficha de cada um.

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
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from .contratos import _com_nomes_certos
from .contratos_recentes import DIAS, Recentes, registo
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

URL = "https://www.base.gov.pt/Base4/pt/resultados/"
SAIDA = Path(__file__).resolve().parents[2] / "data" / "contratos" / "recentes.json"
LISBOA = ZoneInfo("Europe/Lisbon")
MAXIMO = 1900
MINUTOS = 55
PEDIDOS = 210
PEDIDOS_ANUNCIOS = 120
PAUSA = 1.5
ESPERA = 180.0
POR_PAGINA = 50
POR_EXPORTACAO = 250
FICHAS = 12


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
    codigos, nomes, tipos = ([y.strip() for y in (d.get(k) or "").split(" | ")] for k in ("cpvs", "cpvsDesignation", "cpvsType"))
    i = tipos.index("Principal") if "Principal" in tipos and len(tipos) == len(codigos) else 0
    cpv, nome = codigos[i], nomes[i] if len(nomes) == len(codigos) else nomes[0]
    return _com_nomes_certos({
        "idcontrato": str(d.get("id") or ""), "dataPublicacao": _data(d.get("publicationDate")), "dataCelebracaoContrato": _data(d.get("signingDate")),
        "adjudicante": gente(d.get("contracting")), "adjudicatarios": gente(d.get("contracted"), vencedor=True),
        "precoContratual": _preco(d.get("initialContractualPrice")), "tipoprocedimento": d.get("contractingProcedureType"),
        "objectoContrato": d.get("objectBriefDescription"), "CPV": [{"cpvID": cpv, "cpvdescricao": nome}] if cpv else [],
        "localExecucao": re.split(r"\s*<br\s*/?>\s*", d.get("executionPlace") or "", flags=re.I),
    })


def _ler_csv(texto: str) -> list[dict]:
    linhas = list(csv.DictReader(io.StringIO(texto.lstrip("\ufeff")), delimiter=";"))
    if "Objeto do Contrato" not in texto[:200]:
        raise ValueError(texto[:200])
    return linhas


def como_na_ficha(x: dict, ident: str) -> dict:
    """Uma linha da exportação com os nomes dos campos da ficha do contrato."""
    def gente(t: str) -> list[dict]:
        r = []
        for e in re.split(r"\s*<br\s*/?>\s*|\s+\|\s+", t or "", flags=re.I):
            m = re.fullmatch(r"(.*\S)\s*\(([A-Za-z]{0,3}[\d][\w .\-]{3,24})\)", e.strip(), flags=re.S)
            if e.strip():
                r.append({"nif": m[2] if m else "-", "description": m[1] if m else e.strip()})  # às pessoas singulares, o portal esconde o NIF
        return r

    return {
        "id": ident, "publicationDate": x["Data de Publicação"], "signingDate": x["Data de Celebração do Contrato"], "executionPlace": x["Local de Execução"],
        "contracting": gente(x["Entidade(s) Adjudicante(s)"]), "contracted": gente(x["Entidade(s) Adjudicatária(s)"]), "cpvs": x["CPV"],
        "cpvsDesignation": x["CPV Designação"], "cpvsType": x.get("CPV Tipo ") or x.get("CPV Tipo"), "initialContractualPrice": x["Preço Contratual"],
        "contractingProcedureType": x["Tipo de Procedimento"], "objectBriefDescription": x["Objeto do Contrato"],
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

    def ficha(self, ident: int) -> dict:
        self.registos += 1
        return self.perguntar(type="detail_contratos", version="177.0", id=str(ident))

    def anuncios(self, dia: str, n: int) -> tuple[int, list[dict]]:
        r = self.perguntar(type="search_anuncios", version="177.0", query=f"tipoacto=0&tipomodelo=0&tipocontrato=0&desdedatapublicacao={dia}&atedatapublicacao={dia}",
                           sort="-drPublicationDate", page=str(n), size=str(POR_PAGINA))
        return int(r.get("total") or 0), r.get("items") or []

    def ficha_do_anuncio(self, ident: int) -> dict:
        return self.perguntar(type="detail_anuncios", version="177.0", id=str(ident))


def ler_dia(portal: Portal, dia: str, r: Recentes, resta: int, guardar=lambda: None) -> tuple[int, int]:
    """Junta os contratos do dia que ainda não se tinham. Devolve (lidos agora, quantos ficaram por ler)."""
    total, linhas = portal.pagina(dia, 0)
    antes, sem_registo = len(r.dias.get(dia) or {}), 0
    tem = lambda x: str(x.get("id")) in (r.dias.get(dia) or {})  # noqa: E731
    por_ler = lambda: max(0, total - len(r.dias.get(dia) or {}) - sem_registo)  # noqa: E731
    lidos = lambda: len(r.dias.get(dia) or {}) - antes + sem_registo  # noqa: E731
    ha_lugar = lambda n: portal.registos + n <= inicio + resta  # noqa: E731
    inicio = portal.registos

    def juntar(ficha: dict) -> None:
        nonlocal sem_registo
        c = registo(como_no_ficheiro(ficha))
        if c and c[0] == dia:
            r.juntar_registo(c)
        else:
            sem_registo += 1

    try:
        if por_ler():
            # A lista completa do dia: dá o número e o preço de todos
            n = 1
            while len(linhas) < total:
                mais = portal.pagina(dia, n)[1]
                if not mais:
                    break
                linhas += mais
                n += 1
            linhas = list({x["id"]: x for x in linhas}.values())
        falta = [x for x in linhas if not tem(x)] if por_ler() else []
        if len(falta) > FICHAS:
            precos = [_preco(x.get("initialContractualPrice")) for x in linhas]
            for de, ate in intervalos(precos, [_preco(x.get("initialContractualPrice")) for x in falta]):
                dentro = [x for x, p in zip(linhas, precos) if de <= p <= ate]
                if not ha_lugar(len(dentro)):
                    continue
                for ident, x in ligar(dentro, portal.exportar(dia, de, ate)).items():
                    if ident not in (r.dias.get(dia) or {}):
                        juntar(como_na_ficha(x, ident))
                guardar()
            falta = [x for x in linhas if not tem(x)] if por_ler() else []
        for x in falta[: 2 * FICHAS]:
            if not ha_lugar(1):
                break
            juntar(portal.ficha(int(x["id"])))
    except (SessaoTerminada, FonteIndisponivel) as e:
        e.dia = (lidos(), por_ler())  # type: ignore[attr-defined]
        raise
    return lidos(), por_ler()


def recolher(portal: Portal | None = None, saida: Path | None = None, maximo: int = MAXIMO) -> bool:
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
    novos, motivo = 0, ""

    def guardar() -> dict:
        lido = portal.relogio().astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        novo = {**base, "ficheiro_ate": ficheiro_ate, "base_lido": lido, "faltam": dict(sorted(faltam.items())), **r.resumo()}
        _gravar(saida, novo)
        return novo

    for dia in dias:
        if dia not in faltam:
            faltam[dia] = 0
        try:
            lidos, por_ler = ler_dia(portal, dia, r, maximo - portal.registos, guardar)
        except (SessaoTerminada, FonteIndisponivel) as e:
            motivo = str(e)
            lidos, por_ler = getattr(e, "dia", (0, faltam[dia]))
        novos += lidos
        faltam[dia] = por_ler
        if not por_ler:
            del faltam[dia]
        if motivo:
            break
    print(f"Portal BASE: {novos} contratos novos em {portal.pedidos} pedidos ({portal.recusas} recusados){'; ' + motivo if motivo else ''}. Por ler: {faltam or 'nenhum'}.")
    if motivo and portal.recusas and not novos:
        raise RuntimeError(f"Portal BASE: {motivo}")
    if not novos and faltam == (antigo.get("faltam") or {}):
        print("Portal BASE: sem contratos novos.")
        return False
    guardar()
    return True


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


def sessao() -> None:
    """Uma sessão completa: primeiro os concursos, que são poucos e têm prazos a correr, e depois os contratos."""
    if not permitido(datetime.now(timezone.utc)):
        print("Portal BASE: entre as 9h e as 18h não se lê (regras do IMPIC).")
        return
    portal = Portal()
    portal.maximo_de_pedidos = PEDIDOS_ANUNCIOS
    portal.registos += recolher_anuncios(portal)
    portal.maximo_de_pedidos = PEDIDOS
    recolher(portal)
