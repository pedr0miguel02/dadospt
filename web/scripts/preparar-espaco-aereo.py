"""O mapa da página /espaco-aereo: a costa e os países à volta do Atlântico português e o limite das duas regiões de informação de voo.

    pip install --require-hashes -r web/scripts/requirements-mapas.lock
    python web/scripts/preparar-espaco-aereo.py --pasta /uma/pasta/grande

Países: GISCO (Eurostat), 2024, Portugal e Espanha a 1:1 000 000 e os outros a 1:3 000 000 (© EuroGeographics, © FAO das Nações Unidas).
Limites das regiões de Lisboa (LPPC) e de Santa Maria (LPPO): AIP Portugal, ENR 2.1, da NAV Portugal. O manual dá os vértices em graus e
minutos, um arco com centro na Madeira e, em terra, «ao longo da fronteira»: aqui a fronteira é a do mapa.
Escreve web/public/mapas/espaco-aereo.json (graus × 1000, ou × 10 000 em Portugal, em diferenças) e web/lib/regioesVoo.mjs, os mesmos
limites com menos pontos, para a função que recolhe as posições. O perfil do relevo é o ponto mais alto de Portugal em cada
centésimo de grau de longitude (Copernicus GLO-90, © DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, disponibilizado no
âmbito do COPERNICUS pela União Europeia e pela ESA). O script confirma a área de cada região com a que a NAV publica.
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import shapely
from pyproj import Geod
from shapely.geometry import LineString, Polygon, box, shape
from shapely.ops import linemerge, unary_union

RAIZ = Path(__file__).resolve().parents[2]
GISCO = "https://gisco-services.ec.europa.eu/distribution/v2/countries/geojson/CNTR_RG_{}_2024_4326.geojson"
JANELA = box(-46, 13, 3, 49)
GEOD = Geod(ellps="WGS84")
MILHA = 1852


def g(graus: str) -> float:
    """«4300N», «0130000W»: graus, minutos e segundos."""
    h, n = graus[-1], graus[:-1]
    k = 2 if h in "NS" else 3
    partes = [int(n[:k]), int(n[k:k + 2] or 0), int(n[k + 2:k + 4] or 0)]
    v = partes[0] + partes[1] / 60 + partes[2] / 3600
    return -v if h in "SW" else v


def p(lat: str, lon: str) -> tuple[float, float]:
    return g(lon), g(lat)


def arco(de: tuple[float, float], ate: tuple[float, float], horario: bool) -> list[tuple[float, float]]:
    """O arco de 100 milhas náuticas com centro na Madeira, de um ponto ao outro."""
    c = p("330407N", "0162130W")
    a, b = GEOD.inv(*c, *de)[0] % 360, GEOD.inv(*c, *ate)[0] % 360
    for q in (de, ate):
        assert abs(GEOD.inv(*c, *q)[2] / MILHA - 100) < 1, q
    volta = (b - a) % 360 if horario else -((a - b) % 360)
    n = max(2, round(abs(volta) / 4))
    return [de] + [GEOD.fwd(*c, a + volta * i / n, 100 * MILHA)[:2] for i in range(1, n)] + [ate]


def fronteira(pt: shapely.Geometry, es: shapely.Geometry) -> list[tuple[float, float]]:
    """A fronteira terrestre com Espanha, da foz do Minho à do Guadiana."""
    l = shapely.intersection(pt.boundary, es.boundary.buffer(0.0008))
    l = linemerge(unary_union(l)) if l.geom_type != "LineString" else l
    partes = sorted(l.geoms if hasattr(l, "geoms") else [l], key=lambda x: -x.length)
    # O limite do mapa parte-se em troços nos rios: junta-se cada um ao que lhe fica mais perto
    linha = list(partes[0].coords)
    for t in partes[1:]:
        if t.length < 0.01:
            continue
        c = list(t.coords)
        d = {(i, j): math.dist(linha[-i], c[-j]) for i in (0, 1) for j in (0, 1)}
        (i, j), m = min(d.items(), key=lambda x: x[1])
        if m > 0.05:
            continue
        c = c if j == 0 else c[::-1]
        linha = linha + c if i == 1 else c[::-1] + linha
    linha = linha if linha[0][1] > linha[-1][1] else linha[::-1]
    assert abs(linha[0][1] - 41.87) < 0.05 and abs(linha[-1][1] - 37.18) < 0.05, (linha[0], linha[-1])
    return linha


def codifica(coords: list, f: int) -> list[int]:
    saida, x0, y0 = [], 0, 0
    for x, y in coords:
        x, y = round(x * f), round(y * f)
        if saida and (x, y) == (x0, y0):
            continue
        saida += [x - x0, y - y0]
        x0, y0 = x, y
    return saida


def perfil(pasta: Path, pt: shapely.Geometry) -> list:
    """[[primeiro centésimo de grau, [metros, …]], …]: um troço para o continente, outro para a Madeira e outros para os Açores."""
    import numpy as np
    import rasterio
    from rasterio.features import rasterize

    from terreno import MOSAICOS, baixar

    alto: dict[int, float] = {}
    for m in MOSAICOS:
        n = f"Copernicus_DSM_COG_30_{m[:3]}_00_{m[3:]}_00_DEM"
        f = baixar(f"https://copernicus-dem-90m.s3.eu-central-1.amazonaws.com/{n}/{n}.tif", pasta / f"{n}.tif")
        if not f:
            continue
        with rasterio.open(f) as r:
            z = r.read(1)
            dentro = shapely.intersection(pt, box(*r.bounds))
            if dentro.is_empty:
                continue
            z = np.where(rasterize([dentro], out_shape=z.shape, transform=r.transform, fill=0) == 1, z, 0)
            lon = r.bounds.left + (np.arange(z.shape[1]) + 0.5) * r.transform.a
            for c, v in zip(np.floor(lon * 100).astype(int), z.max(axis=0)):
                alto[int(c)] = max(alto.get(int(c), 0), float(v))
    trocos: list = []
    for c in sorted(c for c, v in alto.items() if v > 0):
        if trocos and c - trocos[-1][0] - len(trocos[-1][1]) < 5:
            trocos[-1][1] += [0] * (c - trocos[-1][0] - len(trocos[-1][1]))
        else:
            trocos.append([c, []])
        trocos[-1][1].append(round(alto[c]))
    return trocos


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--pasta", type=Path, required=True)
    pasta = a.parse_args().pasta
    paises = {}
    for escala in ("03M", "01M"):
        f = pasta / f"CNTR_RG_{escala}_2024_4326.json"
        if not f.exists():
            from terreno import baixar
            baixar(GISCO.format(escala), f)
        for x in json.loads(f.read_text(encoding="utf-8"))["features"]:
            c = x["properties"]["CNTR_ID"]
            if escala == "03M" or c in ("PT", "ES"):
                paises[c] = shapely.make_valid(shape(x["geometry"]))
    raia = fronteira(paises["PT"], paises["ES"])

    a, b = p("3215N", "01438W"), p("341504N", "0174605W")
    lisboa = Polygon([p("4300N", "01300W"), p("4200N", "01000W"), *raia, p("3558N", "00723W"), p("3558N", "01200W"), *arco(a, b, True), p("3630N", "01500W"), p("4200N", "01500W")])
    c, d = p("3415N", "01746W"), p("3140N", "01725W")
    maria = Polygon([p("4500N", "04000W"), p("4500N", "01300W"), p("4300N", "01300W"), p("4200N", "01500W"), p("3630N", "01500W"), *arco(c, d, False), p("3000N", "02000W"), p("3000N", "02500W"),
                     p("2400N", "02500W"), p("1700N", "03730W"), p("2218N", "04000W")])
    for nome, r, oficial in (("Lisboa", lisboa, 671_000), ("Santa Maria", maria, 5_180_000)):
        assert r.is_valid, nome
        km2 = abs(GEOD.geometry_area_perimeter(r)[0]) / 1e6
        print(f"{nome}: {km2:,.0f} km² no mapa, {oficial:,} segundo a NAV ({km2 / oficial - 1:+.1%})")
        assert abs(km2 / oficial - 1) < 0.03, nome

    relevo = perfil(pasta, paises["PT"])
    print("Pontos mais altos:", [(t[0] / 100, max(t[1])) for t in relevo])

    terra = []
    for cod, geo in sorted(paises.items()):
        geo = shapely.intersection(geo, JANELA)
        if geo.is_empty:
            continue
        f, tol, minimo = (10_000, 0.0009, 0) if cod == "PT" else (1000, 0.004, 0.00002) if cod == "ES" else (1000, 0.008, 0.0004)
        aneis = []
        for q in getattr(geo, "geoms", [geo]):
            if q.geom_type != "Polygon" or q.area < minimo:
                continue
            q = q.simplify(tol)
            aneis += [codifica(list(r.coords), f) for r in [q.exterior, *[i for i in q.interiors if Polygon(i).area > 0.001]]]
        if aneis:
            terra.append([cod, f, aneis])
    vertices = lambda r, tol: [[round(x, 4), round(y, 4)] for x, y in r.simplify(tol).exterior.coords[:-1]]  # noqa: E731
    saida = RAIZ / "web" / "public" / "mapas" / "espaco-aereo.json"
    saida.write_text(json.dumps({"terra": terra, "regioes": {"lisboa": vertices(lisboa, 0.002), "santaMaria": vertices(maria, 0.002)}, "relevo": relevo}, separators=(",", ":")) + "\n", encoding="utf-8")
    curto = RAIZ / "web" / "lib" / "regioesVoo.mjs"
    curto.write_text("/** Limites das regiões de informação de voo portuguesas, em [longitude, latitude]. Escrito por scripts/preparar-espaco-aereo.py. @type {Record<string, [number, number][]>} */\n"
                     f"export const REGIOES = {json.dumps({'lisboa': vertices(lisboa, 0.03), 'santaMaria': vertices(maria, 0.03)}, separators=(',', ':'))};\n", encoding="utf-8")
    print(f"{saida.name}: {saida.stat().st_size // 1024} KB, {len(terra)} países; {curto.name}: {curto.stat().st_size} bytes")


if __name__ == "__main__":
    main()
