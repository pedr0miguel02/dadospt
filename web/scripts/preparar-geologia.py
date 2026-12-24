"""A geologia de Portugal continental (página /geologia): a idade e o tipo de rocha de cada pedaço de chão, as falhas, o que há em cada concelho e os
geossítios. Corre-se à mão: o mapa geológico só muda quando sai uma edição nova. As erupções dos Açores têm recolha própria (pipeline).

    python3 web/scripts/preparar-geologia.py --pasta /tmp/geologia --terreno /tmp/fontes      (precisa de shapely 2.1, numpy, rasterio, pyproj e rdflib)

Fontes:
- Mapa Geológico de Espanha e Portugal, 1:1 000 000 (IGME-CSIC e Laboratório Nacional de Energia e Geologia, 2015): unidades e falhas
- Tabela Cronostratigráfica Internacional (Comissão Internacional de Estratigrafia): nomes em português e idades
- Geossítios (Instituto da Conservação da Natureza e das Florestas)
- Concelhos: CAOP 2025 (Direção-Geral do Território), ver terreno.py

Sai: data/geologia/{mapa,geologia}.json.
"""
from __future__ import annotations

import argparse
import json
import re
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import LineString, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree

from terreno import DADOS, Terreno, baixar, caminho, gravar

MAPA = "https://mapas.igme.es/gis/rest/services/Cartografia_Geologica/IGME_EP_Geologico_1M_2018/MapServer"
TABELA = "https://raw.githubusercontent.com/i-c-stratigraphy/chart/main/chart.ttl"
GEOSSITIOS = "https://si.icnf.pt/wfs/geossitios?service=WFS&version=2.0.0&request=GetFeature&typeNames=BDG:geossitios_pt&outputFormat=application/json&srsName=EPSG:4326"
# Os passos do tempo, do mais antigo para o mais recente
SISTEMAS = ["Neoproterozoico", "Cámbrico", "Ordovícico", "Silúrico", "Devónico", "Carbonífero", "Pérmico", "Triásico", "Jurásico", "Cretácico", "Paleógeno", "Neógeno", "Cuaternario"]
# As divisões do mapa que a tabela internacional não tem com o mesmo nome: a divisão da tabela que acaba na mesma altura
IGUAIS = {"Plioceno Inferior": "Zancliense", "Plioceno Superior": "Piacenziense", "Mioceno Superior": "Messiniense", "Mioceno Medio": "Serravalliense", "Mioceno Inferior": "Burdigaliense", "Cretácico Superior": "Maastrichtiense", "Cretácico superior": "Maastrichtiense", "Cretácico Inferior": "Albiense",
          "Jurásico Superior": "Titoniense", "Jurásico Medio": "Calloviense", "Jurásico Inferior": "Toarciense", "Triásico Superior": "Rhaetiense", "Pensilvaniense Superior": "Gzheliense", "Pensilvaniense Inferior": "Bashkiriense", "Pensilvaniense": "Gzheliense", "Estefaniense": "Gzheliense", "Misisipiense": "Serpukhoviense",
          "Devónico Superior": "Fameniense", "Devónico Medio": "Givetiense", "Devónico Inferior": "Emsiense", "Ordovícico Superior": "Hirnantiense", "Ordovícico Medio": "Darriwiliense", "Ordovícico Inferior": "Floiense", "Cámbrico Superior": "Furongiense", "Cámbrico Medio": "Miaolingiense", "Cámbrico Inferior": "Serie 2", "Pleistoceno": "Pleistocene", "Oligoceno": "Oligoceno"}
CLASSES = ["areia", "calcario", "arenito", "xisto", "granito", "gnaisse", "gabro", "vulcanica", "marmore", "sienito"]
NOMES = {"areia": "Areias, argilas e cascalhos", "calcario": "Calcários e margas", "arenito": "Arenitos e argilitos", "xisto": "Xistos, quartzitos e grauvaques", "granito": "Granitos", "gnaisse": "Gnaisses", "gabro": "Gabros e rochas ultrabásicas", "vulcanica": "Rochas vulcânicas", "marmore": "Mármores", "sienito": "Sienitos nefelínicos"}
# Do espanhol do mapa para português: primeiro as frases, depois as palavras
FRASES = [("Granitos y leucogranitos de dos micas", "Granitos e leucogranitos de duas micas"), ("Granitos de dos micas", "Granitos de duas micas"), ("Granitos biotíticos con cordierita", "Granitos biotíticos com cordierite"), ("Granitoides biotíticos y rocas básicas relacionadas", "Granitoides biotíticos e rochas básicas associadas"),
          ("Granitoides inhomogéneos y Complejos migmatíticos", "Granitoides heterogéneos e complexos migmatíticos"), ("Granitoides calcoalcalinos y peralumínico y/o ortogneises glandulares", "Granitoides calco-alcalinos e peraluminosos e ortognaisses ocelados"), ("Granófiros, pórfidos y riolitas", "Granófiros, pórfiros e riólitos"),
          ("Complejo esquisto-grauváquico", "Complexo xisto-grauváquico"), ("Gr Flysch del Bajo Alentejo", "Grupo do Flysch do Baixo Alentejo"), ("SERIE negra", "Série Negra"), ("Complejo vulcanosedimentario de la Faja Pirítica", "Complexo vulcano-sedimentar da Faixa Piritosa"), ('"Complejo de Moura" y "Esquistos de Cubito"', "Complexo de Moura"),
          ("Complejo volcánico de Lisboa", "Complexo Vulcânico de Lisboa"), ("a veces travertínicas", "por vezes travertínicos"), ("calizas travertínicas y tobas", "calcários travertínicos e tufos"), ("con intercalación de rocas ígneas piroclásticas", "com intercalações de rochas piroclásticas"), ("Rocas básicas y ultrabásicas", "Rochas básicas e ultrabásicas"),
          ("Conglomerados generalmente cuarcíticos. Rañas", "Conglomerados quartzíticos (ranhas)"), ("Sienitas", "Sienitos nefelínicos"), ("magmatismo básico", "magmatismo básico"), ("vulcanismo básico", "vulcanismo básico"), ("con intercalaciones carbonatadas", "com intercalações carbonatadas"), ("con intercalaciones sedimentarias", "com intercalações sedimentares"),
          ("Cuarcitas \"Cuarcita Armoricana\"", "Quartzitos armoricanos"), ("Granitoides alcalinos", "Granitoides alcalinos"), ("con algunas intercalaciones de calizas", "com algumas intercalações de calcários"), ("con intercalaciones de cuarcita y mármoles", "com intercalações de quartzitos e mármores"), ("intercalaciones de eclogitas", "intercalações de eclogitos"), ("areniscas con cantos", "arenitos com seixos")]
PALAVRAS = {"esquistos": "xistos", "grafitosos": "grafitosos", "negros": "negros", "pizarras": "xistos argilosos", "negras": "negros", "grauvacas": "grauvaques", "cuarcitas": "quartzitos", "conglomerados": "conglomerados", "areniscas": "arenitos", "lutitas": "argilitos", "calizas": "calcários", "margas": "margas", "gravas": "cascalhos", "arenas": "areias",
            "limos": "siltes", "arcillas": "argilas", "yesos": "gessos", "brechas": "brechas", "biocalcarenitas": "biocalcarenitos", "calcarenitas": "calcarenitos", "dolomías": "dolomitos", "liditas": "liditos", "vulcanitas": "vulcanitos", "filitas": "filitos", "cuarzovacas": "quartzovaques", "mármoles": "mármores", "anfibolitas": "anfibolitos",
            "básicas": "básicos", "ácidas": "ácidos", "basaltos": "basaltos", "riolitas": "riólitos", "evaporitas": "evaporitos", "gneises": "gnaisses", "ortogneises": "ortognaisses", "paragneises": "paragnaisses", "blastomiloníticos": "blastomiloníticos", "migmatitas": "migmatitos", "eclogitas": "eclogitos", "granulitas": "granulitos", "gabros": "gabros",
            "metagabros": "metagabros", "metagrabos": "metagabros", "metasedimentos": "metassedimentos", "ultrabásicas": "ultrabásicos", "rocas": "rochas", "piroclastos": "piroclastos", "microgabros": "microgabros", "peridotitas": "peridotitos", "dioritas": "dioritos", "diques": "filões", "doleríticos": "doleríticos", "metagrauvacas": "metagrauvaques",
            "micaesquistos": "micaxistos", "granitos": "granitos", "biotiticos": "biotíticos", "con": "com", "y": "e", "de": "de", "capas": "camadas", "carbón": "carvão", "granates": "granadas", "o": "ou", "intercalaciones": "intercalações", "miloníticas": "miloníticos", "vulcanosedimentarias": "vulcano-sedimentares", "metadioritas": "metadioritos", "anfibólicos": "anfibólicos",
            "metagrauvacas": "metagrauvaques", "gabrodioritas": "gabrodioritos", "anfibolitizadas": "anfibolitizados", "peralcalinas": "peralcalinos", "calcáreas": "calcários", "cuarcíticos": "quartzíticos", "carbonatados": "carbonatados", "otros": "outros", "cuerpos": "corpos", "intermedios": "intermédios"}


def camada(n: int, f: Path) -> list:
    """Os elementos de uma camada do mapa na zona de Portugal, em PT-TM06."""
    if not f.exists():
        pedir = lambda q: json.load(urllib.request.urlopen(f"{MAPA}/{n}/query", data=urllib.parse.urlencode(q).encode(), timeout=240))  # noqa: E731
        ids = sorted(pedir({"geometry": "-9.65,36.85,-6.1,42.25", "geometryType": "esriGeometryEnvelope", "inSR": 4326, "spatialRel": "esriSpatialRelIntersects", "returnIdsOnly": "true", "f": "json", "where": "1=1"})["objectIds"])
        o = []
        for i in range(0, len(ids), 100):
            o += pedir({"objectIds": ",".join(map(str, ids[i:i + 100])), "outFields": "*", "outSR": 3763, "f": "geojson", "maxAllowableOffset": 60, "geometryPrecision": 0})["features"]
            time.sleep(0.3)
        f.write_text(json.dumps(o))
    return json.loads(f.read_text())


def tabela(f: Path) -> dict[str, tuple[str, float, float]]:
    """Por divisão (nome em espanhol, como no mapa): o nome em português de Portugal, quando começou e quando acabou, em milhões de anos."""
    from rdflib import Graph

    g = Graph()
    g.parse(baixar(TABELA, f), format="turtle")
    q = """PREFIX time: <http://www.w3.org/2006/time#> PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
    SELECT ?es ?pt ?b ?e WHERE { ?s skos:prefLabel ?es, ?pt . FILTER(lang(?es)="es") FILTER(lang(?pt)="pt-pt") ?s time:hasBeginning ?i ; time:hasEnd ?f . ?i ?pb ?b . ?f ?pe ?e .
    FILTER(isLiteral(?b) && isLiteral(?e) && CONTAINS(STR(?pb),"inMYA") && CONTAINS(STR(?pe),"inMYA")) }"""
    return {str(r.es): (str(r.pt), float(r.b), float(r.e)) for r in g.query(q)}


def traduzir(s: str) -> str:
    s = re.split(r"\. (?:Fms?|Gr|Grs|SERIE|Cuencas|Unidades de|Gabro de|Gneis de|Esquistos de|Ortogneises de|Gneises bandeados|Filitas de|'|Anfibolitas de)\b", s)[0] if "SERIE negra" not in s and "Gr Flysch" not in s else s
    for a, b in FRASES:
        s = s.replace(a, b)
    s = re.sub(r"[A-Za-zÀ-ÿ]+", lambda m: (lambda p: p and (p[0].upper() + p[1:] if m[0][0].isupper() else p))(PALAVRAS.get(m[0].lower())) or m[0], s)
    for a, b in (("ochas básicos e ultrabásicos", "ochas básicas e ultrabásicas"), ("ochas básicos", "ochas básicas"), ("ochas ultrabásicos", "ochas ultrabásicas"), ("ultrabasicas", "ultrabásicas"), ('"', "")):
        s = s.replace(a, b)
    return re.sub(r"\s+", " ", s).strip(" .")


def classe(p: dict) -> str:
    d, era = p["DL"], p["ERA"]
    if d.startswith("Sienitas"):
        return "sienito"
    if d.startswith("Mármoles") or "Fm Pedroches" in d:
        return "marmore"
    if re.match(r"Granit|Granóf", d) or "Granitoides" in d:
        return "gnaisse" if "ortogneises" in d else "granito"
    if re.match(r"Gneis|Ortogneis|Paragneis", d) or "Gneises" in d[:12]:
        return "gnaisse"
    if re.match(r"Rocas (básicas|ultrab)|Gabros|Peridot|Metagab|Metagrabos|Dioritas|Diques y otros|Esquistos anfibólicos", d):
        return "gabro"
    if re.match(r"Basaltos|Diques dolerít|Vulcanitas", d):
        return "vulcanica"
    if era.startswith("Cenozoico"):
        return "areia"
    if era.startswith("Mesozoico"):
        return "calcario" if re.match(r"Calizas|Margas|Dolomías", d) else "arenito"
    return "xisto"


def main(pasta: Path, terreno: Path) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    tab = tabela(pasta / "ics.ttl")
    t = Terreno(terreno, altitudes=False)
    conc = [c for c in t.concelhos() if int(c[0][:2]) <= 18]
    pais = unary_union([c[2] for c in conc]).buffer(0)

    def fim(p: dict) -> tuple[float, str]:
        """Quando acabou de se formar, em milhões de anos, e a divisão mais fina que o mapa dá."""
        for campo in ("PISO", "SERIE", "SISTEMA", "ERA"):
            nome = re.split(r"\s*-\s*", p[campo].strip())[-1].strip()
            nome = IGUAIS.get(nome, nome)
            if nome in tab:
                return tab[nome][2], nome
        raise KeyError(p)

    # 1. As unidades, juntas quando têm a mesma rocha e a mesma idade
    grupos: dict[tuple, list] = defaultdict(list)
    for x in camada(8, pasta / "unidades.json"):
        g = shape(x["geometry"]).buffer(0)
        if not g.intersects(pais):
            continue
        g, p = g.intersection(pais), {k: str(v or " ") for k, v in x["properties"].items()}
        if g.area < 2e4:
            continue
        ma, _ = fim(p)
        ini = re.split(r"\s*-\s*", p["SISTEMA"].strip() or p["ERA"].strip())[0]
        sis = next(i for i, s in enumerate(SISTEMAS) if tab[s][1] > ma >= tab[s][2])
        grupos[(classe(p), sis, SISTEMAS.index(ini) if ini in SISTEMAS else sis, ma, traduzir(p["DL"]))] += [q for q in (g.geoms if hasattr(g, "geoms") else [g]) if q.geom_type == "Polygon"]
    chaves = sorted(grupos, key=lambda k: (-k[3], k[0], k[4]))
    todos, dono = [], []
    for i, k in enumerate(chaves):
        todos += grupos[k]; dono += [i] * len(grupos[k])
    print(len(chaves), "unidades,", len(todos), "polígonos,", round(sum(p.area for p in todos) / 1e6), "km2 de", round(pais.area / 1e6))
    # Simplificar mantendo as fronteiras comuns, para não abrir fendas entre vizinhos
    finos = shapely.coverage_simplify(np.array(todos, dtype=object), 420)
    por: dict[int, list] = defaultdict(list)
    for g, i in zip(finos, dono):
        if not g.is_empty:
            por[i].append(g)
    unidades = []
    for i, k in enumerate(chaves):
        a = sum(p.area for p in grupos[k]) / 1e6
        # As manchas muito pequenas ficam com o nome geral da rocha
        k = k if a >= 30 else (*k[:4], NOMES[k[0]])
        unidades.append({"r": CLASSES.index(k[0]), "s": k[1], "s0": min(k[2], k[1]), "ma": k[3], "n": k[4], "km2": round(a, 1), "d": caminho(shapely.MultiPolygon([q for g in por[i] for q in (g.geoms if hasattr(g, "geoms") else [g]) if q.geom_type == "Polygon"]), 0, 1, 1.2e5)})
        print(round(a), k)

    # 2. As falhas: as que têm mais de seis quilómetros
    falhas = {"f": "", "c": ""}
    for x in camada(5, pasta / "falhas.json"):
        g = shape(x["geometry"]).intersection(pais)
        for l in g.geoms if hasattr(g, "geoms") else [g]:
            if l.geom_type == "LineString" and l.length > 6000:
                c = np.round(np.array(l.simplify(400).coords) / 1000, 1)
                falhas["c" if x["properties"]["DL"] == "Cabalgamiento" else "f"] += "".join(f"{'L' if i else 'M'}{a:g} {-b:g}" for i, (a, b) in enumerate(c))

    # 3. O que há debaixo de cada concelho: percentagem de cada unidade
    arv, lista = STRtree(todos), []
    for cod, _, g in conc:
        s: dict[int, float] = defaultdict(float)
        for j in arv.query(g, predicate="intersects"):
            s[dono[j]] += todos[j].intersection(g).area
        tot = sum(s.values())
        lista.append([cod, [[i, round(v / tot * 100, 1)] for i, v in sorted(s.items(), key=lambda t: t[0]) if v / tot >= 0.008]])

    # 4. Os geossítios
    sitios, para = [], Transformer.from_crs("EPSG:4326", "EPSG:3763", always_xy=True).transform
    arvc = STRtree([c[2] for c in conc])
    for x in json.loads(baixar(GEOSSITIOS, pasta / "geossitios.json").read_text(encoding="utf-8"))["features"]:
        lon, lat = x["geometry"]["coordinates"][0][:2]
        nome = re.sub(r"\s+", " ", x["properties"]["geossitios"]).strip()
        if lon < -12:
            sitios.append([nome, round(lon, 3), round(lat, 3), None])
            continue
        X, Y = para(lon, lat)
        q = arvc.query_nearest(shapely.Point(X, Y), max_distance=3000)
        sitios.append([nome, round(X / 1000, 1), round(-Y / 1000, 1), conc[q[0]][0] if len(q) else None])
    print(len(sitios), "geossítios", sum(1 for s in sitios if s[1] < -9 and s[3] is None and s[2] > 30), "nas ilhas")

    gravar(DADOS / "geologia" / "mapa.json", {"unidades": [u["d"] for u in unidades], "falhas": falhas, "contorno": caminho(pais, 420, 1, 4e5)})
    gravar(DADOS / "geologia" / "geologia.json", {"sistemas": [[tab[s][0], tab[s][1], tab[s][2]] for s in SISTEMAS], "classes": CLASSES, "unidades": [{k: v for k, v in u.items() if k != "d"} for u in unidades], "concelhos": lista, "sitios": sitios, "area": round(pais.area / 1e6)})


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--pasta", type=Path, required=True)
    p.add_argument("--terreno", type=Path, required=True)
    a = p.parse_args()
    main(a.pasta, a.terreno)
