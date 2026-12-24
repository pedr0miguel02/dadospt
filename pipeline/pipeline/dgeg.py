"""O que a Direção-Geral de Energia e Geologia licencia: minas, pedreiras, águas minerais, minas antigas e centrais elétricas.

A DGEG tem estas camadas em dados abertos (CC BY 4.0, dados.gov.pt) num serviço de mapas que responde em JSON. Guardam-se o contorno
simplificado das minas e das áreas de prospeção e, no resto, um ponto (o centro do desenho).

**Os nomes de pessoas não se guardam**: o serviço traz o diretor técnico de cada mina, que não se lê, e alguns titulares em nome individual,
que ficam sem nome. A regra é ao contrário da habitual: só passa o nome que tenha marca de empresa ou de entidade (`entidade`).

Nas centrais, o serviço não traz a potência das grandes barragens nem as centrais a gás: por isso não se somam potências.

Saída: data/temas/minas.json e data/temas/centrais.json, uma vez por semana.
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode

from .rede import Cliente

TEMAS = Path(__file__).resolve().parents[2] / "data" / "temas"
MINAS, CENTRAIS = TEMAS / "minas.json", TEMAS / "centrais.json"
SERVICO = "https://servergeo.dgeg.gov.pt/arcgis/rest/services/Visualizadores/"
URL = "https://dados.gov.pt/pt/organizations/direcao-geral-de-energia-e-geologia-dgeg/"
_ENTIDADE = re.compile(
    r"\b(l\.?da|ld|limitada|unipessoal|s\.?a|e\.?i?\.?m|ltd|inc|s\.?l\.?u?|gmbh|plc|ace|crl|sgps|er|epe|cooperativa|sociedade|empresa|companhia|munic[ií]pio|c[aâ]mara|junta|freguesia|baldios|associa[cç][aã]o|funda[cç][aã]o|"
    r"dire[cç]+[aã]o-geral|dgadr|f[aá]brica|parque|central|energias?|solarcity|coeptum|eneope\d*|gamesa|probiomass|redcorp|granitos|m[aá]rmores|minas|termas|turismo|instituto)\b", re.I)
_HERANCA = re.compile(r"heran[cç]a|herdeiros|cabe[cç]a de casal", re.I)
GRALHAS = {"Condeixa-A-Nova": "Condeixa-a-Nova", "Vila Nova de Famalixão": "Vila Nova de Famalicão", "Vila Nova Famalicão": "Vila Nova de Famalicão", "Serã": "Sertã"}
PEQUENAS = {"do", "da", "de", "dos", "das", "e", "a", "o", "em", "no", "na", "à", "ao"}
MINERAIS = {
    "caulino": "Caulino", "argilas especiais": "Argilas especiais", "areias siliciosas": "Areias siliciosas", "salgema": "Sal-gema", "terras raras": "Terras raras",
}


def entidade(nome: str | None) -> str | None:
    n = re.sub(r"\s+", " ", nome or "").strip(" ,–-")
    return n if n and _ENTIDADE.search(n) and not _HERANCA.search(n) else None


def nome_lugar(nome: str | None, titular: str | None) -> str | None:
    """O nome da pedreira, menos quando repete o nome de um titular em nome individual."""
    n = re.sub(r"\s+", " ", nome or "").strip()
    if n and titular and not entidade(titular):
        palavras = {p for p in re.findall(r"\w{4,}", titular.lower())}
        if len(palavras & set(re.findall(r"\w{4,}", n.lower()))) >= 2 or n.lower() == titular.strip().lower():
            return None
    return n or None


def titulo(nome: str) -> str:
    """'BOUÇA DO CARVALHAL II' → 'Bouça do Carvalhal II'."""
    p = re.sub(r"\s+", " ", nome).strip().title().split(" ")
    p = [x.lower() if i and x.lower() in PEQUENAS else x.upper() if re.fullmatch(r"(?=[ivx])(x{0,2})(ix|iv|v?i{0,3})", x, re.I) and i else x for i, x in enumerate(p)]
    return re.sub(r"(?<=['’])S\b", "s", " ".join(p))


def minerais(s: str | None) -> list[str]:
    """'Feldspato, Lítio, Quartzo, minerais associados' → as substâncias, sem os «associados» nem os «outros»."""
    out: list[str] = []
    for p in re.split(r",|\be\b(?=\s+(?:metais|minerais|outras))", re.sub(r"\((?:c)aulino.*?\)", ", caulino", s or "", flags=re.I)):
        n = re.sub(r"\s+", " ", re.sub(r"\(.*?\)", "", p)).strip(" .")
        if not n or re.search(r"associad|^outros|outras argilas", n, re.I):
            continue
        n = MINERAIS.get(n.lower(), n[:1].upper() + n[1:].lower())
        if n not in out:
            out.append(n)
    return out


def concelhos(l: str | None) -> str | None:
    """'Penela; Condeixa-A-Nova' → 'Penela, Condeixa-a-Nova', com as gralhas do cadastro corrigidas."""
    p = [re.sub(r"\s+", " ", x).strip() for x in re.split(r"[;,]|\s+e\s+", l or "")]
    return ", ".join(GRALHAS.get(x, x) for x in p if x) or None


def ano(ms: object) -> int | None:
    if not isinstance(ms, (int, float)):
        return None
    a = datetime.fromtimestamp(ms / 1000, tz=timezone.utc).year
    return a if 1890 < a <= datetime.now(timezone.utc).year else None


def aneis(g: dict | None) -> list[list[list[float]]]:
    if not g:
        return []
    p = g["coordinates"] if g["type"] == "Polygon" else [x for m in g["coordinates"] for x in m]
    return [[[round(x, 4), round(y, 4)] for x, y, *_ in anel] for anel in p]


def centro(g: dict | None) -> list[float] | None:
    """O centro do retângulo do desenho (as áreas são pequenas)."""
    if not g:
        return None
    if g["type"] == "Point":
        return [round(g["coordinates"][0], 4), round(g["coordinates"][1], 4)]
    p = [c for a in aneis(g) for c in a]
    xs, ys = [c[0] for c in p], [c[1] for c in p]
    return [round((min(xs) + max(xs)) / 2, 4), round((min(ys) + max(ys)) / 2, 4)]


def camada(http: Cliente, nome: str) -> list[dict]:
    out: list[dict] = []
    while True:
        q = urlencode({"where": "1=1", "outFields": "*", "returnGeometry": "true", "outSR": 4326, "geometryPrecision": 5, "maxAllowableOffset": 0.0005, "resultOffset": len(out), "resultRecordCount": 1000, "orderByFields": "objectid", "f": "geojson"})
        f = json.loads(http.obter(f"{SERVICO}{nome}/MapServer/0/query?{q}", tamanho_maximo=30_000_000).texto).get("features") or []
        out += f
        if len(f) < 1000:
            return out


def titulos(camadas: dict[str, list[dict]]) -> list[dict]:
    """Concessões, pedidos de concessão, exploração experimental e prospeção, um por número de cadastro."""
    por: dict[tuple[str, str], dict] = {}
    for c, tipo in (("CMDP", "concessao"), ("PEE", "experimental"), ("PPDP", "prospecao")):
        for f in camadas[c]:
            p = f["properties"]
            sit = p.get("situacao_atual") or p.get("situacao") or ""
            x = por.setdefault((tipo, p["n_cadastro"]), {
                "n": titulo(p["nome_area"]), "t": tipo, "pedido": sit != "Concedido", "s": minerais(p.get("substancia")), "q": entidade(p.get("concessionario") or p.get("titular")), "a": p.get("ano_contrato") or None, "g": []})
            x["g"] += aneis(f["geometry"])
    return sorted(por.values(), key=lambda x: (x["t"], x["n"]))


def montar_minas(camadas: dict[str, list[dict]]) -> dict:
    pedreiras: dict[str, list] = {}
    rochas: list[str] = []
    for f in camadas["EMM"]:
        p = f["properties"]
        if p["n_cadastro"] in pedreiras:
            continue
        r = (p.get("rocha") or "Não indicada").split(",")[0].strip()
        if r not in rochas:
            rochas.append(r)
        pedreiras[p["n_cadastro"]] = [*centro(f["geometry"]), rochas.index(r), {"Ornamental": 0, "Industrial": 1, "Mista": 2}.get(p.get("tipo_producao"), 1), p.get("situacao"), titulo(nome_lugar(p.get("nome"), p.get("titular")) or ""), entidade(p.get("titular")), p.get("concelho")]
    antigas = [[*centro(f["geometry"]), (p := f["properties"])["nome"].strip(), p["estado_recup"], p["tipo_minerio"], p["substancia"], p["area_ha"], p["concelho"]] for f in camadas["RADM"]]
    aguas: dict[str, list] = {}
    for f in camadas["EAMN"]:
        p = f["properties"]
        aguas.setdefault(p["n_cadastro"], [*centro(f["geometry"]), titulo(p["denominacao"]), p["temperatura"], p["quimismo"], p["setor_atividade"], p["situacao_atual"]])
    return {
        "titulos": titulos(camadas), "rochas": rochas, "pedreiras": list(pedreiras.values()), "antigas": antigas, "aguas": list(aguas.values()),
        "uranio": [[*centro(f["geometry"]), titulo(f["properties"]["nome"]), f["properties"]["concelho"]] for f in camadas["SEU"]],
    }


def montar_centrais(camadas: dict[str, list[dict]]) -> dict:
    """Um ponto por aerogerador; nas outras, um por bloco, com a central a que pertence."""
    centrais: dict[tuple, dict] = {}
    pontos: list[list] = []
    for c, tipo in (("CE", "eolica"), ("CS", "solar"), ("CH", "hidrica"), ("CC", "cogeracao"), ("CT", "termica")):
        for f in camadas[c]:
            p = f["properties"]
            if not f["geometry"] or (c == "CS" and p.get("subtipo_instalacao") in ("Aerogerador", "SubEstacao")):
                continue
            k = (tipo, p.get("processo"), p["nome"])
            x = centrais.setdefault(k, {"n": titulo(nome_lugar(p["nome"], p.get("proprietario")) or "Central de produtor individual"), "t": tipo, "q": entidade(p.get("proprietario")), "l": concelhos(p.get("concelho")), "sub": p.get("subtipo_instalacao"), "lic": None, "exp": None, "mw": None, "ha": 0.0, "i": len(centrais)})
            lic, exp = ano(p.get("data_lic_producao")), ano(p.get("data_exploracao"))
            x["lic"] = min(filter(None, (x["lic"], lic)), default=None)
            x["exp"] = min(filter(None, (x["exp"], exp)), default=None)
            x["funciona"] = x.get("funciona") or bool(p.get("lic_exploracao"))
            x["mw"] = max(x["mw"] or 0, (p.get("potencia_instaladakva") or 0) / 1000) or None
            if c == "CS":
                x["ha"] += p.get("area_bloco") or 0
            pontos.append([*centro(f["geometry"]), x["i"], exp or lic, *([p.get("raio_pa"), p.get("potencia_geradorkw")] if c == "CE" else [])])
    l = sorted(centrais.values(), key=lambda x: x["i"])
    aero = defaultdict(int)
    for p in pontos:
        aero[p[2]] += 1
    for x in l:
        # Um parque de dez aerogeradores com 23 kVA tem a potência escrita noutra unidade: não se adivinha, fica sem ela
        if x["t"] == "eolica" and x["mw"] and x["mw"] < 0.03 * aero[x["i"]]:
            x["mw"] = None
        del x["i"]
        x["mw"] = round(x["mw"], 3) if x["mw"] else None
        x["ha"] = round(x["ha"], 1) or None
    return {"centrais": l, "pontos": pontos}


def conferir(m: dict, c: dict) -> None:
    n = defaultdict(int)
    for x in m["titulos"]:
        n[x["t"]] += 1
    if n["concessao"] < 100 or len(m["pedreiras"]) < 900 or len(m["antigas"]) < 150 or len(m["aguas"]) < 60 or len(m["uranio"]) < 200:
        raise ValueError(f"minas: {dict(n)}, {len(m['pedreiras'])} pedreiras, {len(m['antigas'])} antigas, {len(m['aguas'])} águas")
    e = sum(c["centrais"][p[2]]["t"] == "eolica" for p in c["pontos"])
    if e < 2300 or len(c["centrais"]) < 600:
        raise ValueError(f"centrais: {len(c['centrais'])}, {e} aerogeradores")
    for x in [*m["pedreiras"], *m["antigas"], *m["aguas"], *m["uranio"], *c["pontos"]]:
        if not (-32 < x[0] < -6 and 32 < x[1] < 43):
            raise ValueError(f"fora de Portugal: {x}")
    if "diretor" in json.dumps([m, c]):
        raise ValueError("os dados não podem trazer o diretor técnico")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    if MINAS.exists() and CENTRAIS.exists() and not forcar:
        antes = json.loads(MINAS.read_text(encoding="utf-8"))
        if agora - datetime.strptime(antes["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=7):
            return False
    http = http or Cliente(tempo_limite=120)
    guardar({c: camada(http, c) for c in ("CMDP", "PEE", "PPDP", "EMM", "RADM", "EAMN", "SEU", "CE", "CS", "CH", "CC", "CT")}, agora)
    return True


def guardar(camadas: dict[str, list[dict]], agora: datetime) -> None:
    m, c = montar_minas(camadas), montar_centrais(camadas)
    conferir(m, c)
    base = {"fonte": "Direção-Geral de Energia e Geologia (DGEG)", "url": URL, "atualizado": agora.strftime("%Y-%m-%dT%H:%MZ")}
    for f, d in ((MINAS, m), (CENTRAIS, c)):
        f.write_text(json.dumps({**base, **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
