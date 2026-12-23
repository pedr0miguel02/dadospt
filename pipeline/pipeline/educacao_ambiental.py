"""Onde se aprende sobre a natureza: os equipamentos de educação ambiental (centros de interpretação, de ciência viva, museus, quintas
pedagógicas…) e as organizações não governamentais de ambiente do registo nacional. Duas camadas do SNIAmb, da Agência Portuguesa do Ambiente.

Os endereços da internet confirmam-se um a um (`e_o_sitio`): há domínios que já não são da entidade. O concelho de cada ponto vem da CAOP (Direção-Geral do Território, WFS) e só se pergunta para os pontos novos. Das associações não se
guardam moradas, telefones nem emails: algumas moradas têm o nome de uma pessoa.

Saída: data/temas/educacao-ambiental.json.
"""

from __future__ import annotations

import html
import json
import re
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

import httpx

from .rede import USER_AGENT, Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "educacao-ambiental.json"
SERVICO = "https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Promocao_e_Cidadania_Ambiental/MapServer"
CAOP = "https://geo2.dgterritorio.gov.pt/geoserver/{0}/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames={0}:{1}&outputFormat=application/json&count=2&propertyName=dtmn"
PAGINA = "https://dados.gov.pt/pt/datasets/60255bcb454ae3a8b5284ecf/"
TIPOS = {"Centro de interpretação ambiental": "interpretacao", "Centro de educação ambiental": "educacao", "Museu": "museu", "Centro de ciência viva": "ciencia", "Parque ambiental": "parque",
         "Biblioteca/Centro de documentação": "biblioteca", "Quinta pedagógica": "quinta", "Ecoteca": "educacao", "Outro": "outro"}
AMBITOS = {"Nacional": "nacional", "Regional": "regional", "Local": "local", "Sem Ambito": "sem", "Equiparada": "equiparada"}


def texto(t: object) -> str:
    return re.sub(r"\s+", " ", str(t or "")).strip(" .;|")


def sitio(u: object) -> str:
    """Só um endereço de internet completo, sem espaços."""
    s = str(u or "").strip()
    if s and not re.match(r"https?://", s, re.I) and re.fullmatch(r"[\w.-]+\.[a-z]{2,}(?:/\S*)?", s, re.I):
        s = "http://" + s
    if re.match(r"https?://(?:[\d.:\[]+(?:/|$)|localhost)", s, re.I):
        return ""
    return s if re.fullmatch(r"https?://[^\s\"'<>]+\.[^\s\"'<>]+", s, re.I) else ""


def equipamento(f: dict, ano: int) -> dict | None:
    a, g = f["attributes"], f.get("geometry") or {}
    if not texto(a.get("eqnome")) or not isinstance(g.get("x"), (int, float)):
        return None
    aberto = a.get("eqanoc")
    outro = texto(a.get("eqoenqua"))
    return {"id": str(a["id"]).strip("{}").lower(), "nome": texto(a["eqnome"]), "tipo": TIPOS.get(texto(a.get("eqenquad")), "outro"), **({"outro": outro} if outro and len(outro) <= 45 else {}),
            "lon": round(g["x"], 5), "lat": round(g["y"], 5), "ano": aberto if isinstance(aberto, int) and 1700 <= aberto <= ano else None,
            "horario": texto(a.get("eqhfunc")), "acesso": {"Sim": 2, "Parcialmente": 1, "Não": 0}.get(texto(a.get("eqacess"))), "sitio": sitio(a.get("equrl"))}


def associacao(f: dict) -> dict | None:
    a, g = f["attributes"], f.get("geometry") or {}
    if a.get("ativa") != 1 or not texto(a.get("nome")):
        return None
    return {"id": a["objectid"], "nome": texto(a["nome"]), "sigla": texto(a.get("acronimo")), "ambito": AMBITOS.get(texto(a.get("ambito")), "sem"), "sitio": sitio(a.get("web_page")),
            **({"lon": round(g["x"], 5), "lat": round(g["y"], 5)} if isinstance(g.get("x"), (int, float)) else {})}


def _simples(t: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")


def e_o_sitio(codigo: int, pagina: str, url: str, nome: str) -> bool | None:
    """Se o endereço do registo ainda é o da entidade. O registo é antigo e há domínios que hoje são de outros: fora do «.pt», a página tem de
    falar de, pelo menos, duas palavras do nome. None: não respondeu, ou não deixou ler."""
    pt = bool(re.match(r"https?://[^/]+\.pt(?:[:/]|$)", url, re.I))
    if codigo in (404, 410):
        return False
    if codigo != 200:
        return True if pt and codigo else None
    palavras = {x for x in re.findall(r"[a-z]{5,}", _simples(nome))} - {"portuguesa", "portugal"}
    t = _simples(html.unescape(re.sub(r"<(script|style)[\s\S]*?</\1>", " ", pagina)))
    achadas = sum(x in t for x in palavras)
    return True if achadas >= min(2, len(palavras)) else pt and not re.search(r"\bcasino|domain (?:registered|for sale)", t)


def verificar(url: str, nome: str) -> bool | None:
    try:
        with httpx.Client(timeout=15, follow_redirects=True, headers={"User-Agent": USER_AGENT}) as c:
            r = c.get(url)
            return e_o_sitio(r.status_code, r.text[:400_000], str(r.url), nome)
    except (httpx.HTTPError, ValueError, UnicodeError) as erro:
        return False if re.search(r"name or service not known|no address associated|nodename nor servname", str(erro), re.I) else None


def ler_camada(http: Cliente, n: int) -> list[dict]:
    r = json.loads(http.obter(f"{SERVICO}/{n}/query", params={"where": "1=1", "outFields": "*", "outSR": "4326", "f": "json", "resultRecordCount": "2000"}).texto)
    if "features" not in r:
        raise ValueError(f"SNIAmb, camada {n}: {str(r)[:120]}")
    if r.get("exceededTransferLimit"):
        raise ValueError(f"SNIAmb, camada {n}: a resposta veio cortada")
    return r["features"]


def concelho(http: Cliente, lon: float, lat: float) -> str | None:
    """O código do concelho que contém o ponto; se cair no mar ou no rio, o que estiver a menos de 500 metros."""
    zona = ("caop_ram", "ram_municipios") if lat < 34 else ("caop_raa", "raa_oci_municipios") if lon < -30 else ("caop_raa", "raa_cen_ori_municipios") if lon < -20 else ("caop_continente", "cont_municipios")
    for filtro in ("INTERSECTS(geometria,SRID=4326;POINT({} {}))", "DWITHIN(geometria,SRID=4326;POINT({} {}),500,meters)"):
        r = json.loads(http.obter(f"{CAOP.format(*zona)}&cql_filter={quote(filtro.format(lon, lat))}").texto)
        if r.get("features"):
            return str(r["features"][0]["properties"]["dtmn"])
    return None


def recolher(forcar: bool = False) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if not forcar and antes.get("atualizado") and (agora - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00"))).days < 30:
        print("Educação ambiental: lida há menos de um mês.")
        return False
    http = Cliente(tempo_limite=60)
    eq = [e for f in ler_camada(http, 0) if (e := equipamento(f, agora.year))]
    ong = [o for f in ler_camada(http, 1) if (o := associacao(f))]
    if len(eq) < 300 or len(ong) < 80:
        raise ValueError(f"SNIAmb: {len(eq)} equipamentos e {len(ong)} associações")
    sabidos = {(x["lon"], x["lat"]): x["concelho"] for k in ("equipamentos", "associacoes") for x in antes.get(k) or [] if x.get("concelho")}
    for x in eq + ong:
        if "lon" in x:
            p = (x["lon"], x["lat"])
            if p not in sabidos:
                sabidos[p] = concelho(http, *p)
            if sabidos[p]:
                x["concelho"] = sabidos[p]
    # Quem não responde fica como estava; se é novo, só com endereço português
    com = [x for x in eq + ong if x["sitio"]]
    tinham = {(k, x["id"]): x["sitio"] for k in ("equipamentos", "associacoes") for x in antes.get(k) or []}
    with ThreadPoolExecutor(12) as p:
        for x, ok in zip(com, p.map(lambda x: verificar(x["sitio"], x["nome"]), com)):
            chave = ("equipamentos" if "tipo" in x else "associacoes", x["id"])
            if ok is None:
                ok = tinham.get(chave) == x["sitio"] or ".pt" in x["sitio"]
            if not ok:
                x["sitio"] = ""
    eq.sort(key=lambda x: (x["nome"].lower(), x["id"]))
    ong.sort(key=lambda x: (x["nome"].lower(), x["id"]))
    SAIDA.write_text(json.dumps({"fonte": "Agência Portuguesa do Ambiente, SNIAmb", "url": PAGINA, "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), "equipamentos": eq, "associacoes": ong}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Educação ambiental: {len(eq)} equipamentos, {len(ong)} associações, {sum('concelho' not in x for x in eq + ong)} sem concelho.")
    return antes.get("equipamentos") != eq or antes.get("associacoes") != ong
