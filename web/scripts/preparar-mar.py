"""O fundo do mar português (página /mar): a profundidade em toda a Zona Económica Exclusiva, os seus limites, a plataforma continental para além
das 200 milhas e os nomes do relevo submarino. Corre-se à mão: o fundo do mar não muda. A pesca e as orcas têm recolhas próprias.

    python3 web/scripts/preparar-mar.py --pasta /tmp/mar      (precisa de rasterio, scipy, shapely, pyproj e numpy; e de countries-10m.json, do pacote world-atlas)

Fontes:
- Modelo batimétrico da ZEE (Instituto Hidrográfico, CC BY 4.0): https://webgeo1.hidrografico.pt/geoserver/mbat/wcs
- Nomes do relevo submarino (Instituto Hidrográfico, CC BY 4.0): https://webgeo4.hidrografico.pt/geoserver/administrative
- Limites da ZEE e proposta de extensão da plataforma continental (DGRM, com a EMEPC): https://webgis.dgrm.mm.gov.pt/arcgis/rest/services/PSOEM/AguasMarinhas_PT
- Contornos da terra: Natural Earth 1:10 milhões (domínio público)

Sai: data/mar/{fundo,mar}.json.
"""
from __future__ import annotations

import argparse
import json
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
import shapely
from pyproj import Transformer
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from shapely.geometry import LineString, box, shape
from shapely.ops import linemerge, unary_union

from terreno import DADOS, caminho, codificar, gravar

# Uma projeção que não deforma as áreas, com o meio entre os Açores e o continente
CRS = "+proj=laea +lat_0=37 +lon_0=-21 +ellps=GRS80 +units=m +no_defs"
WCS = "https://webgeo1.hidrografico.pt/geoserver/mbat/wcs?service=WCS&version=2.0.1&request=GetCoverage&coverageId=mbat__mod_bat_zee_{}&format=image/tiff&scaleFactor=0.25"
DGRM = "https://webgis.dgrm.mm.gov.pt/arcgis/rest/services/PSOEM/AguasMarinhas_PT/MapServer/{}/query?"
NOMES = "https://webgeo4.hidrografico.pt/geoserver/administrative/gazetteer_point/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=administrative:gazetteer_point&outputFormat=application/json&srsName=EPSG:4326"
PARTES = [("continente", "cont"), ("acores", "azores"), ("madeira", "madeira")]
CELULA = 3500
# O centro do globo das zonas de pesca: longitude e latitude
GLOBO = (-8, 12)
# O nome escrito com maiúsculas e acentos, o que é e a ordem por que aparece no mapa (1 primeiro)
LUGARES = {
    "BANCO GORRINGE": ("Banco Gorringe", 1), "CANHAO DA NAZARE": ("Canhão da Nazaré", 1), "PLANICIE ABISSAL DO TEJO": ("Planície Abissal do Tejo", 1), "PLANICIE ABISSAL DA FERRADURA": ("Planície Abissal da Ferradura", 1), "MONTE SEINE": ("Monte Seine", 1),
    "DORSAL MÉDIO ATLÂNTICA": ("Dorsal Médio-Atlântica", 1), "BANCO D JOÃO DE CASTRO": ("Banco D. João de Castro", 1), "LUCKY STRIKE": ("Lucky Strike", 1), "MONTE SEDLO": ("Monte Sedlo", 1), "MONTE JOSEPHINE": ("Monte Josephine", 1), "ZONA GLORIA": ("Falha da Glória", 1),
    "MONTANHA TORE": ("Montanha Tore", 1), "MONTE HUGO DE LACERDA": ("Monte Hugo de Lacerda", 2), "MONTES VASCO DA GAMA": ("Montes Vasco da Gama", 2), "CANHAO DE LISBOA": ("Canhão de Lisboa", 2), "CANHAO DE SETUBAL": ("Canhão de Setúbal", 2), "CANHAO DE S.VICENTE": ("Canhão de São Vicente", 2),
    "MONTE GETTYSBURG": ("Monte Gettysburg", 2), "MONTE ORMONDE": ("Monte Ormonde", 2), "MONTE ASHTON": ("Monte Ashton", 2), "MONTE GAGO COUTINHO": ("Monte Gago Coutinho", 2), "COLINAS MENEZ GWEN": ("Menez Gwen", 2), "BANCO PRICESSE ALICE": ("Banco Princesa Alice", 2), "BANCO AÇOR": ("Banco Açor", 2),
    "RECIFE DO DOLLABARAT": ("Recife do Dollabarat", 2), "MONTES PEDRO NUNES": ("Montes Pedro Nunes", 2), "CALDEIRA DE ALBACORA": ("Caldeira de Albacora", 2), "PROMONTÓRIO DA ESTREMADURA": ("Promontório da Estremadura", 2), "BANCO DO DRAGÃO": ("Banco do Dragão", 2), "BANCO DO LEÃO": ("Banco do Leão", 2), "BANCO UNICÓRNIO": ("Banco Unicórnio", 2),
    "MONTE AMPÈRE": ("Monte Ampère", 2), "MONTANHA DE CAMÕES": ("Montanha de Camões", 2), "MONTE DE VIGO": ("Monte de Vigo", 2), "MONTES ALMEIDA CARVALHO": ("Montes Almeida Carvalho", 2), "BACIA L'HIRONDELLE": ("Bacia L'Hirondelle", 2), "MONTE ANDRÓMEDA": ("Monte Andrómeda", 2),
}


def baixar(url: str, f: Path) -> Path:
    if not f.exists():
        with urllib.request.urlopen(url, timeout=600) as r:
            f.write_bytes(r.read())
    return f


def main(pasta: Path) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    ir = Transformer.from_crs("EPSG:4326", CRS, always_xy=True).transform
    plano = lambda g: shapely.transform(g, lambda c: np.column_stack(ir(c[:, 0], c[:, 1])))  # noqa: E731

    # 1. A profundidade de cada parte da ZEE, em quadrados de cinco quilómetros
    fontes = {n: baixar(WCS.format(c), pasta / f"b_{c}.tif") for n, c in PARTES}
    x0, y1, w, h = -1_302_000, 742_000, 746, 460
    t, fundo, parte = from_origin(x0, y1, CELULA, CELULA), np.full((h, w), np.nan, "float32"), np.full((h, w), -1, "int8")
    resumo, finos = {}, {}
    for k, (n, _) in enumerate(PARTES):
        with rasterio.open(fontes[n]) as s:
            a, ts = s.read(1).astype("float32"), s.transform
            a[(a <= 0) | (a > 9000)] = np.nan
            finos[n] = (a, ts)
            q = np.full((h, w), np.nan, "float32")
            reproject(a, q, src_transform=ts, src_crs=s.crs, dst_transform=t, dst_crs=CRS, src_nodata=np.nan, dst_nodata=np.nan, resampling=Resampling.average)
            # A área de cada célula do modelo encolhe com a latitude
            lat = ts.f + (np.arange(a.shape[0]) + 0.5) * ts.e
            km2 = np.abs(ts.e * 111.13) * ts.a * 111.32 * np.cos(np.radians(lat))[:, None] * np.ones(a.shape[1])
        v = np.isfinite(a)
        novo = np.isfinite(q) & np.isnan(fundo)
        fundo[novo], parte[novo] = q[novo], k
        i = np.unravel_index(np.nanargmax(a), a.shape)
        resumo[n] = {"km2": int(round(float(km2[v].sum()), -2)), "media": int(round(float((a[v] * km2[v]).sum() / km2[v].sum()))), "max": int(round(float(a[i]))), "abaixo": [round(float(km2[v & (a >= p)].sum() / km2[v].sum() * 100), 2) for p in range(0, 6001, 100)],
                     "km2abaixo": None}
        print(n, resumo[n]["km2"], "km2, média", resumo[n]["media"], "máximo", resumo[n]["max"])
    tudo = sum(r["km2"] for r in resumo.values())
    juntos = [round(sum(r["abaixo"][i] * r["km2"] for r in resumo.values()) / tudo, 2) for i in range(61)]
    for r in resumo.values():
        del r["km2abaixo"]
    dentro = np.isfinite(fundo)
    c = codificar(np.nan_to_num(fundo), dentro, 40)
    print("células", int(dentro.sum()), dentro.any(axis=0).nonzero()[0][[0, -1]], dentro.any(axis=1).nonzero()[0][[0, -1]])

    # 2. Os limites
    def linhas(n: int) -> list:
        f = baixar(DGRM.format(n) + urllib.parse.urlencode({"where": "1=1", "outFields": "*", "outSR": 4326, "f": "geojson", "maxAllowableOffset": 0.003}), pasta / f"zee{n}.json")
        g = [shape(x["geometry"]) for x in json.loads(f.read_text(encoding="utf-8"))["features"]]
        m = linemerge([l for x in g for l in (x.geoms if hasattr(x, "geoms") else [x])])
        return list(m.geoms) if hasattr(m, "geoms") else [m]

    def svg(ls: list, tol: float) -> str:
        s = ""
        for l in ls:
            p = plano(l).simplify(tol)
            s += "".join(f"{'L' if i else 'M'}{x / 1000:.0f} {-y / 1000:.0f}" for i, (x, y) in enumerate(p.coords))
        return s

    zee = {n: svg(linhas(k), 2500) for n, k in (("continente", 4), ("acores", 5), ("madeira", 6))}
    plataforma = svg([l for l in linhas(8) if l.length > 0.2], 3000)

    # 3. A terra à volta
    topo = json.loads((pasta / "package" / "countries-10m.json").read_text(encoding="utf-8"))
    esc, tr = topo["transform"]["scale"], topo["transform"]["translate"]
    arcos = [np.cumsum(np.array(a), axis=0) * esc + tr for a in topo["arcs"]]
    janela = box(-48, 18, 16, 60)
    pt, outros = [], []
    for g in topo["objects"]["countries"]["geometries"]:
        for pol in ([g["arcs"]] if g["type"] == "Polygon" else g["arcs"]) if g["type"] in ("Polygon", "MultiPolygon") else []:
            anel = np.concatenate([arcos[i] if i >= 0 else arcos[~i][::-1] for i in pol[0]])
            if len(anel) < 4 or anel[:, 0].max() < -48 or anel[:, 0].min() > 16 or anel[:, 1].max() < 18 or anel[:, 1].min() > 60:
                continue
            p = shapely.Polygon(anel).buffer(0).intersection(janela)
            if not p.is_empty:
                (pt if g["properties"]["name"] == "Portugal" else outros).append(plano(shapely.segmentize(p, 0.5)))

    # O globo visto de cima do Atlântico, para as zonas de pesca
    topo1 = json.loads((pasta / "package" / "land-110m.json").read_text(encoding="utf-8"))
    e1, t1 = topo1["transform"]["scale"], topo1["transform"]["translate"]
    arcos1 = [np.cumsum(np.array(a), axis=0) * e1 + t1 for a in topo1["arcs"]]
    lo0, la0, globo = np.radians(GLOBO[0]), np.radians(GLOBO[1]), ""
    for g in topo1["objects"]["land"]["geometries"]:
        for pol in [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]:
            a = shapely.get_coordinates(shapely.segmentize(LineString(np.concatenate([arcos1[i] if i >= 0 else arcos1[~i][::-1] for i in pol[0]])), 1.5))
            lo, la = np.radians(a[:, 0]) - lo0, np.radians(a[:, 1])
            z = np.sin(la0) * np.sin(la) + np.cos(la0) * np.cos(la) * np.cos(lo)
            if (z > 0).sum() < 3:
                continue
            x, y = np.cos(la) * np.sin(lo), np.cos(la0) * np.sin(la) - np.sin(la0) * np.cos(la) * np.cos(lo)
            r = np.hypot(x, y)
            # O que está do outro lado encosta-se à borda
            x, y = np.where(z < 0, x / r, x), np.where(z < 0, y / r, y)
            p = shapely.Polygon(np.column_stack([x, y]) * 200).buffer(0).buffer(-0.4).buffer(0.4).simplify(0.5)
            for q in p.geoms if hasattr(p, "geoms") else [p]:
                if q.area > 6:
                    globo += "".join(f"{'L' if i else 'M'}{u:.1f} {-v:.1f}" for i, (u, v) in enumerate(q.exterior.coords[:-1])) + "Z"

    # 4. Os nomes, com o ponto menos fundo (nos montes) ou o mais fundo (nos canhões e nas planícies) à volta
    pontos = []
    for x in json.loads(baixar(NOMES, pasta / "gazetteer_point.json").read_text(encoding="utf-8"))["features"]:
        n = x["properties"]["name"]
        lon, lat = x["geometry"]["coordinates"][:2]
        prof, z = None, None
        for k, (a, ts) in finos.items():
            col, lin = int((lon - ts.c) / ts.a), int((lat - ts.f) / ts.e)
            if 0 <= lin < a.shape[0] and 0 <= col < a.shape[1] and np.isfinite(a[lin, col]):
                j = a[max(0, lin - 28):lin + 29, max(0, col - 28):col + 29]
                prof, z = (int(round(float(np.nanmin(j) if x["properties"]["type"] in ("Bank", "Seamount", "Seamounts", "Reef", "Ridge", "Hill", "Hills", "Peak", "Rise") else a[lin, col])))), k
                break
        if n in LUGARES:
            X, Y = ir(lon, lat)
            pontos.append([LUGARES[n][0], round(X / 1000), round(-Y / 1000), LUGARES[n][1], x["properties"]["type"] or "", prof, z])
    pontos.sort(key=lambda p: p[3])
    print(len(pontos), pontos[:14], set(LUGARES) - {x["properties"]["name"] for x in json.loads((pasta / "gazetteer_point.json").read_text(encoding="utf-8"))["features"]})

    gravar(DADOS / "mar" / "fundo.json", {**c, "c": CELULA, "x0": x0 / 1000, "y1": y1 / 1000, "parte": ["".join("cam"[v] if v >= 0 else "." for v in l) for l in parte[::6, ::6]]})
    gravar(DADOS / "mar" / "mar.json", {"partes": resumo, "abaixo": juntos, "zee": zee, "plataforma": plataforma, "portugal": caminho(unary_union(pt), 700, 1), "outros": caminho(unary_union(outros), 4000, 0, 4e7), "nomes": pontos,
                                        "proj": {"lat0": 37, "lon0": -21}, "globo": globo})


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--pasta", type=Path, required=True)
    main(p.parse_args().pasta)
