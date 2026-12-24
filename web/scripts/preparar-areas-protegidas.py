"""As áreas protegidas de Portugal (página /areas-protegidas). Corre sozinho no GitHub (.github/workflows/mapas.yml) quando o ICNF acrescenta
ou muda uma área e quando saem as áreas ardidas do ano anterior; quem dá por isso é pipeline/pipeline/areas_protegidas.py.

    python3 web/scripts/preparar-areas-protegidas.py --pasta /tmp/terreno      (precisa de rasterio, shapely, pyproj e numpy)

Fontes:
- Rede Nacional de Áreas Protegidas, limites (ICNF, CC BY 4.0): https://si.icnf.pt/wfs/rnap
- Áreas ardidas desde 1975 (ICNF): https://si.icnf.pt/wfs/areas_ardidas
- Espécies da Diretiva Habitats, distribuição em quadrículas de 10 km e estado de conservação, 2013-2018 (ICNF): https://si.icnf.pt/wfs/especies_diretiva_habitats
- Áreas classificadas da Região Autónoma da Madeira (Instituto das Florestas e Conservação da Natureza): dados.gov.pt
- Açores: os nove Parques Naturais de Ilha, pelos diplomas que os criaram; os limites não estão num serviço aberto que se possa ler daqui
- Altitudes e concelhos: ver terreno.py

Sai: data/temas/areas-protegidas.json, data/temas/areas-protegidas-registo.json e data/relevo/blocos-areas.json.
"""
from __future__ import annotations

import argparse
import json
import re
import sqlite3
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import shapely
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import unary_union

import numpy as np

from terreno import CONTINENTE, DADOS, MADEIRA, Cotas, Terreno, baixar, caminho, cume, gravar, slug

ICNF = "https://si.icnf.pt/wfs/{}?service=WFS&version=2.0.0&request=GetFeature&typeNames=BDG:{}&outputFormat=application/json&srsName=EPSG:{}"
ZIP_MADEIRA = "https://irig-storage.madeira.gov.pt/irig-catalogo/TEM_Areas_Classificadas.zip"
CAPACIDADES = "https://si.icnf.pt/wfs/areas_ardidas?service=WFS&request=GetCapabilities"


def camadas_de_fogos() -> list[str]:
    """Os três períodos antigos e uma camada por ano, até ao último que o ICNF já publicou."""
    with urllib.request.urlopen(CAPACIDADES, timeout=120) as r:
        anos = [int(a) for a in re.findall(r"ardida_(20\d\d)\b", r.read().decode("utf-8", "replace"))]
    return ["1975_1989", "1990_1999", "2000_2008", *map(str, range(2009, max(anos) + 1))]


FOGOS: list[str] = []
NOMES = {
    "Serra Malcata": "Serra da Malcata", "Arriba Fossil da Costa da Caparica": "Arriba Fóssil da Costa da Caparica",
    "Litoral de Vila do Conde e Reserva Ornitologica do Mindelo": "Litoral de Vila do Conde e Reserva Ornitológica do Mindelo", "Serras do Socorro e  Archeira": "Serras do Socorro e Archeira",
    "Pegadas de Dinossaurios de Ourém/Torres Novas": "Pegadas de Dinossáurios de Ourém e Torres Novas", "Gruta de Vale\nTelheiro": "Gruta de Vale Telheiro", "Parque das Serras do Porto": "Serras do Porto",
    "Fonte Benemola": "Fonte da Benémola", "Recife do Algarve - Pedra do Valado": "Recife do Algarve, Pedra do Valado", "Fraga Viva - Reduto do Batráquio": "Fraga Viva, Reduto do Batráquio",
}
# O ano da proteção, quando o diploma que o serviço indica primeiro é outro (o do parque à volta, ou só o número do aviso)
ANOS = {"Litoral de Vila do Conde e Reserva Ornitológica do Mindelo": 2009, "Pedra da Mua": 1997, "Lagosteiros": 1997, "Pegadas de Dinossáurios de Ourém e Torres Novas": 1996}
CUMES = {"Peneda-Gerês": [1545, "Nevosa", 7944, 238364, 2], "Montesinho": [1486, "Montesinho", 109722, 258881, 2]}  # Turismo de Portugal
ESPECIES = [
    ("lobo", "Lobo-ibérico", "Canis lupus"), ("lince", "Lince-ibérico", "Lynx pardinus"), ("lontra", "Lontra", "Lutra lutra"), ("gato", "Gato-bravo", "Felis silvestris"),
    ("cabra", "Cabra-montês", "Capra pyrenaica"), ("toupeira", "Toupeira-de-água", "Galemys pyrenaicus"), ("cagado", "Cágado-de-carapaça-estriada", "Emys orbicularis"),
    ("lagarto", "Lagarto-de-água", "Lacerta schreiberi"), ("salamandra", "Salamandra-lusitânica", "Chioglossa lusitanica"), ("salmao", "Salmão-do-atlântico", "Salmo salar"),
    ("saramugo", "Saramugo", "Anaecypris hispanica"), ("vaca-loura", "Vaca-loura", "Lucanus cervus"),
]
ACORES = [
    ("sao-miguel", "São Miguel", 2008, "DLR n.º 19/2008/A, de 8 de julho"), ("pico", "Pico", 2008, "DLR n.º 20/2008/A, de 9 de julho"), ("corvo", "Corvo", 2008, "DLR n.º 44/2008/A, de 5 de novembro"),
    ("graciosa", "Graciosa", 2008, "DLR n.º 45/2008/A, de 5 de novembro"), ("faial", "Faial", 2008, "DLR n.º 46/2008/A, de 7 de novembro"), ("santa-maria", "Santa Maria", 2008, "DLR n.º 47/2008/A, de 7 de novembro"),
    ("flores", "Flores", 2011, "DLR n.º 8/2011/A, de 23 de março"), ("sao-jorge", "São Jorge", 2011, "DLR n.º 10/2011/A, de 28 de março"), ("terceira", "Terceira", 2011, "DLR n.º 11/2011/A, de 20 de abril"),
]


def ano(p: dict) -> int | None:
    s = f"{p['publica1'] or ''} {p['publica2'] or ''}"
    r = [int(a) if len(a) == 4 else (1900 if int(a) > 30 else 2000) + int(a) for a in re.findall(r"/(\d{4}|\d{2})\b", s)]
    return min([x for x in r if 1970 <= x <= 2030], default=None)


def limpo(g):
    return g if g.is_valid else shapely.make_valid(g).buffer(0)


def gpkg(f: Path, tabela: str):
    for r in sqlite3.connect(f).execute(f'select geom, designacao, legislacao, classifica, areasig_ha, ano from "{tabela}"'):
        if r[0] and r[4]:
            yield (shapely.from_wkb(r[0][8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(r[0][3] >> 1) & 7]:]).buffer(0), re.sub(r"S\W*tio", "Sítio", r[1].replace("\xad", "")), *r[2:])


def forma(g, area_minima=0.0) -> dict:
    x0, y0, x1, y1 = g.bounds
    ext = max(x1 - x0, y1 - y0)
    return {"d": caminho(g, max(40, ext / 260), 2, (ext / 90) ** 2), "caixa": [round(x0 / 1000, 2), round(-y1 / 1000, 2), round(x1 / 1000, 2), round(-y0 / 1000, 2)]}


def main(pasta: Path) -> None:
    FOGOS[:] = camadas_de_fogos()
    t = Terreno(pasta)
    conc, cotas = t.concelhos(), Cotas(t.cotas())
    terra = unary_union([g.buffer(5) for _, _, g in conc])
    f = baixar(ICNF.format("rnap", "rnap", 3763), pasta / "rnap.json")
    areas = []
    for x in json.loads(f.read_text(encoding="utf-8"))["features"]:
        p, g = x["properties"], limpo(shape(x["geometry"]))
        nome = NOMES.get(p["nome_ap"].strip(), p["nome_ap"].strip())
        dip = " e ".join(re.sub(r"\s*\*+$", "", d).strip() for d in (p["publica1"], p["publica2"]) if d)
        areas.append({"sigla": p["sigla"], "nome": nome, "tipo": p["classifica"].replace("Area", "Área"), "gere": p["jurisdicao"], "ano": ANOS.get(nome) or ano(p), "dip": dip, "ha": round(p["area_ha"] or g.area / 1e4, 2), "g": g})

    # O que ardeu em cada área, ano a ano
    arvore = shapely.STRtree([a["g"] for a in areas])
    ardeu: dict[int, dict[int, float]] = defaultdict(dict)
    for c in FOGOS:
        partes = defaultdict(list)
        for x in json.loads(baixar(ICNF.format("areas_ardidas", f"ardida_{c}", 3763), pasta / f"ardida-{c}.json").read_text(encoding="utf-8"))["features"]:
            if not x["geometry"]:
                continue
            g = limpo(shape(x["geometry"]))
            for i in arvore.query(g, predicate="intersects"):
                partes[(int(i), int(x["properties"]["Ano"]))].append(areas[i]["g"].intersection(g))
        for (i, a), l in partes.items():
            ha = unary_union(l).area / 1e4
            if ha >= 0.5:
                ardeu[i][a] = round(ha, 1)

    # As espécies: as quadrículas de 10 km onde foram registadas e as áreas que elas tocam
    quadros = defaultdict(list)
    for x in json.loads(baixar(ICNF.format("especies_diretiva_habitats", "especies_diretiva_habitats_13_18", 3763), pasta / "especies.json").read_text(encoding="utf-8"))["features"]:
        p = x["properties"]
        if p["maptype"] == "Distribution" and p["region"] in ("ATL", "MED"):
            quadros[p["species"]].append((limpo(shape(x["geometry"])), p))
    especies, vive = [], defaultdict(list)
    for cod, nome, cient in ESPECIES:
        g = unary_union([q.buffer(20) for q, _ in quadros[cient]]).buffer(-20)
        for i, a in enumerate(areas):
            comum = a["g"].intersection(g).area
            if comum >= 1e6 or comum >= 0.2 * a["g"].area:
                vive[i].append(cod)
        especies.append({"id": cod, "nome": nome, "cient": cient, "estado": {p["region"]: [p["a_global"], p["a_trend"]] for _, p in quadros[cient]}, "quadriculas": round(g.area / 1e8), "d": caminho(g, 400, 1)})

    saida, blocos = [], {}
    for i, a in enumerate(areas):
        g, cod = a["g"], slug(a["nome"])
        meus = sorted(((m.intersection(g).area, c) for c, _, m in conc if m.intersects(g)), reverse=True)
        blocos[cod] = t.bloco(g, CONTINENTE, 96)
        em_terra = g.intersection(terra)
        alto = CUMES.get(a["nome"]) or (cume(cotas, t, em_terra) if em_terra.area > 1e4 else None)
        if alto and alto[4] == 1 and em_terra.area < 0.1 * g.area:  # quase só mar: a altitude da orla não diz nada
            alto = None
        saida.append({"id": cod, **{k: a[k] for k in ("nome", "tipo", "gere")}, "regiao": "continente", "ano": a["ano"], "dip": a["dip"], "ha": a["ha"], "mar": round(max(0, 1 - em_terra.area / g.area) * 100),
                      "concelhos": [c for k, c in meus if k > 2e5 or k > 0.03 * g.area], "cume": alto,
                      "min": blocos[cod]["min"], **forma(g), "ardeu": ardeu[i], "vive": vive[i]})

    z = baixar(ZIP_MADEIRA, pasta / "madeira.zip")
    with zipfile.ZipFile(z) as k:
        k.extract("TEM_Areas_Classificadas.gpkg", pasta)
    vistas: dict[str, dict] = {}
    for tabela in ("Áreas Protegidas", "Rede de Monumentos Naturais"):
        for g, nome, dip, tipo, ha, quando in gpkg(pasta / "TEM_Areas_Classificadas.gpkg", tabela):
            if nome in vistas:
                vistas[nome]["g"], vistas[nome]["ha"] = vistas[nome]["g"].union(g), vistas[nome]["ha"] + ha
            else:
                vistas[nome] = {"g": g, "tipo": tipo, "dip": dip, "ha": ha, "ano": int(quando)}
    # O registo dá o diploma em vigor; estas duas reservas foram criadas antes, por outro
    for nome, quando, dip in (("Selvagens", 1971, "Decreto n.º 458/71, de 29 de outubro, com o regime do DLR n.º 8/2022/M, de 3 de maio"), ("Desertas", 1990, "DLR n.º 14/90/M, de 23 de maio, com o regime do DLR n.º 27/2021/M, de 15 de dezembro")):
        for k, a in vistas.items():
            if nome in k and a["tipo"] == "Reserva Natural":
                a.update(ano=quando, dip=dip)
    for nome, a in vistas.items():
        curto = re.sub(r"^(Monumento Natural|Mnt Nat|Reserva Natural Parcial|Reserva Natural|Parque Natural Marinho|Parque Natural|Paisagem Protegida|Rede de Áreas Marinhas Protegidas) (do|da|dos|das|de) ", "", nome)
        curto = {"edifício vulcânico das Ilhas Selvagens": "Edifício vulcânico das Ilhas Selvagens"}.get(curto, curto)
        cod = "madeira-" + slug(f"{a['tipo']} {curto}")
        blocos[cod] = t.bloco(a["g"], MADEIRA, 96)
        saida.append({"id": cod, "nome": curto, "tipo": a["tipo"], "gere": "Regional", "regiao": "madeira", "ano": a["ano"], "dip": a["dip"], "ha": round(a["ha"], 2), "mar": None, "concelhos": [], "cume": None,
                      "min": blocos[cod]["min"], **forma(a["g"]), "ardeu": {}, "vive": []})
    ilhas = {i["id"]: i for i in json.loads((DADOS / "relevo" / "relevo.json").read_text(encoding="utf-8"))["ilhas"]}
    for cod, nome, quando, dip in ACORES:
        i = ilhas[cod]
        saida.append({"id": f"acores-{cod}", "nome": nome, "tipo": "Parque Natural de Ilha", "gere": "Regional", "regiao": "acores", "ano": quando, "dip": dip, "ha": None, "mar": None, "concelhos": [],
                      "cume": [i["h"], i["cume"], 0, 0, 0], "min": 0, "d": i["d"], "caixa": i["caixa"], "ardeu": {}, "vive": []})

    protegida = unary_union([a["g"] for a in areas]).intersection(terra)
    por_concelho = [[c, round(m.intersection(protegida).area / m.area * 100, 1)] for c, _, m in conc]
    gravar(DADOS / "relevo" / "blocos-areas.json", blocos)
    # O que a confirmação semanal (areas_protegidas.py) compara com o registo do ICNF
    gravar(DADOS / "temas" / "areas-protegidas-registo.json", {"verificado": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"), "fogos": int(FOGOS[-1]), "areas": {x["properties"]["sigla"]: round(x["properties"]["area_ha"] or 0) for x in json.loads(f.read_text(encoding="utf-8"))["features"]}})
    gravar(DADOS / "temas" / "areas-protegidas.json", {
        "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "fogos": [1975, int(FOGOS[-1])], "areas": saida, "especies": especies,
        "concelhos": [x for x in por_concelho if x[1] >= 0.1], "terra": round(terra.area / 1e6), "protegida": round(protegida.area / 1e6), "contorno": caminho(terra, 350, 1, 2e6),
        "caixa": [round(v / 1000, 1) for v in (terra.bounds[0], -terra.bounds[3], terra.bounds[2], -terra.bounds[1])],
        "acores": {"areas": 124, "ha": 56066, "diploma": "Decreto Regulamentar Regional n.º 13/2026/A"},
    })
    for a in saida:
        print(a["ano"], a["nome"], "|", a["tipo"], "|", a["ha"], a["cume"], a["min"], len(a["d"]))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--pasta", type=Path, required=True)
    main(p.parse_args().pasta)
