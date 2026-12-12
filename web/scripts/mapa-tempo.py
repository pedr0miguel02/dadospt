"""Gera web/lib/mapaTempo.ts: o mapa do painel do tempo (página Meteorologia), com o continente e, em caixas à
esquerda, os Açores e a Madeira. Cada parte tem uma projeção simples (longitude encolhida pelo cosseno da latitude
média), cujos parâmetros vão também no ficheiro, para o navegador pôr cada localidade no sítio certo a partir da
latitude e da longitude do IPMA.

Fronteiras: Natural Earth 1:10 milhões (domínio público), countries-10m.json do pacote world-atlas.
    python3 -I scripts/mapa-tempo.py /caminho/para/countries-10m.json
"""

from __future__ import annotations

import importlib.util
import json
import math
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("fp", AQUI / "formas-paises.py")
fp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fp)

LARGURA, ALTURA = 640, 640
# Caixas (x, y, largura, altura) de cada parte no desenho
CAIXAS = {
    "continente": (300, 20, 320, 600),
    "acores": (10, 40, 270, 150),
    "madeira": (120, 400, 140, 110),
}
LIMITES = {
    "continente": lambda lon, lat: lon > -10 and lat > 36.5,
    "acores": lambda lon, lat: lon < -24,
    "madeira": lambda lon, lat: -18 < lon < -15.5 and 32 < lat < 33.5,
}


def main(fonte: str) -> None:
    topo = json.loads(Path(fonte).read_text(encoding="utf-8"))
    todos = fp.arcos(topo)
    geoms = [g for g in topo["objects"]["countries"]["geometries"] if g.get("id") == "620"]
    aneis = [p[0] for g in geoms for p in fp.poligonos(g, todos)]
    saida = {}
    for parte, teste in LIMITES.items():
        grupo = [r for r in aneis if teste(*fp.centro(r))]
        lons = [x for r in grupo for x, _ in r]
        lats = [y for r in grupo for _, y in r]
        lat0 = (min(lats) + max(lats)) / 2
        k = math.cos(math.radians(lat0))
        w, h = (max(lons) - min(lons)) * k, max(lats) - min(lats)
        cx, cy, cw, ch = CAIXAS[parte]
        escala = min(cw / w, ch / h)
        dx = cx + (cw - w * escala) / 2
        dy = cy + (ch - h * escala) / 2
        proj = {"lon0": min(lons), "lat1": max(lats), "k": k, "escala": escala, "dx": dx, "dy": dy}
        para = lambda p: (proj["dx"] + (p[0] - proj["lon0"]) * k * escala, proj["dy"] + (proj["lat1"] - p[1]) * escala)  # noqa: E731
        tol = 0.25 / escala
        d = ""
        for r in grupo:
            q = fp.simplificar(r, tol)
            if len(q) > 2:
                d += "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in map(para, q)) + "Z"
        saida[parte] = {"d": d, "proj": {k2: round(v, 6) for k2, v in proj.items()}, "caixa": CAIXAS[parte]}
        print(parte, len(d), file=sys.stderr)
    destino = AQUI.parent / "lib" / "mapaTempo.ts"
    destino.write_text(
        "/**\n * Mapa do painel do tempo (página Meteorologia): o continente e, em caixas, os Açores e a Madeira. Fronteiras:\n"
        " * Natural Earth 1:10 milhões (domínio público). Cada parte tem a sua projeção (longitude encolhida pelo cosseno da\n"
        " * latitude média), para pôr as localidades do IPMA no sítio certo. Gerado por scripts/mapa-tempo.py.\n */\n\n"
        f"export const TEMPO_LARGURA = {LARGURA};\nexport const TEMPO_ALTURA = {ALTURA};\n\n"
        "export interface Projecao { lon0: number; lat1: number; k: number; escala: number; dx: number; dy: number }\n"
        "export interface ParteMapa { d: string; proj: Projecao; caixa: [number, number, number, number] }\n\n"
        f"export const MAPA_TEMPO: Record<\"continente\" | \"acores\" | \"madeira\", ParteMapa> = {json.dumps(saida, ensure_ascii=False)};\n\n"
        "/** A parte do mapa de cada região (o código do distrito ou da região autónoma do IPMA). */\n"
        "export const parteDaRegiao = (regiao: string) => (regiao === \"20\" ? \"acores\" : regiao === \"30\" ? \"madeira\" : \"continente\");\n\n"
        "/** Latitude e longitude → posição no desenho. */\n"
        "export function ponto(regiao: string, lat: number, lon: number): [number, number] {\n"
        "  const p = MAPA_TEMPO[parteDaRegiao(regiao)].proj;\n"
        "  return [p.dx + (lon - p.lon0) * p.k * p.escala, p.dy + (p.lat1 - lat) * p.escala];\n"
        "}\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main(sys.argv[1])
