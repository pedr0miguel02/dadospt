"""Resultados eleitorais dos sítios do Ministério da Administração Interna (eleicoes.mai.gov.pt).

São os sítios para onde o Portal do Eleitor (portaldoeleitor.pt, "Eleições passadas") aponta em cada
eleição. Os resultados são os do escrutínio provisório, publicados na noite da eleição.

Há quatro gerações de sítios, cada uma com o seu formato:
 - "html99" (1999 a 2002): páginas HTML, D<distrito>/<código>_<tipo>.html e C<código>/...;
 - "html05" (2004 a 2006): páginas HTML, <tipo>/D<distrito>/Results<código>.html;
 - "tangivel" (2009 a 2019): ficheiros JSON em static-data/ (TERRITORY-RESULTS-<chave>-<eleição>.json);
 - "angular" (2021 a 2025): ficheiros JSON em assets/static/ (territory-results-<chave>-<eleição>.json);
 - "novo" (autárquicas de 2025 e presidenciais de 2026): assets/static/result/territory-electionId=...

Cada território fica com: inscritos, votantes, brancos, nulos, os votos e (quando há) os mandatos de
cada candidatura. Concelhos pelo código DTMN de 4 algarismos (conferido pelo nome).
"""

from __future__ import annotations

import concurrent.futures as cf
import html as html_mod
import json
import re
import threading
from pathlib import Path

import httpx

from .comum import PASTA_BRUTOS, _chave_nome, concelhos_referencia, resolver_concelho, sem_acentos

BASE = "https://www.eleicoes.mai.gov.pt"
CACHE = PASTA_BRUTOS / "mai"
TRABALHADORES = 6

_local = threading.local()


def _cliente() -> httpx.Client:
    c = getattr(_local, "c", None)
    if c is None:
        c = httpx.Client(timeout=httpx.Timeout(60.0, connect=15.0), follow_redirects=True,
                         headers={"User-Agent": "Lusometro/1.0 (+https://www.lusometro.pt)"})
        _local.c = c
    return c


def obter(caminho: str, rede: bool = False) -> bytes | None:
    """O ficheiro <BASE>/<caminho>, guardado em data/brutos/eleicoes/mai (None se não existir)."""
    local = CACHE / re.sub(r"[?&=]", "_", caminho)
    if local.exists() and not rede:
        b = local.read_bytes()
        return None if b == b"404" else b
    for tentativa in range(4):
        try:
            r = _cliente().get(f"{BASE}/{caminho}")
        except httpx.HTTPError:
            if tentativa == 3:
                raise
            continue
        if r.status_code == 404:
            local.parent.mkdir(parents=True, exist_ok=True)
            local.write_bytes(b"404")
            return None
        if r.status_code >= 500 and tentativa < 3:
            continue
        r.raise_for_status()
        local.parent.mkdir(parents=True, exist_ok=True)
        local.write_bytes(r.content)
        return r.content
    return None


def obter_json(caminho: str, rede: bool = False):
    b = obter(caminho, rede)
    if b is None:
        return None
    try:
        return json.loads(b.decode("utf-8-sig"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None  # o sítio devolve uma página de erro em HTML


def em_paralelo(funcao, itens: list) -> list:
    with cf.ThreadPoolExecutor(TRABALHADORES) as ex:
        return list(ex.map(funcao, itens))


# --- Territórios -----------------------------------------------------------------------------

# Distritos e regiões: código do site -> código do Lusómetro
def codigo_distrito(chave6: str) -> str:
    d = chave6[:2]
    return {"30": "30", "40": "20"}.get(d, d)


_DISTRITOS_NOMES = {
    "aveiro": "01", "beja": "02", "braga": "03", "braganca": "04", "castelo branco": "05", "coimbra": "06",
    "evora": "07", "faro": "08", "guarda": "09", "leiria": "10", "lisboa": "11", "portalegre": "12",
    "porto": "13", "santarem": "14", "setubal": "15", "viana do castelo": "16", "vila real": "17",
    "viseu": "18", "acores": "20", "madeira": "30",
}


def distrito_por_nome(nome: str) -> str | None:
    n = re.sub(r"\s+", " ", sem_acentos(nome)).strip()
    n = re.sub(r"^(reg\.? ?aut\.? ?|regiao autonoma (dos|da) )", "", n)
    return _DISTRITOS_NOMES.get(n)


def _chave(nome: str) -> str:
    return _chave_nome(nome)


def concelho_por_nome(nome: str, distrito: str) -> str | None:
    """DTMN de um concelho pelo nome, dentro do distrito (ou região) dado."""
    prefixos = {"20": ("41", "42", "43", "44", "45", "46", "47", "48", "49"), "30": ("31", "32")}.get(distrito, (distrito,))
    ref = {c: _chave(n) for c, n in concelhos_referencia().items() if c[:2] in prefixos}
    k = _chave(nome)
    iguais = [c for c, n in ref.items() if n == k] or [c for c, n in ref.items() if n.startswith(k)]
    return iguais[0] if len(iguais) == 1 else None


def dtmn(chave6: str, nome: str) -> str | None:
    """Código de concelho a partir da chave do site (DDCC00), conferido pelo nome."""
    c = resolver_concelho(chave6, nome)
    if c:
        return c[:4]
    return concelho_por_nome(nome, codigo_distrito(chave6))


# --- Formatos JSON -----------------------------------------------------------------------------

def resultado_json(d: dict | None) -> dict | None:
    if not d:
        return None
    if "localStatus" in d:  # europeias 2009 (primeira versão dos sítios da Tangível)
        votos = {p["acronym"].strip(): int(p.get("votes") or 0) for p in d["localStatus"] if p.get("acronym")}
        mandatos = {p["acronym"].strip(): int(p["mandates"]) for p in d["localStatus"] if p.get("mandates")}
        return {"inscritos": d.get("inscribedVoters"), "votantes": d.get("localStatusNumberVoters"),
                "brancos": d.get("currentBlankVotes"), "nulos": d.get("currentNullVotes"), "votos": votos, "mandatos": mandatos}
    cr = d.get("currentResults") or d.get("data", {}).get("currentResults")
    if not cr:
        return None
    votos: dict[str, int] = {}
    mandatos: dict[str, int] = {}
    tipos: dict[str, str] = {}
    if cr.get("hasNoVoting"):
        return {"sem_votacao": True, "votos": {}}
    for p in cr.get("resultsParty") or []:
        s = (p.get("acronym") or "").strip()
        if not s:
            continue
        votos[s] = votos.get(s, 0) + int(p.get("votes") or 0)
        if p.get("mandates"):
            mandatos[s] = mandatos.get(s, 0) + int(p["mandates"])
        if p.get("typeId") == 3:
            tipos[s] = "gce"
        elif p.get("typeId") == 2:
            tipos[s] = "coligacao"
    out = {
        "inscritos": cr.get("subscribedVoters"),
        "votantes": cr.get("numberVoters") or cr.get("totalVoters"),
        "brancos": cr.get("blankVotes"),
        "nulos": cr.get("nullVotes"),
        "votos": votos,
        "mandatos": mandatos,
    }
    if tipos:
        out["tipos"] = tipos
    return out


class SitioJSON:
    """Sítios "tangivel" e "angular": territórios por chave (LOCAL-010100, FOREIGN-600000, ...)."""

    def __init__(self, sitio: str, formato: str, rede: bool, circulos_fora: bool = False):
        self.sitio, self.formato, self.rede, self.ar = sitio, formato, rede, circulos_fora

    def _res(self, chave: str, eleicao: str):
        if self.formato == "tangivel09":
            return obter_json(f"{self.sitio}/data/GlobalAndLocalResults/{chave}", self.rede)
        if self.formato == "tangivel":
            return obter_json(f"{self.sitio}/static-data/territory-results/TERRITORY-RESULTS-{chave}-{eleicao}.json", self.rede)
        return obter_json(f"{self.sitio}/assets/static/territory-results/territory-results-{chave}-{eleicao}.json", self.rede)

    def _filhos(self, chave: str) -> list[dict]:
        if self.formato == "tangivel09":
            d = obter_json(f"{self.sitio}/data/LocalTerritoryChilds/{chave}", self.rede)
        elif self.formato == "tangivel":
            d = obter_json(f"{self.sitio}/static-data/territory-children/TERRITORY-CHILDREN-{chave}.json", self.rede)
        else:
            d = obter_json(f"{self.sitio}/assets/static/territory-children/territory-children-{chave}.json", self.rede)
        return d or []

    def arvore(self) -> dict:
        """Chaves dos territórios: país, estrangeiro, distritos e concelhos (com o nome)."""
        distritos = [f for f in self._filhos("LOCAL-500000") if f["territoryKey"].startswith("LOCAL-")]
        concelhos: list[tuple[str, str, str]] = []  # (chave, nome, distrito)

        def descer(f):
            out = []
            pendentes = [f]
            while pendentes:
                x = pendentes.pop()
                for k in self._filhos(x["territoryKey"]):
                    ch = k["territoryKey"].split("-")[1]
                    if ch.endswith("0000"):
                        pendentes.append(k)  # ilha: desce mais um nível
                    elif ch.endswith("00"):
                        out.append((k["territoryKey"], k["name"], codigo_distrito(f["territoryKey"].split("-")[1])))
            return out

        for lista in em_paralelo(descer, distritos):
            concelhos.extend(lista)
        globais = self._filhos("GLOBAL-990000")
        estrangeiro = [f for f in globais if f["territoryKey"].startswith("FOREIGN-")]
        circulos_fora = []
        if self.ar:  # legislativas: os círculos da Europa e de Fora da Europa
            for e in estrangeiro:
                circulos_fora += [f for f in self._filhos(e["territoryKey"])
                                  if f["territoryKey"].startswith("FOREIGN-") and "europa" in sem_acentos(f["name"])]
        return {"distritos": distritos, "concelhos": concelhos, "estrangeiro": estrangeiro, "circulos_fora": circulos_fora}

    def resultados(self, arv: dict, eleicao: str, com_concelhos: bool = True) -> dict:
        r = lambda chave: resultado_json(self._res(chave, eleicao))
        out: dict = {
            "total": r("GLOBAL-990000") or r("LOCAL-500000"),
            "territorio_nacional": r("LOCAL-500000"),
        }
        # Estrangeiro e, nas legislativas, os círculos da Europa e de Fora da Europa: as chaves mudam
        # de ano para ano, por isso vê-se o nome de cada uma
        chaves = {"FOREIGN-600000", "FOREIGN-700000", "FOREIGN-800000", "FOREIGN-900000"}
        chaves |= {f["territoryKey"] for f in arv["estrangeiro"] + arv["circulos_fora"]}
        for chave, d in zip(sorted(chaves), em_paralelo(lambda k: self._res(k, eleicao), sorted(chaves))):
            if not d:
                continue
            n = sem_acentos(d.get("territoryName") or d.get("localStatusName") or "").strip()
            x = resultado_json(d)
            if not x:
                continue
            if n.startswith("estrangeiro"):
                out["estrangeiro"] = x
            elif self.ar and n == "fora da europa":
                out.setdefault("circulos_fora", {})["FE"] = {"nome": "Fora da Europa", **x}
            elif self.ar and n == "europa":
                out.setdefault("circulos_fora", {})["EU"] = {"nome": "Europa", **x}
        ds = em_paralelo(lambda f: (codigo_distrito(f["territoryKey"].split("-")[1]), f["name"], r(f["territoryKey"])), arv["distritos"])
        out["distritos"] = {c: {"nome": n, **x} for c, n, x in ds if x}
        if com_concelhos:
            cs = em_paralelo(lambda t: (t, r(t[0])), arv["concelhos"])
            out["concelhos"] = {}
            for (chave, nome, d), x in cs:
                if not x:
                    continue
                cod = dtmn(chave.split("-")[1], nome)
                if cod is None:
                    raise ValueError(f"{self.sitio}: concelho desconhecido {chave} {nome}")
                if cod in out["concelhos"]:
                    raise ValueError(f"{self.sitio}: concelho repetido {cod} ({nome})")
                out["concelhos"][cod] = {"nome": nome, **x}
        return out


def regional_json(sitio: SitioJSON, raiz: str, eleicao: str) -> dict:
    """Regionais (Madeira: LOCAL-300000; Açores: LOCAL-400000). Nos Açores cada ilha é um círculo,
    mais o círculo de compensação; na Madeira há um só círculo."""
    r = lambda chave: resultado_json(sitio._res(chave, eleicao))
    out: dict = {"total": r("GLOBAL-990000") or r(raiz), "circulos": {}, "concelhos": {}}
    filhos = sitio._filhos(raiz)
    concelhos: list[tuple[str, str]] = []
    for f in filhos:
        ch = f["territoryKey"].split("-")[1]
        if ch.endswith("0000"):  # ilha ou compensação: um círculo
            codigo = "CP" if f.get("compensation") or ch.startswith("51") else ch[:2]
            x = r(f["territoryKey"])
            if x:
                out["circulos"][codigo] = {"nome": f["name"], **x}
            if codigo != "CP":
                concelhos += [(k["territoryKey"], k["name"]) for k in sitio._filhos(f["territoryKey"])]
        else:
            concelhos.append((f["territoryKey"], f["name"]))
    for (chave, nome), x in zip(concelhos, em_paralelo(lambda t: r(t[0]), concelhos)):
        if not x:
            continue
        cod = dtmn(chave.split("-")[1], nome)
        if cod is None or cod in out["concelhos"]:
            raise ValueError(f"{sitio.sitio}: concelho desconhecido ou repetido {chave} {nome}")
        out["concelhos"][cod] = {"nome": nome, **x}
    return out


def regional_html(sitio: str, rede: bool) -> dict:
    """Regionais da Madeira de 2007: R220000.html (região) e R<código>.html (concelhos)."""
    total = resultado_html(obter(f"{sitio}/R220000.html", rede))
    out: dict = {"total": total, "circulos": {}, "concelhos": {}}
    opcoes = [(v, n) for v, n in _opcoes(obter(f"{sitio}/R220000.html", rede)) if v != "220000"]
    for (v, nome), x in zip(opcoes, em_paralelo(lambda t: resultado_html(obter(f"{sitio}/R{t[0]}.html", rede)), opcoes)):
        if not x:
            continue
        c = resolver_concelho(v, nome)
        cod = c[:4] if c else concelho_por_nome(nome, "30")
        if cod is None or cod in out["concelhos"]:
            raise ValueError(f"{sitio}: concelho desconhecido ou repetido {v} {nome}")
        out["concelhos"][cod] = {"nome": nome, **x}
    return out


class SitioNovo:
    """Sítios de 2025 em diante: territórios por número, só com o nome."""

    def __init__(self, sitio: str, eleicao: int, rede: bool):
        self.sitio, self.eleicao, self.rede = sitio, eleicao, rede
        self.dados = obter_json(f"{sitio}/assets/static/election/data-electionId={eleicao}.json", rede)["data"]

    def _filhos(self, tid: int) -> list[dict]:
        d = obter_json(f"{self.sitio}/assets/static/territory/children-electionId={self.eleicao}-territoryId={tid}.json", self.rede)
        return (d or {}).get("data") or []

    def _res(self, tid: int, orgao: int):
        return resultado_json(obter_json(f"{self.sitio}/assets/static/result/territory-electionId={self.eleicao}-territoryId={tid}-organId={orgao}.json", self.rede))

    def orgao(self, chave: str) -> int:
        return next(o["id"] for o in self.dados["organs"] if o["key"] == chave)

    def arvore(self) -> dict:
        principais = {t["publicPath"]: t["id"] for t in self.dados["mainTerritories"]}
        pais = principais.get("8100")
        distritos = self._filhos(pais)
        concelhos = []

        def descer(d):
            cod_d = distrito_por_nome(d["descriptionShort"])
            if cod_d is None:
                raise ValueError(f"{self.sitio}: distrito desconhecido {d['descriptionShort']}")
            out = []
            pendentes = [d]
            while pendentes:
                x = pendentes.pop()
                for f in self._filhos(x["id"]):
                    if f.get("typeId") in (5, 6, 7) and not concelho_por_nome(f["descriptionShort"], cod_d):
                        pendentes.append(f)  # ilha
                    else:
                        out.append((f["id"], f["descriptionShort"], cod_d))
            return out

        for lista in em_paralelo(descer, distritos):
            concelhos.extend(lista)
        return {"global": principais.get("99"), "pais": pais, "estrangeiro": principais.get("60"),
                "distritos": [(distrito_por_nome(d["descriptionShort"]), d["id"], d["descriptionShort"]) for d in distritos],
                "concelhos": concelhos}

    def resultados(self, arv: dict, orgao: int, com_concelhos: bool = True) -> dict:
        out: dict = {"total": self._res(arv["global"] or arv["pais"], orgao), "territorio_nacional": self._res(arv["pais"], orgao)}
        if arv["estrangeiro"]:
            out["estrangeiro"] = self._res(arv["estrangeiro"], orgao)
        ds = em_paralelo(lambda t: (t, self._res(t[1], orgao)), arv["distritos"])
        out["distritos"] = {c: {"nome": n, **x} for (c, _, n), x in ds if x}
        if com_concelhos:
            cs = em_paralelo(lambda t: (t, self._res(t[0], orgao)), arv["concelhos"])
            out["concelhos"] = {}
            for (tid, nome, d), x in cs:
                if not x:
                    continue
                cod = concelho_por_nome(nome, d)
                if cod is None:
                    raise ValueError(f"{self.sitio}: concelho desconhecido {nome} ({d})")
                if cod in out["concelhos"]:
                    raise ValueError(f"{self.sitio}: concelho repetido {cod} ({nome})")
                out["concelhos"][cod] = {"nome": nome, **x}
        return out


# --- Formatos HTML (1999 a 2006) -------------------------------------------------------------------

def _linhas_html(b: bytes) -> list[list[str]]:
    s = b.decode("latin-1")
    s = re.sub(r"(?is)<(script|style).*?</\1>", " ", s)
    s = re.sub(r"(?i)<br\s*/?>", " ", s)
    linhas = []
    for tr in re.findall(r"(?is)<tr[^>]*>(.*?)(?=<tr[^>]*>|</table>|$)", s):
        cel = [re.sub(r"\s+", " ", html_mod.unescape(re.sub(r"<[^>]+>", " ", c))).strip()
               for c in re.findall(r"(?is)<t[dh][^>]*>(.*?)(?=<t[dh][^>]*>|</tr>|$)", tr)]
        cel = [c for c in cel if c]
        if cel:
            linhas.append(cel)
    return linhas


_ROTULOS = {"inscritos": "inscritos", "votantes": "votantes", "brancos": "brancos", "nulos": "nulos",
            "votos em branco": "brancos", "votos nulos": "nulos", "em branco": "brancos"}


def _int(t: str) -> int | None:
    t = t.replace(".", "").replace(" ", "").replace("\xa0", "")
    return int(t) if re.fullmatch(r"\d+", t) else None


def _pct(t: str) -> bool:
    return bool(re.fullmatch(r"\d+([,.]\d+)?\s*%?", t))


def resultado_html(b: bytes | None) -> dict | None:
    """Resultados de uma página antiga: uma linha por candidatura (nome, votos, %, mandatos se os
    houver) e as linhas Inscritos, Votantes, Brancos e Nulos."""
    if not b:
        return None
    out: dict = {"inscritos": None, "votantes": None, "brancos": None, "nulos": None, "votos": {}, "mandatos": {}}
    planas = [c for l in _linhas_html(b) for c in l]
    for i, c in enumerate(planas[:-1]):
        campo = _ROTULOS.get(sem_acentos(c).rstrip(": "))
        if campo and out[campo] is None and _int(planas[i + 1]) is not None:
            out[campo] = _int(planas[i + 1])
    for l in _linhas_html(b):
        if len(l) < 3 or _int(l[0]) is not None or sem_acentos(l[0]).rstrip(": ") in _ROTULOS or sem_acentos(l[0]).startswith(("abstencao", "total")):
            continue
        if _int(l[1]) is None or not _pct(l[2]):
            continue
        nome = l[0]
        out["votos"][nome] = out["votos"].get(nome, 0) + _int(l[1])
        if len(l) >= 4 and _int(l[3]):
            out["mandatos"][nome] = _int(l[3])
    return out if out["votos"] else None


# Distritos e regiões nos sítios antigos: 21 Açores, 22 Madeira
def distrito_html(chave6: str) -> str:
    d = chave6[:2]
    return {"21": "20", "22": "30"}.get(d, d)


def _opcoes(b: bytes) -> list[tuple[str, str]]:
    t = b.decode("latin-1")
    return [(v, re.sub(r"\s+", " ", html_mod.unescape(n)).strip())
            for v, n in re.findall(r'(?is)<option[^>]*value="?(\d{6})"?[^>]*>([^<]*)', t)]


def nome_proprio(nome: str) -> str:
    """"CAVACO SILVA" -> "Cavaco Silva" (os nomes dos candidatos vêm em maiúsculas nos sítios antigos)."""
    if nome != nome.upper():
        return nome
    pequenas = {"de", "da", "do", "das", "dos", "e"}
    return " ".join(p.lower() if p.lower() in pequenas and i else p.capitalize() for i, p in enumerate(nome.lower().split()))


class SitioHTML:
    """Sítios de 1999 a 2006. formato "html99": D<dd>0000/<cod>_<suf>.html e D<dd>0000/C<cod>/<cod>_<suf>.html;
    formato "html05": <prefixo>/D<dd>/Results<cod>.html (lista de concelhos em <prefixo>/D<dd>/index.html)."""

    def __init__(self, sitio: str, formato: str, sufixo: str, rede: bool):
        self.sitio, self.formato, self.sufixo, self.rede = sitio, formato, sufixo, rede

    def _pagina(self, cod: str) -> str:
        dd = cod[:2]
        if self.formato == "html99":
            if cod.endswith("0000"):
                return f"{self.sitio}/D{cod}/{cod}_{self.sufixo}.html"
            return f"{self.sitio}/D{dd}0000/C{cod}/{cod}_{self.sufixo}.html"
        if self.formato == "html06":
            return f"{self.sitio}/html/IS/D{dd}/Results{cod}.html"
        return f"{self.sitio}/{self.sufixo}/D{dd}/Results{cod}.html"

    def _lista(self, cod: str) -> list[tuple[str, str]]:
        if self.formato == "html99":
            paginas = [self._pagina(cod)]
        else:
            # Nos Açores, os concelhos ainda tinham os códigos dos três distritos antigos (19, 20 e 21)
            dds = ["19", "20", "21"] if cod[:2] == "21" else [cod[:2]]
            if self.formato == "html06":
                paginas = [f"{self.sitio}/html/ISD{dd}.html" for dd in dds]
            else:
                paginas = [f"{self.sitio}/{self.sufixo}/D{dd}/index.html" for dd in dds]
        out = []
        for p in paginas:
            b = obter(p, self.rede)
            out += _opcoes(b) if b else []
        return out

    def arvore(self) -> dict:
        distritos = [(v, n) for v, n in self._lista("230000") if v.endswith("0000") and v != "230000"]
        if not distritos and self.formato in ("html05", "html06"):
            distritos = [(v, n) for v, n in self._lista("010000") if v.endswith("0000") and v != "230000"]
        concelhos = []
        for lista, (dv, _) in zip(em_paralelo(lambda d: self._lista(d[0]), distritos), distritos):
            aceites = ("19", "20", "21") if dv[:2] == "21" else (dv[:2],)
            concelhos += [(v, n, distrito_html(dv)) for v, n in lista if v[:2] in aceites and not v.endswith("0000")]
        return {"distritos": distritos, "concelhos": sorted(set(concelhos))}

    def resultados(self, arv: dict, com_concelhos: bool = True) -> dict:
        r = lambda cod: resultado_html(obter(self._pagina(cod), self.rede))
        total = r("230000")
        out: dict = {"total": total, "territorio_nacional": total}
        ds = em_paralelo(lambda d: (d, r(d[0])), arv["distritos"])
        out["distritos"] = {distrito_html(v): {"nome": n, **x} for (v, n), x in ds if x}
        if com_concelhos:
            cs = em_paralelo(lambda t: (t, r(t[0])), arv["concelhos"])
            out["concelhos"] = {}
            for (v, nome, d), x in cs:
                if not x:
                    continue
                c = resolver_concelho(v, nome)
                cod = c[:4] if c and c[:2] in ({"20": tuple("41 42 43 44 45 46 47 48 49".split()), "30": ("31", "32")}.get(d, (d,))) else concelho_por_nome(nome, d)
                if cod is None:
                    raise ValueError(f"{self.sitio}: concelho desconhecido {v} {nome}")
                if cod in out["concelhos"]:
                    raise ValueError(f"{self.sitio}: concelho repetido {cod} ({nome})")
                out["concelhos"][cod] = {"nome": nome, **x}
            if getattr(self, "formato", "") in ("html05", "html06"):
                self._completar(out["concelhos"], {v for v, _, _ in arv["concelhos"]}, r)
        return out

    def _completar(self, concelhos: dict, usados: set[str], r) -> None:
        """As listas de concelhos de 2005 deixam de fora o último de cada distrito: procura-se a página
        de cada concelho em falta pelo código (no continente, o mesmo; nas ilhas, os códigos antigos)."""
        for dtmn_, nome in concelhos_referencia().items():
            if dtmn_ in concelhos:
                continue
            if dtmn_[:2] in ("31", "32"):
                tentativas = [f"22{n:02d}00" for n in range(1, 12)]
            elif dtmn_[:2] >= "41":
                tentativas = [f"{d}{n:02d}00" for d in ("19", "20", "21") for n in range(1, 10)]
            else:
                tentativas = [dtmn_ + "00"]
            alvo = re.sub(r"[^A-Z]", "", sem_acentos(nome).upper())
            for cod in tentativas:
                if cod in usados:
                    continue
                b = obter(self._pagina(cod), self.rede)
                # no continente o código é o mesmo; nas ilhas confere-se o nome na página
                if not b or (len(tentativas) > 1 and alvo not in re.sub(r"[^A-Z]", "", sem_acentos(b.decode("latin-1")).upper())):
                    continue
                x = r(cod)
                if x:
                    concelhos[dtmn_] = {"nome": nome, **x}
                    usados.add(cod)
                    break


# --- Estrangeiro por país e freguesias (só nos sítios JSON, desde 2009) --------------------------------

_CONTENTORES = {"estrangeiro", "europa", "fora da europa", "africa", "america", "asia e oceania"}

# Nome no sítio (sem acentos, minúsculas) -> código ISO 3166 (ou um grupo de países: X..)
_PAISES = {
    "alemanha": "DE", "andorra": "AD", "angola": "AO", "argentina": "AR", "arabia saudita": "SA", "australia": "AU",
    "brasil": "BR", "bulgaria": "BG", "belgica": "BE", "cabo verde": "CV", "canada": "CA", "catar": "QA", "qatar": "QA",
    "chile": "CL", "china": "CN", "chipre": "CY", "chequia": "CZ", "republica checa": "CZ", "colombia": "CO",
    "colombia ": "CO", "congo": "CG", "congo (republica democratica do)": "CD", "republica democratica do congo": "CD",
    "coreia (republica da)": "KR", "costa do marfim": "CI", "croacia": "HR", "dinamarca": "DK",
    "emirados arabes unidos": "AE", "emiratos arabes unidos": "AE", "eslovaquia": "SK", "espanha": "ES",
    "estados unidos da america": "US", "etiopia": "ET", "federacao da russia": "RU", "russia": "RU", "finlandia": "FI",
    "franca": "FR", "grecia": "GR", "guine-bissau": "GW", "holanda": "NL", "paises baixos": "NL", "hungria": "HU",
    "indonesia": "ID", "irlanda": "IE", "israel": "IL", "italia": "IT", "japao": "JP", "luxemburgo": "LU",
    "marrocos": "MA", "mocambique": "MZ", "mexico": "MX", "namibia": "NA", "noruega": "NO", "panama": "PA",
    "peru": "PE", "polonia": "PL", "quenia": "KE", "reino unido": "GB",
    "reino unido da gra-bretanha e irlanda do norte": "GB", "romenia": "RO", "senegal": "SN", "singapura": "SG",
    "suecia": "SE", "suica": "CH", "sao tome e principe": "ST", "servia": "RS", "tailandia": "TH", "timor": "TL",
    "timor-leste": "TL", "tunisia": "TN", "turquia": "TR", "uruguai": "UY", "venezuela": "VE",
    "venezuela (republica bolivariana da)": "VE", "zimbabue": "ZW", "zimbabwe": "ZW", "africa do sul": "ZA",
    "austria": "AT", "india": "IN", "ucrania": "UA", "colombia": "CO",
    "restantes paises da europa": "XEU", "paises de africa": "XAF", "restantes paises de africa": "XAF",
    "restantes paises da america": "XAM", "restantes paises da asia e oceania": "XAS", "paises da asia e oceania": "XAS",
    "paises da america e africa": "XAA", "restantes paises da america e africa": "XAA",
}


def codigo_pais(nome: str) -> str:
    n = re.sub(r"\s+", " ", sem_acentos(nome)).strip()
    if n not in _PAISES:
        raise ValueError(f"país desconhecido: {nome}")
    return _PAISES[n]


def _folhas_estrangeiro(filhos, raizes: list) -> list[tuple]:
    """Os países (ou grupos de países) do estrangeiro: desce pelos continentes, pára no país (os
    consulados, por baixo, não interessam)."""
    vistos, folhas, pend = set(), [], [(k, None) for k in raizes]
    while pend:
        k, nome = pend.pop()
        if k in vistos:
            continue
        vistos.add(k)
        if nome is None or sem_acentos(nome).strip() in _CONTENTORES:
            pend += filhos(k)
        else:
            folhas.append((k, nome))
    return folhas


def _por_pais(folhas: list[tuple], res) -> dict:
    out: dict = {}
    for (k, nome), x in zip(folhas, em_paralelo(lambda t: res(t[0]), folhas)):
        if not x or x.get("sem_votacao"):
            continue
        cod = codigo_pais(nome)
        if cod in out:  # o mesmo país com dois nomes (não acontece, mas por segurança soma-se)
            raise ValueError(f"país repetido: {nome}")
        out[cod] = x
    return out


def paises_json(sitio: SitioJSON, eleicao: str) -> dict:
    filhos = lambda k: [(x["territoryKey"], x["name"]) for x in sitio._filhos(k) if x["territoryKey"].startswith("FOREIGN-")]
    folhas = _folhas_estrangeiro(filhos, ["FOREIGN-600000", "FOREIGN-700000", "FOREIGN-800000", "FOREIGN-900000"])
    return _por_pais(folhas, lambda k: resultado_json(sitio._res(k, eleicao)))


def paises_novo(sitio: SitioNovo, arv: dict, orgao: int) -> dict:
    if not arv.get("estrangeiro"):
        return {}
    filhos = lambda k: [(x["id"], x["descriptionShort"]) for x in sitio._filhos(k)]
    folhas = _folhas_estrangeiro(filhos, [arv["estrangeiro"]])
    return _por_pais(folhas, lambda k: sitio._res(k, orgao))


def freguesias_json(sitio: SitioJSON, arv: dict, eleicoes: list[str]) -> dict:
    """{concelho: {órgão/eleição: {freguesia: resultado}}} para os concelhos da árvore."""
    pares = []
    for chave, nome, _d in arv["concelhos"]:
        cod = dtmn(chave.split("-")[1], nome)
        for f in sitio._filhos(chave):
            pares.append((cod, f["territoryKey"], f["name"]))
    pedidos = [(p, e) for p in pares for e in eleicoes]
    out: dict = {}
    for ((cod, chave, nome), e), x in zip(pedidos, em_paralelo(lambda t: resultado_json(sitio._res(t[0][1], t[1])), pedidos)):
        if x:
            out.setdefault(cod, {}).setdefault(e, {})[nome] = x
    return out


def freguesias_novo(sitio: SitioNovo, arv: dict, orgaos: dict[str, int]) -> dict:
    pares = []
    for tid, nome, d in arv["concelhos"]:
        cod = concelho_por_nome(nome, d)
        for f in sitio._filhos(tid):
            pares.append((cod, f["id"], f["descriptionShort"]))
    pedidos = [(p, k, o) for p in pares for k, o in orgaos.items()]
    out: dict = {}
    for ((cod, tid, nome), k, o), x in zip(pedidos, em_paralelo(lambda t: sitio._res(t[0][1], t[2]), pedidos)):
        if x:
            out.setdefault(cod, {}).setdefault(k, {})[nome] = x
    return out
