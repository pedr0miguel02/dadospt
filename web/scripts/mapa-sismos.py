"""Gera web/lib/mapaSismos.ts: os dois mapas dos sismos (página Meteorologia), um para o continente e a Madeira e
outro para os Açores, como o IPMA os separa. Uma só projeção de Mercator para os dois, para o navegador pôr cada
epicentro no sítio certo a partir da latitude e da longitude do IPMA (a função vai também no ficheiro).

Cada mapa tem a terra (Portugal à parte dos outros países) e a profundidade do mar em cinco faixas (a partir de 200,
1000, 2000, 3000 e 4000 metros), recortadas com folga à volta da zona, para o desenho poder alargar quando o ecrã
pede outro formato.

Fontes: Natural Earth 1:10 milhões (domínio público): countries-10m.json do pacote world-atlas e as camadas
ne_10m_bathymetry_*.geojson do repositório natural-earth-vector.
    python3 -I scripts/mapa-sismos.py /caminho/countries-10m.json /pasta/com/as/batimetrias
"""

from __future__ import annotations

import importlib.util
import json
import math
import sys
from pathlib import Path

from shapely import ops
from shapely.geometry import MultiPolygon, Polygon, box, shape
from shapely.validation import make_valid

AQUI = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("fp", AQUI / "formas-paises.py")
fp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fp)

# Mercator: x = (lon − LON0)·S, y = (ym(LAT1) − ym(lat))·S, com ym em graus. S: a zona do continente com 1000 de largura.
LON0, LAT1 = -45.0, 52.0
S = 1000 / 21.5


def ym(lat: float) -> float:
    return math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def proj(lon: float, lat: float) -> tuple[float, float]:
    return ((lon - LON0) * S, (ym(LAT1) - ym(lat)) * S)


# Zonas do IPMA (lon oeste, lat sul, lon leste, lat norte) e a folga recortada à volta de cada uma
ZONAS = {
    "continente": {"zona": (-19.0, 30.5, 2.5, 45.0), "recorte": (-27.0, 26.5, 10.0, 49.0)},
    "acores": {"zona": (-32.0, 36.0, -23.5, 44.5), "recorte": (-40.0, 32.5, -15.5, 48.5)},
}
PROFUNDIDADES = [("K", 200), ("J", 1000), ("I", 2000), ("H", 3000), ("G", 4000)]
# Área mínima (no desenho) de uma mancha ou de um buraco de profundidade: cerca de 0,07 graus quadrados
MIN_AREA = 150.0
# Países do Natural Earth (código ISO numérico) que podem aparecer nos recortes
PAISES = {"620": "Portugal", "724": "Espanha", "504": "Marrocos", "250": "França", "012": "Argélia", "292": "Gibraltar", "020": "Andorra", "732": "Sara Ocidental"}

LUGARES = [
    # nome, lat, lon, espaço à volta (graus), principal
    ("Lisboa", 38.722, -9.139, 1.1, True), ("Porto", 41.150, -8.611, 1.0, True), ("Faro", 37.019, -7.930, 0.7, False),
    ("Coimbra", 40.211, -8.429, 0.6, False), ("Évora", 38.571, -7.909, 0.6, False), ("Bragança", 41.806, -6.757, 0.6, False),
    ("Sagres", 37.009, -8.940, 0.35, False), ("Funchal", 32.650, -16.908, 0.9, True), ("Porto Santo", 33.072, -16.340, 0.3, False),
    ("Madrid", 40.417, -3.704, 1.2, False), ("Sevilha", 37.389, -5.984, 0.8, False), ("Málaga", 36.721, -4.421, 0.6, False),
    ("Tânger", 35.759, -5.834, 0.5, False), ("Rabat", 34.020, -6.841, 0.8, False),
    ("Ponta Delgada", 37.741, -25.668, 0.8, True), ("Angra do Heroísmo", 38.654, -27.218, 0.6, True), ("Horta", 38.532, -28.630, 0.5, True),
    ("Santa Cruz das Flores", 39.453, -31.127, 0.45, False), ("Vila do Porto", 36.945, -25.146, 0.35, False),
    ("Velas", 38.680, -28.208, 0.3, False), ("Santa Cruz da Graciosa", 39.086, -28.010, 0.3, False), ("Madalena", 38.536, -28.527, 0.25, False),
]
# Nomes de países e mares, sempre à vista e por baixo dos pontos
NOMES = {
    "continente": [("Espanha", 39.6, -3.6), ("Marrocos", 32.2, -6.2), ("Oceano Atlântico", 40.6, -15.2), ("Madeira", 33.45, -17.95)],
    "acores": [("Oceano Atlântico", 42.6, -27.8)],
}


def projetar(g):
    return ops.transform(lambda x, y, z=None: tuple(zip(*[proj(a, b) for a, b in zip(x, y)])), g)  # noqa: deprecated, mas simples


def poligonos(g) -> list[Polygon]:
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [p for q in getattr(g, "geoms", []) for p in poligonos(q)]


def caminho(g, casas: int = 1) -> str:
    f = f"{{:.{casas}f}}"
    partes = []
    for p in poligonos(g):
        for anel in [p.exterior, *p.interiors]:
            pts = list(anel.coords)[:-1]
            if len(pts) < 3:
                continue
            partes.append("M" + "L".join(f"{f.format(x)} {f.format(y)}" for x, y in pts) + "Z")
    return "".join(partes).replace(".0 ", " ").replace(".0L", "L").replace(".0Z", "Z")


def main(fonte_paises: str, pasta_batimetria: str) -> None:
    topo = json.loads(Path(fonte_paises).read_text(encoding="utf-8"))
    todos = fp.arcos(topo)
    paises = {}
    for g in topo["objects"]["countries"]["geometries"]:
        if g.get("id") in PAISES:
            polis = [Polygon(p[0], [h for h in p[1:] if len(h) >= 4]) for p in fp.poligonos(g, todos) if len(p[0]) >= 4]
            paises[g["id"]] = make_valid(MultiPolygon([p for p in polis if p.is_valid] or polis))
    camadas = {}
    for letra, metros in PROFUNDIDADES:
        dados = json.loads((Path(pasta_batimetria) / f"ne_10m_bathymetry_{letra}_{metros}.geojson").read_text(encoding="utf-8"))
        camadas[metros] = [make_valid(shape(f["geometry"])) for f in dados["features"]]

    saida = {}
    for nome, z in ZONAS.items():
        w, s, e, n = z["recorte"]
        recorte_ll = box(w, s, e, n)
        x0, y1 = proj(w, s)
        x1, y0 = proj(e, n)
        recorte = box(x0, y0, x1, y1)
        tol_terra, tol_mar = 0.35, 1.3
        terra_pt = projetar(paises["620"].intersection(recorte_ll)).intersection(recorte).simplify(tol_terra, preserve_topology=True)
        outros = [projetar(g.intersection(recorte_ll)) for k, g in paises.items() if k != "620" and g.intersects(recorte_ll)]
        terra_outros = ops.unary_union(outros).intersection(recorte).simplify(tol_terra, preserve_topology=True) if outros else Polygon()
        # As fronteiras terrestres: o contorno de cada país dentro da terra (sem a costa)
        costa = ops.unary_union([paises[k] for k in paises]).boundary
        fronteiras = []
        for k, g in paises.items():
            if not g.intersects(recorte_ll):
                continue
            linha = g.boundary.intersection(recorte_ll).difference(costa.buffer(0.004))
            if not linha.is_empty:
                fronteiras.append(projetar(linha).simplify(tol_terra))
        d_fronteiras = ""
        for linha in fronteiras:
            for parte in getattr(linha, "geoms", [linha]):
                pts = list(getattr(parte, "coords", []))
                if len(pts) >= 2:
                    d_fronteiras += "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts)
        mar = []
        for metros, geoms in camadas.items():
            g = ops.unary_union([x.intersection(recorte_ll) for x in geoms if x.intersects(recorte_ll)])
            g = projetar(g).intersection(recorte).simplify(tol_mar, preserve_topology=True)
            # Sem as manchas e os buracos minúsculos (ruído da batimetria a esta escala)
            g = MultiPolygon([Polygon(q.exterior, [h for h in q.interiors if Polygon(h).area >= MIN_AREA]) for q in poligonos(g) if q.area >= MIN_AREA])
            mar.append({"m": metros, "d": caminho(g)})
        zw, zs, ze, zn = z["zona"]
        zx0, zy1 = proj(zw, zs)
        zx1, zy0 = proj(ze, zn)
        lugares = []
        for nome_l, lat, lon, raio, principal in LUGARES:
            if w < lon < e and s < lat < n:
                x, y = proj(lon, lat)
                lugares.append({"nome": nome_l, "x": round(x, 1), "y": round(y, 1), "r": round(raio * S, 1), **({"principal": True} if principal else {})})
        nomes = [{"nome": t, "x": round(proj(lon, lat)[0], 1), "y": round(proj(lon, lat)[1], 1)} for t, lat, lon in NOMES[nome]]
        saida[nome] = {
            "zona": [round(zx0, 1), round(zy0, 1), round(zx1 - zx0, 1), round(zy1 - zy0, 1)],
            "recorte": [round(x0, 1), round(y0, 1), round(x1 - x0, 1), round(y1 - y0, 1)],
            "mar": mar,
            "terraPortugal": caminho(terra_pt),
            "terraOutros": caminho(terra_outros),
            "fronteiras": d_fronteiras,
            "lugares": lugares,
            "nomes": nomes,
        }
        tamanho = sum(len(c["d"]) for c in mar) + len(saida[nome]["terraPortugal"]) + len(saida[nome]["terraOutros"]) + len(d_fronteiras)
        print(nome, f"{tamanho / 1024:.0f} KB", file=sys.stderr)

    zonas = {k: {"zona": v["zona"], "recorte": v["recorte"]} for k, v in saida.items()}
    desenho = {k: {c: v[c] for c in ("mar", "terraPortugal", "terraOutros", "fronteiras", "lugares", "nomes")} for k, v in saida.items()}
    leve = AQUI.parent / "lib" / "zonasSismos.ts"
    leve.write_text(
        "/**\n"
        " * As zonas dos mapas dos sismos (o continente e a Madeira, e os Açores, como o IPMA as separa) e a projeção de\n"
        " * Mercator comum aos dois mapas. O desenho, mais pesado, está em lib/mapaSismos.ts. Gerado por\n"
        " * scripts/mapa-sismos.py (não se recalcula na compilação).\n"
        " */\n\n"
        "export type Caixa = [number, number, number, number];\n"
        "export type ZonaSismos = \"continente\" | \"acores\";\n"
        "/** zona: a zona do IPMA no desenho (x, y, largura, altura); recorte: até onde há desenho à volta dela. */\n"
        f"export const ZONAS_SISMOS: Record<ZonaSismos, {{ zona: Caixa; recorte: Caixa }}> = {json.dumps(zonas, separators=(',', ':'))};\n\n"
        f"const LON0 = {LON0};\nconst S = {S!r};\nconst Y1 = {ym(LAT1)!r};\n\n"
        "/** Latitude e longitude → posição no desenho (a mesma projeção nos dois mapas). */\n"
        "export function pontoSismo(lat: number, lon: number): [number, number] {\n"
        "  const y = (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));\n"
        "  return [(lon - LON0) * S, (Y1 - y) * S];\n"
        "}\n\n"
        "/** A posição de um meridiano e de um paralelo no desenho (para a quadrícula). */\n"
        "export const xDaLongitude = (lon: number) => (lon - LON0) * S;\n"
        "export const yDaLatitude = (lat: number) => pontoSismo(lat, LON0)[1];\n",
        encoding="utf-8",
    )
    destino = AQUI.parent / "lib" / "mapaSismos.ts"
    destino.write_text(
        "/**\n"
        " * O desenho dos mapas dos sismos (página Meteorologia): terra e profundidade do mar, Natural Earth 1:10 milhões\n"
        " * (domínio público), na projeção de lib/zonasSismos.ts. Gerado por scripts/mapa-sismos.py (não se recalcula na\n"
        " * compilação). Carrega-se no navegador só quando a secção dos sismos aparece.\n"
        " */\n"
        "import type { ZonaSismos } from \"./zonasSismos\";\n\n"
        "export interface DesenhoSismos {\n"
        "  /** Faixas de profundidade, da menos funda para a mais funda (a partir de m metros). */\n  mar: { m: number; d: string }[];\n"
        "  terraPortugal: string;\n  terraOutros: string;\n  fronteiras: string;\n"
        "  /** Nomes que aparecem à medida que se aproxima (r: espaço à volta, no desenho). */\n"
        "  lugares: { nome: string; x: number; y: number; r: number; principal?: boolean }[];\n"
        "  /** Nomes de países e do oceano, sempre à vista. */\n  nomes: { nome: string; x: number; y: number }[];\n}\n\n"
        f"export const DESENHO_SISMOS: Record<ZonaSismos, DesenhoSismos> = {json.dumps(desenho, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    print(leve, f"{leve.stat().st_size / 1024:.1f} KB", file=sys.stderr)
    print(destino, f"{destino.stat().st_size / 1024:.0f} KB", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
