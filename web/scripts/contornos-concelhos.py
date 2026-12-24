"""Gera o contorno de cada município do Continente (public/contornos/<código>.svg), para os mostrar grandes, um a um.

O mapa dos concelhos (lib/mapaConcelhos.ts) está simplificado para se ver o país inteiro; aumentado, um município pequeno fica
com poucos lados. Estes contornos vêm dos mesmos limites da CAOP 2025, da Direção-Geral do Território (licença CC BY 4.0), pela
API de dados abertos (https://ogcapi.dgterritorio.gov.pt/collections/municipios), com o pormenor certo para o tamanho de cada um.
Os Açores e a Madeira não vêm nessa coleção: para esses, o site usa o desenho do mapa, que nas ilhas já é grande.

Os ilhéus afastados mais de 5 km e com menos de 10 % da área ficam de fora (as Berlengas, em Peniche), para o contorno não encolher.
Corre-se à mão quando sair uma CAOP nova (precisa de shapely; não faz parte da compilação):
    python3 scripts/contornos-concelhos.py /pasta/com/os/geojson
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from shapely import affinity
from shapely.geometry import MultiPolygon, shape

SAIDA = Path(__file__).resolve().parents[1] / "public" / "contornos"
LADO = 400


def contorno(geo) -> str:
    centro = geo.centroid
    plano = affinity.scale(geo, xfact=math.cos(math.radians(centro.y)), yfact=-1, origin=(0, 0))
    partes = sorted(plano.geoms if isinstance(plano, MultiPolygon) else [plano], key=lambda p: -p.area)
    # um grau são 111 km
    partes = [p for p in partes if p is partes[0] or p.area >= 0.1 * partes[0].area or (p.distance(partes[0]) * 111 < 5 and p.area > 0.0004 * partes[0].area)]
    x0, y0, x1, y1 = MultiPolygon(partes).bounds
    escala = LADO / max(x1 - x0, y1 - y0)
    d = []
    for p in partes:
        p = affinity.affine_transform(p, [escala, 0, 0, escala, -x0 * escala, -y0 * escala]).simplify(0.55, preserve_topology=True)
        for anel in [p.exterior, *(i for i in p.interiors if abs(i.length) > 12)]:
            pts = list(anel.coords)[:-1]
            if len(pts) > 2:
                d.append("M" + "L".join(f"{x:.1f} {y:.1f}".replace(".0", "") for x, y in pts) + "Z")
    larg, alt = (x1 - x0) * escala, (y1 - y0) * escala
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {larg:.0f} {alt:.0f}"><path fill-rule="evenodd" d="{"".join(d)}"/></svg>'


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    feitos: dict[str, str] = {}
    for f in sorted(Path(sys.argv[1]).glob("*.json")):
        for x in json.loads(f.read_text())["features"]:
            cod = x["properties"]["dtmn"]
            if cod not in feitos:
                feitos[cod] = contorno(shape(x["geometry"]).buffer(0))
    for cod, svg in feitos.items():
        (SAIDA / f"{cod}.svg").write_text(svg + "\n")
    print(len(feitos), "contornos,", sum(map(len, feitos.values())) // 1024, "KB")


if __name__ == "__main__":
    main()
