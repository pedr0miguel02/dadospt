"""Gera web/lib/formasPaises.ts: o desenho de cada Estado-membro da UE para a página de cada país.

Fronteiras: Natural Earth 1:10 milhões (domínio público), no ficheiro countries-10m.json do pacote
world-atlas. Cada país é desenhado numa projeção azimutal de áreas iguais centrada nele próprio, sem os
territórios fora da Europa (ex.: a Guiana Francesa). Os arquipélagos longe do continente (Açores, Madeira,
Canárias) vão em caixas à parte, cada uma com a sua escala. Chipre aparece como uma só ilha.

Correr uma vez (não faz parte da compilação):
    python3 -I scripts/formas-paises.py /caminho/para/countries-10m.json
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

UE = {
    "040": "AT", "056": "BE", "100": "BG", "191": "HR", "196": "CY", "203": "CZ", "208": "DK", "233": "EE", "246": "FI",
    "250": "FR", "276": "DE", "300": "EL", "348": "HU", "372": "IE", "380": "IT", "428": "LV", "440": "LT", "442": "LU",
    "470": "MT", "528": "NL", "616": "PL", "620": "PT", "642": "RO", "703": "SK", "705": "SI", "724": "ES", "752": "SE",
}
NOMES_ILHAS = {"PT": {"Açores": (-28.0, 38.5), "Madeira": (-16.9, 32.8)}, "ES": {"Canárias": (-15.6, 28.3)}}
LARGURA = 600.0


def arcos(topo):
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    res = []
    for arco in topo["arcs"]:
        x = y = 0
        pts = []
        for dx, dy in arco:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        res.append(pts)
    return res


def anel(indices, todos):
    pts = []
    for i in indices:
        a = todos[i] if i >= 0 else list(reversed(todos[~i]))
        pts.extend(a if not pts else a[1:])
    return pts


def poligonos(geom, todos):
    if geom["type"] == "Polygon":
        return [[anel(r, todos) for r in geom["arcs"]]]
    if geom["type"] == "MultiPolygon":
        return [[anel(r, todos) for r in p] for p in geom["arcs"]]
    return []


def area(r):
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]))) / 2


def centro(r):
    xs = [p[0] for p in r]
    ys = [p[1] for p in r]
    return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2


def laea(lon0, lat0):
    l0, f0 = math.radians(lon0), math.radians(lat0)

    def proj(p):
        l, f = math.radians(p[0]), math.radians(p[1])
        k = math.sqrt(2 / (1 + math.sin(f0) * math.sin(f) + math.cos(f0) * math.cos(f) * math.cos(l - l0)))
        return (k * math.cos(f) * math.sin(l - l0), -k * (math.cos(f0) * math.sin(f) - math.sin(f0) * math.cos(f) * math.cos(l - l0)))

    return proj


def simplificar(pts, tol):
    """Douglas-Peucker (iterativo). Um anel fechado divide-se primeiro no ponto mais afastado do início."""
    if len(pts) < 4:
        return pts
    if pts[0] == pts[-1]:
        m = max(range(len(pts)), key=lambda i: math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]))
        if 0 < m < len(pts) - 1:
            return simplificar(pts[: m + 1], tol)[:-1] + simplificar(pts[m:], tol)
    manter = [False] * len(pts)
    manter[0] = manter[-1] = True
    pilha = [(0, len(pts) - 1)]
    while pilha:
        a, b = pilha.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        n = math.hypot(dx, dy) or 1e-12
        maior, k = -1.0, -1
        for i in range(a + 1, b):
            x0, y0 = pts[i]
            d = abs(dy * x0 - dx * y0 + x2 * y1 - y2 * x1) / n
            if d > maior:
                maior, k = d, i
        if maior > tol and k > 0:
            manter[k] = True
            pilha += [(a, k), (k, b)]
    return [p for p, m in zip(pts, manter) if m]


def caminho(aneis, transf):
    partes = []
    for r in aneis:
        q = [transf(p) for p in r]
        if len(q) < 3:
            continue
        txt = "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in q) + "Z"
        partes.append(txt)
    return "".join(partes)


def desenhar(aneis_lonlat, largura, altura_max):
    """Projeta, simplifica e encaixa numa caixa; devolve (largura, altura, d)."""
    todos = [p for r in aneis_lonlat for p in r]
    lon0 = (min(p[0] for p in todos) + max(p[0] for p in todos)) / 2
    lat0 = (min(p[1] for p in todos) + max(p[1] for p in todos)) / 2
    proj = laea(lon0, lat0)
    proj_aneis = [[proj(p) for p in r] for r in aneis_lonlat]
    xs = [p[0] for r in proj_aneis for p in r]
    ys = [p[1] for r in proj_aneis for p in r]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    escala = min(largura / w, altura_max / h)
    tol = 0.35 / escala  # cerca de um terço de píxel no desenho final
    simpl = [simplificar(r, tol) for r in proj_aneis]
    x0, y0 = min(xs), min(ys)
    d = caminho(simpl, lambda p: ((p[0] - x0) * escala, (p[1] - y0) * escala))
    return round(w * escala, 1), round(h * escala, 1), d


def main(fonte: str) -> None:
    topo = json.loads(Path(fonte).read_text(encoding="utf-8"))
    todos = arcos(topo)
    geoms = topo["objects"]["countries"]["geometries"]
    saida = {}
    for codnum, cod in UE.items():
        pols = [p for g in geoms if g.get("id") == codnum for p in poligonos(g, todos)]
        if cod == "CY":  # a ilha inteira, como no mapa da Europa
            pols += [p for g in geoms if "cyprus" in (g.get("properties", {}).get("name", "").lower()) and g.get("id") != codnum for p in poligonos(g, todos)]
        # Só a Europa (com os Açores, a Madeira e as Canárias); sem os buracos interiores
        exteriores = [p[0] for p in pols if -32 <= centro(p[0])[0] <= 45 and 27 <= centro(p[0])[1] <= 72]
        total = sum(area(r) for r in exteriores)
        exteriores = [r for r in exteriores if area(r) > total * 2e-5 or cod == "MT"]
        maior = max(exteriores, key=area)
        xs = [p[0] for p in maior]
        ys = [p[1] for p in maior]
        caixa = (min(xs) - 3, min(ys) - 3, max(xs) + 3, max(ys) + 3)
        perto = lambda r: caixa[0] <= centro(r)[0] <= caixa[2] and caixa[1] <= centro(r)[1] <= caixa[3]  # noqa: E731
        principal = [r for r in exteriores if perto(r)]
        # Alargar a caixa com o que já entrou (ex.: Bornholm, a Córsega)
        for _ in range(3):
            xs = [p[0] for r in principal for p in r]
            ys = [p[1] for r in principal for p in r]
            caixa = (min(xs) - 3, min(ys) - 3, max(xs) + 3, max(ys) + 3)
            principal = [r for r in exteriores if perto(r)]
        longe = [r for r in exteriores if r not in principal]
        w, h, d = desenhar(principal, LARGURA, 560)
        ilhas = []
        for nome, (lo, la) in NOMES_ILHAS.get(cod, {}).items():
            grupo = [r for r in longe if abs(centro(r)[0] - lo) < 5 and abs(centro(r)[1] - la) < 4]
            if grupo:
                iw, ih, idd = desenhar(grupo, 150, 90)
                ilhas.append({"nome": nome, "largura": iw, "altura": ih, "d": idd})
        sobra = [r for r in longe if not any(abs(centro(r)[0] - lo) < 5 and abs(centro(r)[1] - la) < 4 for lo, la in NOMES_ILHAS.get(cod, {}).values())]
        if sobra:
            print(f"{cod}: {len(sobra)} polígonos longe do continente ficaram de fora", file=sys.stderr)
        saida[cod] = {"largura": w, "altura": h, "d": d, "ilhas": ilhas}
        print(cod, w, h, len(d), [(i["nome"], len(i["d"])) for i in ilhas], file=sys.stderr)
    destino = Path(__file__).resolve().parents[1] / "lib" / "formasPaises.ts"
    corpo = ",\n".join(f'  {k}: {json.dumps(v, ensure_ascii=False)}' for k, v in sorted(saida.items()))
    destino.write_text(
        "/**\n * O desenho de cada Estado-membro da UE (página de cada país). Fronteiras: Natural Earth 1:10 milhões\n"
        " * (domínio público, pacote world-atlas), numa projeção azimutal de áreas iguais centrada em cada país.\n"
        " * Os Açores, a Madeira e as Canárias vão em caixas à parte, com escala própria. Gerado por\n"
        " * scripts/formas-paises.py (não se recalcula na compilação).\n */\n\n"
        "export interface Ilhas { nome: string; largura: number; altura: number; d: string }\n"
        "export interface FormaPais { largura: number; altura: number; d: string; ilhas: Ilhas[] }\n\n"
        "/** Por código do Eurostat (a Grécia é EL). */\n"
        f"export const FORMAS_PAISES: Record<string, FormaPais> = {{\n{corpo},\n}};\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main(sys.argv[1])
