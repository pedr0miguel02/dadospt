"""
O desenho de base do mapa do tempo (página Meteorologia): os países à volta de Portugal, com o Natural Earth 1:10 milhões (domínio
público, pacote world-atlas do npm), os concelhos (a mediana das coordenadas dos serviços públicos de cada um, dados.gov.pt, na falta
delas a dos postos de combustível da DGEG).

Uso: python3 scripts/mapa-meteo.py <pasta com countries-10m.json>   (gera public/mapas/meteo.json; não corre na compilação)
"""
import json
import re
import statistics
import sys
from pathlib import Path

from shapely.geometry import box, shape

WEB = Path(__file__).resolve().parent.parent
DADOS = WEB.parent / "data"
ESCALA = 400  # as coordenadas guardam-se em 1/400 de grau, em diferenças
QUADRO = box(-37, 25, -1, 49)


def topo(caminho: str) -> dict:
    t = json.loads(Path(caminho).read_text())
    (sx, sy), (tx, ty) = t["transform"]["scale"], t["transform"]["translate"]
    arcos = []
    for a in t["arcs"]:
        x = y = 0
        pts = []
        for dx, dy in a:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcos.append(pts)

    def anel(ids):
        out = []
        for i in ids:
            p = arcos[i] if i >= 0 else arcos[~i][::-1]
            out += p if not out else p[1:]
        return out
    res = {}
    for g in t["objects"]["countries"]["geometries"]:
        if not g.get("arcs"):
            continue
        ps = [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]
        polis = [[a for a in map(anel, p) if len(a) > 3] for p in ps]
        res[g["properties"]["name"]] = shape({"type": "MultiPolygon", "coordinates": [p for p in polis if p]}).buffer(0)
    return res


def aneis(geo, tol: float, minimo: float) -> list[list[int]]:
    geo = geo.intersection(QUADRO).simplify(tol)
    out = []
    for p in getattr(geo, "geoms", [geo]):
        if p.is_empty or p.geom_type != "Polygon" or p.area < minimo:
            continue
        for r in [p.exterior, *p.interiors]:
            q = [(round(x * ESCALA), round(y * ESCALA)) for x, y in r.coords]
            fl = [q[0][0], q[0][1]]
            for a, b in zip(q, q[1:]):
                if a != b:
                    fl += [b[0] - a[0], b[1] - a[1]]
            if len(fl) > 7:
                out.append(fl)
    return out


# Os serviços públicos e os postos só têm coordenadas no continente: nas ilhas, a sede de cada concelho
ILHAS = {
    "3101": (32.72, -17.18), "3102": (32.65, -16.98), "3103": (32.65, -16.91), "3104": (32.72, -16.77), "3105": (32.68, -17.1),
    "3106": (32.867, -17.17), "3107": (32.673, -17.063), "3108": (32.688, -16.79), "3109": (32.805, -16.883), "3110": (32.797, -17.044),
    "3201": (33.06, -16.335), "4101": (36.947, -25.147), "4201": (37.745, -25.573), "4202": (37.832, -25.147), "4203": (37.741, -25.668),
    "4204": (37.747, -25.246), "4205": (37.822, -25.52), "4206": (37.716, -25.434), "4301": (38.656, -27.217), "4302": (38.733, -27.066),
    "4401": (39.086, -28.006), "4501": (38.602, -28.01), "4502": (38.682, -28.209), "4601": (38.396, -28.255), "4602": (38.535, -28.527),
    "4603": (38.517, -28.32), "4701": (38.533, -28.63), "4801": (39.379, -31.178), "4802": (39.455, -31.127), "4901": (39.671, -31.11),
}


def lugares() -> list:
    serv = json.loads((DADOS / "autarquias/servicos-publicos.json").read_text())["pontos"]
    post = json.loads((DADOS / "autarquias/combustiveis.json").read_text())["postos"]
    txt = (WEB / "lib/rotulosConcelhos.ts").read_text()
    out = []
    for cod, nome, _x, _y, raio, cap in re.findall(r'\["(\d{4})", "([^"]+)", ([\d.-]+), ([\d.-]+), ([\d.]+), (\d)', txt):
        sede = [p for p in serv if p["c"] == cod and p.get("loc") == nome] or [p for p in serv if p["c"] == cod] or [p for p in post if p["c"] == cod]
        if cod in ILHAS:
            sede = [{"lat": ILHAS[cod][0], "lon": ILHAS[cod][1]}]
        out.append([cod, nome, round(statistics.median(p["lat"] for p in sede), 3), round(statistics.median(p["lon"] for p in sede), 3), int(cap) or int(cod in ("3103", "4203", "4301", "4701"))])
    return out


if __name__ == "__main__":
    paises = topo(sys.argv[1] + "/countries-10m.json")
    pt = paises.pop("Portugal")
    vizinhos = [paises[n] for n in ("Spain", "France", "Morocco", "Algeria", "W. Sahara", "Mauritania", "United Kingdom", "Ireland") if n in paises]
    d = {"escala": ESCALA, "portugal": aneis(pt, 0.002, 0.0004), "outros": [r for g in vizinhos for r in aneis(g, 0.012, 0.004)], "lugares": lugares()}
    f = WEB / "public/mapas/meteo.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    print(f, f.stat().st_size, len(d["portugal"]), len(d["outros"]), len(d["lugares"]))
