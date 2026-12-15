"""Gera web/lib/rotulosConcelhos.ts: onde pôr o nome de cada concelho quando se aproxima um mapa.

Para cada concelho, o ponto mais afastado das suas fronteiras (o centro do maior círculo que cabe lá dentro) e o
raio desse círculo, que diz quanto espaço há para o nome. Os pontos ficam em dois desenhos:
- o dos mapas por concelho (lib/mapaConcelhos.ts, Mercator, com os Açores e a Madeira em caixas);
- o dos mapas de pontos do continente (lib/mapaTempo.ts, longitude encolhida pelo cosseno da latitude). A passagem
  de um para o outro faz-se pela latitude e pela longitude, com a Mercator do primeiro ajustada às pontas do
  continente nos dois desenhos (o erro fica abaixo de um quilómetro, à escala destes mapas).

Também marca as capitais de distrito (o concelho com o nome do distrito), que aparecem primeiro.
    python3 -I scripts/rotulos-concelhos.py
"""

from __future__ import annotations

import json
import math
import re
from pathlib import Path

from shapely.geometry import Polygon
from shapely.ops import polylabel, unary_union

LIB = Path(__file__).resolve().parent.parent / "lib"


def formas(ficheiro: str) -> list[tuple[str, str, str]]:
    texto = (LIB / ficheiro).read_text(encoding="utf-8")
    return re.findall(r'\{ codigo: "(\d+)", nome: "([^"]+)",(?: nomeCurto: "[^"]*",)? d: "([^"]+)"', texto)


def aneis(d: str) -> list[list[tuple[float, float]]]:
    out = []
    for parte in re.findall(r"M[^MZ]+Z?", d):
        nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", parte)]
        pts = list(zip(nums[0::2], nums[1::2]))
        if len(pts) >= 3:
            out.append(pts)
    return out


def geometria(d: str):
    # Os aneis de um caminho com fillRule evenodd: buracos são aneis dentro de outros
    pols = [Polygon(r).buffer(0) for r in aneis(d)]
    pols.sort(key=lambda p: -p.area)
    g = None
    for p in pols:
        if g is None:
            g = p
        elif g.contains(p.representative_point()):
            g = g.difference(p)
        else:
            g = g.union(p)
    return g


def rotulo(g) -> tuple[float, float, float]:
    """Centro e raio do maior círculo dentro da maior parte do concelho."""
    partes = list(g.geoms) if g.geom_type == "MultiPolygon" else [g]
    maior = max(partes, key=lambda p: p.area)
    c = polylabel(maior, tolerance=0.05)
    return c.x, c.y, maior.exterior.distance(c) if not maior.interiors else min(r.distance(c) for r in [maior.exterior, *maior.interiors])


def main() -> None:
    # Desenho dos mapas de pontos (equiretangular com o cosseno da latitude média)
    tempo = (LIB / "mapaTempo.ts").read_text(encoding="utf-8")
    m = re.search(r'"continente": \{"d": "([^"]+)", "proj": (\{[^}]+\})', tempo)
    d_tempo, proj = m.group(1), json.loads(m.group(2))

    def tempo_para_geo(x: float, y: float) -> tuple[float, float]:
        return proj["lon0"] + (x - proj["dx"]) / (proj["k"] * proj["escala"]), proj["lat1"] - (y - proj["dy"]) / proj["escala"]

    def geo_para_tempo(lon: float, lat: float) -> tuple[float, float]:
        return proj["dx"] + (lon - proj["lon0"]) * proj["k"] * proj["escala"], proj["dy"] + (proj["lat1"] - lat) * proj["escala"]

    pts = [p for r in aneis(d_tempo) for p in r]
    geo = [tempo_para_geo(x, y) for x, y in pts]
    lon0, lon1 = min(p[0] for p in geo), max(p[0] for p in geo)
    lat0, lat1 = min(p[1] for p in geo), max(p[1] for p in geo)

    # Desenho dos mapas por concelho (Mercator): as pontas do continente, pelos distritos
    distritos = [geometria(d) for cod, _, d in formas("mapaDistritos.ts") if len(cod) == 2 and cod < "20"]
    cont = unary_union(distritos)
    x0, y0, x1, y1 = cont.bounds
    merc = lambda lat: math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))  # noqa: E731
    ax = (x1 - x0) / (lon1 - lon0)
    ay = (y1 - y0) / (merc(lat1) - merc(lat0))
    print(f"Mercator: {ax:.3f} por grau de longitude, {ay * math.pi / 180:.3f} por grau (y); diferença {abs(ax / (ay * math.pi / 180) - 1) * 100:.2f} %")

    def mercator_para_geo(x: float, y: float) -> tuple[float, float]:
        lon = lon0 + (x - x0) / ax
        my = merc(lat1) - (y - y0) / ay
        return lon, math.degrees(2 * math.atan(math.exp(my)) - math.pi / 2)

    escala_tempo = proj["k"] * proj["escala"] / ax  # unidades de mapaTempo por unidade de Mercator (na horizontal)

    nomes_distritos = {cod: nome for cod, nome, _ in formas("mapaDistritos.ts")}
    linhas = []
    for cod, nome, d in formas("mapaConcelhos.ts"):
        g = geometria(d)
        x, y, r = rotulo(g)
        capital = nomes_distritos.get(cod[:2]) == nome
        ilha = cod[:2] in ("31", "32") or "41" <= cod[:2] <= "49"
        if ilha:
            tx = ty = None
        else:
            lon, lat = mercator_para_geo(x, y)
            tx, ty = geo_para_tempo(lon, lat)
        linhas.append((cod, nome, round(x, 1), round(y, 1), round(r, 2), capital, None if tx is None else round(tx, 1), None if ty is None else round(ty, 1)))

    corpo = ",\n".join(
        f'  ["{c}", {json.dumps(n, ensure_ascii=False)}, {x}, {y}, {r}, {1 if cap else 0}, {"null" if tx is None else tx}, {"null" if ty is None else ty}]'
        for c, n, x, y, r, cap, tx, ty in linhas
    )
    (LIB / "rotulosConcelhos.ts").write_text(
        "/**\n"
        " * Onde pôr o nome de cada concelho quando se aproxima um mapa: o ponto mais afastado das fronteiras e o raio\n"
        " * do maior círculo que cabe no concelho (o espaço para o nome). Dois desenhos: o dos mapas por concelho\n"
        " * (lib/mapaConcelhos.ts) e o dos mapas de pontos do continente (lib/mapaTempo.ts; nulo nas ilhas).\n"
        " * Gerado por scripts/rotulos-concelhos.py.\n"
        " */\n\n"
        "/** Código, nome, x e y no mapa por concelho, raio, capital de distrito (1), x e y no mapa de pontos. */\n"
        "export type RotuloConcelho = [string, string, number, number, number, 0 | 1, number | null, number | null];\n\n"
        f"/** Unidades do mapa de pontos por unidade do mapa por concelho (para o raio). */\nexport const ESCALA_TEMPO = {escala_tempo:.4f};\n\n"
        f"export const ROTULOS_CONCELHOS: RotuloConcelho[] = [\n{corpo},\n];\n",
        encoding="utf-8",
    )
    print(f"{len(linhas)} concelhos, {sum(1 for l in linhas if l[5])} capitais de distrito")


if __name__ == "__main__":
    main()
