"""Gera web/lib/mapasPaises.ts: o mapa de cada Estado-membro da UE na sua região (página de cada país).

Cada mapa mostra o país, os vizinhos (com o nome dos que se veem bem), o mar, uma quadrícula de meridianos e
paralelos e a capital. Também guarda a escala de cada mapa, para se poder sobrepor Portugal à mesma escala.

Fontes (domínio público):
  - fronteiras: Natural Earth 1:10 milhões, no ficheiro countries-10m.json do pacote world-atlas;
  - capitais: Natural Earth, ne_10m_populated_places_simple (as «Admin-0 capital»).

Projeção azimutal de áreas iguais centrada em cada país (as áreas comparam-se entre mapas). Chipre aparece
como uma só ilha, como no mapa da Europa. Os Açores, a Madeira e as Canárias ficam nas caixas de formasPaises.ts.

Correr uma vez (não faz parte da compilação):
    python3 -I scripts/mapas-paises.py /caminho/countries-10m.json /caminho/ne_10m_populated_places_simple.geojson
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
ISO3 = {
    "AT": "AUT", "BE": "BEL", "BG": "BGR", "HR": "HRV", "CY": "CYP", "CZ": "CZE", "DK": "DNK", "EE": "EST", "FI": "FIN",
    "FR": "FRA", "DE": "DEU", "EL": "GRC", "HU": "HUN", "IE": "IRL", "IT": "ITA", "LV": "LVA", "LT": "LTU", "LU": "LUX",
    "MT": "MLT", "NL": "NLD", "PL": "POL", "PT": "PRT", "RO": "ROU", "SK": "SVK", "SI": "SVN", "ES": "ESP", "SE": "SWE",
}
NOMES_UE = {
    "AT": "Áustria", "BE": "Bélgica", "BG": "Bulgária", "HR": "Croácia", "CY": "Chipre", "CZ": "Chéquia", "DK": "Dinamarca",
    "EE": "Estónia", "FI": "Finlândia", "FR": "França", "DE": "Alemanha", "EL": "Grécia", "HU": "Hungria", "IE": "Irlanda",
    "IT": "Itália", "LV": "Letónia", "LT": "Lituânia", "LU": "Luxemburgo", "MT": "Malta", "NL": "Países Baixos",
    "PL": "Polónia", "PT": "Portugal", "RO": "Roménia", "SK": "Eslováquia", "SI": "Eslovénia", "ES": "Espanha", "SE": "Suécia",
}
# Vizinhos fora da UE (código ISO numérico do world-atlas; o Kosovo não tem código e vai pelo nome)
NOMES_FORA = {
    "826": "Reino Unido", "578": "Noruega", "756": "Suíça", "438": "Listenstaine", "492": "Mónaco", "020": "Andorra",
    "674": "São Marinho", "688": "Sérvia", "070": "Bósnia e Herzegovina", "499": "Montenegro", "008": "Albânia",
    "807": "Macedónia do Norte", "498": "Moldávia", "804": "Ucrânia", "112": "Bielorrússia", "643": "Rússia",
    "792": "Turquia", "504": "Marrocos", "012": "Argélia", "788": "Tunísia", "434": "Líbia", "352": "Islândia",
    "760": "Síria", "422": "Líbano", "376": "Israel", "818": "Egito", "400": "Jordânia", "268": "Geórgia",
    "Kosovo": "Kosovo",
}
CHIPRE_TAMBEM = ("cyprus", "akrotiri", "dhekelia")
LARGURA, ALTURA = 600.0, 450.0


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


def centroide(r):
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
        f = x1 * y2 - x2 * y1
        a += f
        cx += (x1 + x2) * f
        cy += (y1 + y2) * f
    if abs(a) < 1e-12:
        xs = [p[0] for p in r]
        ys = [p[1] for p in r]
        return sum(xs) / len(xs), sum(ys) / len(ys)
    return cx / (3 * a), cy / (3 * a)


def centro_caixa(r):
    xs = [p[0] for p in r]
    ys = [p[1] for p in r]
    return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2


def laea(lon0, lat0):
    l0, f0 = math.radians(lon0), math.radians(lat0)

    def proj(p):
        l, f = math.radians(p[0]), math.radians(p[1])
        c = 1 + math.sin(f0) * math.sin(f) + math.cos(f0) * math.cos(f) * math.cos(l - l0)
        k = math.sqrt(2 / max(c, 1e-9))
        return (k * math.cos(f) * math.sin(l - l0), -k * (math.cos(f0) * math.sin(f) - math.sin(f0) * math.cos(f) * math.cos(l - l0)))

    return proj


def simplificar(pts, tol):
    if len(pts) < 4:
        return pts
    manter = [False] * len(pts)
    manter[0] = manter[-1] = True
    pilha = [(0, len(pts) - 1)]
    while pilha:
        a, b = pilha.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        n = math.hypot(dx, dy)
        maior, k = -1.0, -1
        for i in range(a + 1, b):
            x0, y0 = pts[i]
            d = abs(dy * x0 - dx * y0 + x2 * y1 - y2 * x1) / n if n > 1e-12 else math.hypot(x0 - x1, y0 - y1)
            if d > maior:
                maior, k = d, i
        if maior > tol and k > 0:
            manter[k] = True
            pilha += [(a, k), (k, b)]
    return [p for p, m in zip(pts, manter) if m]


def recortar(r, x0, y0, x1, y1):
    """Sutherland–Hodgman num retângulo (polígonos; as arestas novas ficam fora da área visível)."""
    def corta(pts, dentro, cruza):
        if not pts:
            return pts
        res = []
        for i, p in enumerate(pts):
            q = pts[i - 1]
            if dentro(p):
                if not dentro(q):
                    res.append(cruza(q, p))
                res.append(p)
            elif dentro(q):
                res.append(cruza(q, p))
        return res

    def ix(x):
        return lambda a, b: (x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]))

    def iy(y):
        return lambda a, b: (a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y)

    pts = r
    pts = corta(pts, lambda p: p[0] >= x0, ix(x0))
    pts = corta(pts, lambda p: p[0] <= x1, ix(x1))
    pts = corta(pts, lambda p: p[1] >= y0, iy(y0))
    pts = corta(pts, lambda p: p[1] <= y1, iy(y1))
    return pts


def dentro(pt, r):
    x, y = pt
    res = False
    for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            res = not res
    return res


def dist_borda(pt, r):
    x, y = pt
    melhor = 1e9
    for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
        dx, dy = x2 - x1, y2 - y1
        t = max(0.0, min(1.0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy or 1e-12)))
        melhor = min(melhor, math.hypot(x - x1 - t * dx, y - y1 - t * dy))
    return melhor


def lugar_rotulo(r, largura_txt):
    """O ponto da parte visível mais afastado das bordas (e das margens do mapa), numa grelha; o rótulo é largo,
    por isso conta mais a distância na horizontal."""
    xs = [p[0] for p in r]
    ys = [p[1] for p in r]
    melhor, ponto = 0.0, None
    for i in range(1, 30):
        for j in range(1, 30):
            q = (min(xs) + (max(xs) - min(xs)) * i / 30, min(ys) + (max(ys) - min(ys)) * j / 30)
            if not (largura_txt / 2 + 6 < q[0] < LARGURA - largura_txt / 2 - 6 and 16 < q[1] < ALTURA - 10):
                continue
            if not all(dentro((q[0] + dx, q[1] + dy), r) for dx in (-largura_txt / 2, 0, largura_txt / 2) for dy in (-5, 3)):
                continue
            # distância à borda, vista nas duas pontas do texto e no meio
            d = min(dist_borda((q[0] + dx, q[1]), r) for dx in (-largura_txt / 2, 0, largura_txt / 2))
            if d > melhor:
                melhor, ponto = d, q
    return ponto if melhor >= 7 else None


def d_de(aneis):
    partes = []
    for q in aneis:
        if len(q) < 3:
            continue
        partes.append("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in q) + "Z")
    return "".join(partes)


def main(fonte: str, fonte_capitais: str) -> None:
    topo = json.loads(Path(fonte).read_text(encoding="utf-8"))
    todos = arcos(topo)
    geoms = topo["objects"]["countries"]["geometries"]
    lugares = json.loads(Path(fonte_capitais).read_text(encoding="utf-8"))["features"]
    capitais = {}
    for f in lugares:
        p = f["properties"]
        if p.get("featurecla") == "Admin-0 capital":
            capitais.setdefault(p["adm0_a3"], (p["longitude"], p["latitude"]))

    # Todos os países (com Chipre inteiro), já em polígonos lon/lat, só exteriores
    paises: dict[str, dict] = {}
    for g in geoms:
        nome_en = g.get("properties", {}).get("name", "")
        chave = g.get("id") or nome_en
        if any(c in nome_en.lower() for c in CHIPRE_TAMBEM):
            chave = "196"
        alvo = paises.setdefault(chave, {"aneis": [], "nome_en": nome_en})
        alvo["aneis"] += [p[0] for p in poligonos(g, todos)]

    # Portugal continental (para sobrepor à mesma escala): na sua própria projeção, em unidades da esfera
    pt_aneis = [r for r in paises["620"]["aneis"] if -10 <= centro_caixa(r)[0] <= -6 and 36 <= centro_caixa(r)[1] <= 42.5]
    proj_pt = laea(-8.0, 39.6)
    pt_proj = [[proj_pt(p) for p in r] for r in pt_aneis]
    cx_pt = sum(p[0] for r in pt_proj for p in r) / sum(len(r) for r in pt_proj)
    cy_pt = sum(p[1] for r in pt_proj for p in r) / sum(len(r) for r in pt_proj)

    saida = {}
    for codnum, cod in UE.items():
        aneis = paises[codnum]["aneis"]
        exteriores = [r for r in aneis if -32 <= centro_caixa(r)[0] <= 45 and 27 <= centro_caixa(r)[1] <= 72]
        maior = max(exteriores, key=area)
        xs = [p[0] for p in maior]
        ys = [p[1] for p in maior]
        caixa = (min(xs) - 3, min(ys) - 3, max(xs) + 3, max(ys) + 3)

        def perto(r, c=caixa):
            x, y = centro_caixa(r)
            return c[0] <= x <= c[2] and c[1] <= y <= c[3]

        principal = [r for r in exteriores if perto(r)]
        for _i in range(3):
            xs = [p[0] for r in principal for p in r]
            ys = [p[1] for r in principal for p in r]
            caixa = (min(xs) - 3, min(ys) - 3, max(xs) + 3, max(ys) + 3)
            principal = [r for r in exteriores if perto(r, caixa)]
        lon0 = (min(xs) + max(xs)) / 2
        lat0 = (min(ys) + max(ys)) / 2
        proj = laea(lon0, lat0)
        pp = [[proj(p) for p in r] for r in principal]
        px = [p[0] for r in pp for p in r]
        py = [p[1] for r in pp for p in r]
        w, h = max(px) - min(px), max(py) - min(py)
        # Folga à volta do país: maior nos países pequenos, para se verem os vizinhos
        folga = 0.22 if max(w, h) > 0.12 else 0.45 if max(w, h) > 0.03 else 1.2
        w2, h2 = w * (1 + 2 * folga), h * (1 + 2 * folga)
        # Um mínimo de cerca de 320 km de largura, para os países pequenos (Malta, Luxemburgo) terem vizinhos à vista
        if w2 < 0.05:
            h2, w2 = h2 * 0.05 / w2, 0.05
        if w2 / h2 < LARGURA / ALTURA:
            w2 = h2 * LARGURA / ALTURA
        else:
            h2 = w2 * ALTURA / LARGURA
        mx, my = (max(px) + min(px)) / 2, (max(py) + min(py)) / 2
        x0, y0 = mx - w2 / 2, my - h2 / 2
        escala = LARGURA / w2
        tol = 0.6 / escala
        margem = 6 / escala
        caixa_proj = (x0 - margem, y0 - margem, x0 + w2 + margem, y0 + h2 + margem)

        def para_ecra(p, x0=x0, y0=y0, escala=escala):
            return ((p[0] - x0) * escala, (p[1] - y0) * escala)

        vizinhos = []
        pais_d = ""
        for chave, info in paises.items():
            visiveis = []
            for r in info["aneis"]:
                # só o hemisfério à volta (a projeção azimutal desfaz-se do outro lado)
                lo, la = centro_caixa(r)
                if abs(lo - lon0) > 60 and chave != "643":
                    continue
                q = [proj(p) for p in r if abs(p[0] - lon0) < 80]
                if len(q) < 3:
                    continue
                qx = [p[0] for p in q]
                qy = [p[1] for p in q]
                if max(qx) < caixa_proj[0] or min(qx) > caixa_proj[2] or max(qy) < caixa_proj[1] or min(qy) > caixa_proj[3]:
                    continue
                if chave == codnum and r not in principal:
                    continue  # as ilhas longe (Açores, Madeira, Canárias) vão nas caixas à parte
                q = simplificar(q + [q[0]], tol)[:-1]
                q = recortar(q, *caixa_proj)
                if len(q) >= 3 and area(q) * escala * escala > 0.6:
                    visiveis.append(q)
            if not visiveis:
                continue
            ecra = [[para_ecra(p) for p in q] for q in visiveis]
            d = d_de(ecra)
            if chave == codnum:
                pais_d = d
                continue
            cod_ue = UE.get(chave)
            nome = NOMES_UE.get(cod_ue) if cod_ue else NOMES_FORA.get(chave) or NOMES_FORA.get(info["nome_en"])
            # Rótulo: no centro da maior parte visível, se essa parte for grande o bastante e estiver dentro
            rotulo = None
            parte = max(ecra, key=area)
            if nome and area(parte) > 1500:
                q = lugar_rotulo(parte, len(nome) * 6.2)
                if q:
                    rotulo = [round(q[0], 1), round(q[1] + 4, 1)]
            vizinhos.append({"ue": bool(cod_ue), "nome": nome, "d": d, "rotulo": rotulo})

        # Quadrícula: de 1, 2 ou 5 graus, conforme o tamanho
        span = max(w2, h2) * 57.3
        passo = 1 if span < 8 else 2 if span < 18 else 5
        linhas = []
        lo_min, lo_max = math.floor((lon0 - 40) / passo) * passo, math.ceil((lon0 + 40) / passo) * passo
        la_min, la_max = max(20, math.floor((lat0 - 25) / passo) * passo), min(80, math.ceil((lat0 + 25) / passo) * passo)
        for lo in range(int(lo_min), int(lo_max) + 1, passo):
            pts = [para_ecra(proj((lo, la / 4))) for la in range(int(la_min * 4), int(la_max * 4) + 1)]
            pts = [p for p in pts if -50 < p[0] < LARGURA + 50 and -50 < p[1] < ALTURA + 50]
            if len(pts) > 1:
                linhas.append("M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in pts))
        for la in range(int(la_min), int(la_max) + 1, passo):
            pts = [para_ecra(proj((lo / 4, la))) for lo in range(int(lo_min * 4), int(lo_max * 4) + 1)]
            pts = [p for p in pts if -50 < p[0] < LARGURA + 50 and -50 < p[1] < ALTURA + 50]
            if len(pts) > 1:
                linhas.append("M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in pts))

        cap = capitais.get(ISO3[cod])
        if cod == "NL":
            cap = next(((f["properties"]["longitude"], f["properties"]["latitude"]) for f in lugares
                        if f["properties"].get("adm0_a3") == "NLD" and f["properties"]["name"] == "Amsterdam"), cap)
        capital = [round(v, 1) for v in para_ecra(proj(cap))] if cap else None

        # Centro do país no ecrã (onde se sobrepõe Portugal) e escala para Portugal (unidades da esfera -> px)
        centro = [round((min(px) + max(px)) / 2 * escala - x0 * escala, 1), round((min(py) + max(py)) / 2 * escala - y0 * escala, 1)]
        ex = [para_ecra(p) for r in pp for p in r]
        caixa_pais = [round(min(p[0] for p in ex), 1), round(min(p[1] for p in ex), 1), round(max(p[0] for p in ex), 1), round(max(p[1] for p in ex), 1)]
        saida[cod] = {
            "pais": pais_d,
            "caixa": caixa_pais,
            "vizinhos": sorted(vizinhos, key=lambda v: (v["ue"], v["nome"] or "")),
            "quadricula": "".join(linhas),
            "capital": capital,
            "centro": centro,
            "escala": round(escala, 3),
        }
        tam = len(json.dumps(saida[cod]))
        print(cod, f"{tam / 1024:.0f} KB", len(vizinhos), "vizinhos", "passo", passo, file=sys.stderr)

    tol_pt = 0.0006
    pt_x = [(x - cx_pt) * 1000 for r in pt_proj for x, _y in r]
    pt_y = [(y - cy_pt) * 1000 for r in pt_proj for _x, y in r]
    caixa_pt = [round(min(pt_x), 2), round(min(pt_y), 2), round(max(pt_x), 2), round(max(pt_y), 2)]
    destino = Path(__file__).resolve().parents[1] / "lib" / "mapasPaises.ts"
    corpo = ",\n".join(f"  {k}: {json.dumps(v, ensure_ascii=False)}" for k, v in sorted(saida.items()))
    # Portugal em unidades da esfera (raio 1), centrado no meio: com escala = px por unidade, fica à mesma escala do mapa
    pt_pts = []
    for r in pt_proj:
        q = simplificar(r + [r[0]], tol_pt)[:-1]
        pt_pts.append("M" + "L".join(f"{(x - cx_pt) * 1000:.2f} {(y - cy_pt) * 1000:.2f}" for x, y in q) + "Z")
    destino.write_text(
        "/**\n * O mapa de cada Estado-membro da UE na sua região (página de cada país): o país, os vizinhos, a quadrícula\n"
        " * e a capital, num desenho de 600 × 450. Fronteiras e capitais: Natural Earth (domínio público), projeção\n"
        " * azimutal de áreas iguais centrada em cada país. Gerado por scripts/mapas-paises.py (não se recalcula na compilação).\n */\n"
        'import "server-only";\n\n'
        "export const MAPA_LARGURA = 600;\nexport const MAPA_ALTURA = 450;\n\n"
        "export interface Vizinho { ue: boolean; nome: string | null; d: string; rotulo: [number, number] | null }\n"
        f"export const PORTUGAL_CAIXA = {json.dumps(caixa_pt)} as const;\n\n"
        "export interface MapaPais { pais: string; caixa: [number, number, number, number]; vizinhos: Vizinho[]; quadricula: string; capital: [number, number] | null; centro: [number, number]; escala: number }\n\n"
        "/** Portugal continental à escala 1:1000 da esfera unitária, centrado em (0, 0): multiplicar por escala / 1000. */\n"
        f'export const PORTUGAL_ESCALA = "{"".join(pt_pts)}";\n\n'
        "/** Por código do Eurostat (a Grécia é EL). */\n"
        f"export const MAPAS_PAISES: Record<string, MapaPais> = {{\n{corpo},\n}};\n",
        encoding="utf-8",
    )
    print("total", f"{destino.stat().st_size / 1024:.0f} KB", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
