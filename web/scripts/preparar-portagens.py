"""O desenho dos troços com portagem, para o mapa da página /transportes: data/transportes/portagens.json.

Junta a tabela de taxas (catalogo/portagens.json) ao desenho dos lanços das autoestradas publicado pela Infraestruturas de Portugal («Rede Nacional
de Autoestradas à escala 1:10 000», dados.gov.pt, CC BY 4.0). A tabela do IMT dá a extensão de cada sublanço pela ordem da estrada: o traçado do
troço com portagem corta-se por essas extensões. Se a soma não bater com o comprimento do traçado (mais de 5 % de diferença), o script para.

Corre-se à mão quando se atualiza a tabela, em janeiro:
    python web/scripts/preparar-portagens.py
"""

from __future__ import annotations

import importlib.util
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString
from shapely.ops import substring

RAIZ = Path(__file__).resolve().parents[2]
SERVICO = "https://services3.arcgis.com/0g3MTQbTPQUjziIf/ArcGIS/rest/services/Road_Network_INSPIRE/FeatureServer/3/query"
_e = importlib.util.spec_from_file_location("redes", Path(__file__).with_name("preparar-redes-transportes.py"))
redes = importlib.util.module_from_spec(_e)
_e.loader.exec_module(redes)


def lancos() -> dict[tuple[str, int], LineString]:
    saida, inicio = {}, 0
    while True:
        q = {"where": "1=1", "outFields": "inspireid", "outSR": 4326, "geometryPrecision": 6, "resultOffset": inicio, "resultRecordCount": 300, "f": "geojson"}
        with urllib.request.urlopen(urllib.request.Request(f"{SERVICO}?{urllib.parse.urlencode(q)}", headers=redes.AGENTE), timeout=120) as r:
            fs = json.load(r)["features"]
        for f in fs:
            m = re.search(r"RLS_(.+)_D_(\d+)/", f["properties"]["inspireid"] or "")
            if m and f["geometry"]:
                g = redes.transform(redes.TM06.transform, shapely.geometry.shape(f["geometry"]))
                ls = redes.juntar(redes.linhas(g))
                saida[(m[1], int(m[2]))] = max(ls, key=lambda l: l.length) if len(ls) == 1 or max(l.length for l in ls) > 0.97 * g.length else encadear(ls)
        inicio += len(fs)
        if len(fs) < 300:
            return saida


def encadear(ls: list[LineString]) -> LineString:
    """Vários traços seguidos num só, virando cada um para o lado do anterior."""
    if len(ls) == 1:
        return ls[0]
    pontas = [(np.array(l.coords[0]), np.array(l.coords[-1])) for l in ls]
    dist = lambda a, b: float(np.hypot(*(a - b)))
    a, b = pontas[0], pontas[1]
    pts = list(ls[0].coords)
    if min(dist(a[0], b[0]), dist(a[0], b[1])) < min(dist(a[1], b[0]), dist(a[1], b[1])):
        pts.reverse()
    for l in ls[1:]:
        c = list(l.coords)
        fim = np.array(pts[-1])
        if dist(fim, np.array(c[-1])) < dist(fim, np.array(c[0])):
            c.reverse()
        pts += c
    return LineString(pts)


def main() -> None:
    t = json.loads((RAIZ / "catalogo" / "portagens.json").read_text(encoding="utf-8"))
    ls = lancos()
    trocos = []
    for x in t["imt"]:
        if isinstance(x["lancos"][0], list):
            for (nome, _, *taxas), ns in zip(x["sublancos"], x["lancos"], strict=True):
                g = encadear([ls[(x["codigo"], n)] for n in ns])
                trocos.append([x["estrada"], nome, round(g.length / 1000, 1), taxas, redes.traco(g, 30)])
            continue
        linha = encadear([ls[(x["codigo"], n)] for n in x["lancos"]])
        soma = sum(s[1] for s in x["sublancos"]) * 1000
        print(f"{x['estrada']:>20}  traçado {linha.length / 1000:6.1f} km  tabela {soma / 1000:6.1f} km  {100 * (linha.length / soma - 1):+.1f} %")
        ponte = len(x["sublancos"]) == 1 and x["sublancos"][0][0].startswith("Ponte")
        if not ponte and abs(linha.length / soma - 1) > 0.05:
            raise SystemExit(f"{x['estrada']}: o traçado e a tabela não batem certo")
        m = 0.0
        for nome, km, *taxas in x["sublancos"]:
            fim = m + km * 1000
            g = substring(linha, m / soma, fim / soma, normalized=True)
            trocos.append([x["estrada"], nome, km, taxas, redes.traco(g, 30)])
            m = fim
    for x in t["ip"]:
        for nome, ns in x["sublancos"]:
            g = encadear([ls[(x["codigo"], n)] for n in ns])
            trocos.append([x["estrada"], nome, round(g.length / 1000, 1), None, redes.traco(g, 30)])
    outras = [[a, nome, km, taxas, None] for a, nome, km, *taxas in t["sem_desenho"]]
    redes.gravar("portagens.json", {"ano": t["ano"], "url": t["url"], "trocos": trocos + outras})
    print(len(trocos), "troços,", round(sum(x[2] for x in trocos)), "km com portagem")


if __name__ == "__main__":
    main()
