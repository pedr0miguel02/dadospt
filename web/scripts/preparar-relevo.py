"""O relevo de Portugal (página /relevo). Corre-se à mão: as altitudes não mudam.

    python3 web/scripts/preparar-relevo.py --pasta /tmp/terreno      (precisa de rasterio, shapely, pyproj e numpy)

Sai: data/relevo/relevo.json (cortes, percentagens, concelhos e serras), data/relevo/grelha.json (o continente em quadrados de 750 metros e os
nomes dos cumes) e data/relevo/blocos.json (cada concelho e cada ilha em três dimensões). Fontes em terreno.py. As altitudes máximas das ilhas dos
Açores são as do Serviço Regional de Estatística dos Açores; a da Madeira, da Direção Regional de Estatística da Madeira; as do Gerês e de
Montesinho, cujos cumes não têm cota na altimetria de 1:50 000, do Turismo de Portugal.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer
from rasterio.features import rasterize, shapes
from shapely.geometry import mapping, shape
from shapely.ops import unary_union

from terreno import CONTINENTE, DADOS, MADEIRA, Cotas, Terreno, caminho, codificar, cume, gravar

SEM_COTA = {"1706": [1545, "Nevosa", 7944, 238364, 2], "0402": [1486, "Montesinho", 109722, 258881, 2]}  # Montalegre e Bragança
# (serra, vértice ou cume, x, y, altitude quando não há cota)
SERRAS = [
    ("Montesinho", "Montesinho", 109722, 258881, 1486), ("Peneda e Soajo", "Pedrada", -13171, 251112, None), ("Larouco", "Larouco", 34270, 245740, None),
    ("Gerês", "Nevosa", 7944, 238364, 1545), ("Nogueira", "Nogueira", 106280, 228300, None), ("Cabreira", "Cabreira", 7480, 218800, None),
    ("Bornes", "Bornes", 94100, 196600, None), ("Alvão", None, 30868, 188135, None), ("Marão", "Marão", 20628, 175505, None), ("Montemuro", "Montemuro", 12256, 145001, None),
    ("Caramulo", "Caramulo", -5840, 97600, None), ("Estrela", "Torre", 44213, 72707, None), ("Malcata", "Moura", 97509, 68266, None), ("Açor", "São Pedro de Açor", 26820, 60780, None),
    ("Lousã", "Trevim", -3930, 46780, None), ("Gardunha", "Gardunha", 51876, 45960, None), ("Sicó", "Sicó", -34780, 28020, None), ("Aire", "Aire", -43285, -14563, None),
    ("São Mamede", "São Mamede", 66632, -39102, None), ("Montejunto", "Montejunto", -79113, -54542, None), ("Sintra", "Cruz Alta", -109337, -97651, None), ("Ossa", "Ossa", 47680, -102900, None),
    ("Arrábida", "Formosinho", -75694, -131471, None), ("Monchique", "Fóia", -41000, -260900, None), ("Caldeirão", "Pelados", 15180, -262000, None),
]
ILHAS = [
    ("corvo", "Corvo", "EPSG:5014", (-31.14, 39.66, -31.07, 39.74), 718, "Morro dos Homens"), ("flores", "Flores", "EPSG:5014", (-31.29, 39.36, -31.11, 39.53), 914, "Morro Alto"),
    ("faial", "Faial", "EPSG:5015", (-28.85, 38.50, -28.59, 38.65), 1043, "Cabeço Gordo"), ("pico", "Pico", "EPSG:5015", (-28.555, 38.37, -28.02, 38.57), 2351, "Ponta do Pico"),
    ("sao-jorge", "São Jorge", "EPSG:5015", (-28.33, 38.52, -27.74, 38.76), 1053, "Pico da Esperança"), ("graciosa", "Graciosa", "EPSG:5015", (-28.08, 39.0, -27.93, 39.11), 402, "Caldeira"),
    ("terceira", "Terceira", "EPSG:5015", (-27.39, 38.62, -27.03, 38.81), 1021, "Serra de Santa Bárbara"), ("sao-miguel", "São Miguel", "EPSG:5015", (-25.87, 37.69, -25.12, 37.92), 1103, "Pico da Vara"),
    ("santa-maria", "Santa Maria", "EPSG:5015", (-25.2, 36.91, -24.99, 37.03), 587, "Pico Alto"), ("madeira", "Madeira", MADEIRA, (-17.28, 32.62, -16.64, 32.89), 1862, "Pico Ruivo"),
    ("porto-santo", "Porto Santo", MADEIRA, (-16.43, 32.99, -16.27, 33.13), None, None),
]


def ilha(t: Terreno, crs: str, caixa) -> object:
    """A ilha: a maior mancha de terra dentro da caixa."""
    tr = Transformer.from_crs("EPSG:4326", crs, always_xy=True).transform
    x, y = zip(*(tr(a, b) for a in (caixa[0], caixa[2]) for b in (caixa[1], caixa[3])))
    x0, y1 = min(x), max(y)
    w, h = int((max(x) - x0) / 90) + 1, int((y1 - min(y)) / 90) + 1
    a, tf = t.grelha(crs, x0, y1, 90, w, h)
    m = [shape(g) for g, v in shapes((a > 0.5).astype("uint8"), transform=tf) if v]
    return max(m, key=lambda g: g.area).buffer(120).buffer(-120)


def silhueta(t: Terreno, terra, x: float, y: float, oficial: float | None, meio=13_000, largo=9000, passo=250) -> list[int]:
    """O perfil da serra visto de sul: a altitude máxima de cada faixa norte-sul, só do lado de cá da fronteira. O cume fica com a altitude oficial."""
    n, m = int(2 * meio / passo), int(2 * largo / passo)
    a, tf = t.grelha(CONTINENTE, x - meio, y + largo, passo, n, m)
    p = (a * rasterize([(mapping(terra), 1)], out_shape=(m, n), transform=tf, fill=0, dtype="uint8")).max(axis=0)
    if oficial and p.max() > 0:
        c = int(np.argmax(p[n // 2 - 6:n // 2 + 6])) + n // 2 - 6
        extra = oficial - p[c]
        p = p + extra * np.exp(-((np.arange(n) - c) / 5) ** 2)
    return [int(round(float(v))) for v in p]


def main(pasta: Path) -> None:
    t = Terreno(pasta)
    conc = t.concelhos()
    cotas = Cotas(t.cotas())
    terra = unary_union([g.buffer(5) for _, _, g in conc])

    # O continente a 100 metros: as contas
    x0, y1, w, h = -130_000, 280_000, 2930, 5850
    a, tf = t.grelha(CONTINENTE, x0, y1, 100, w, h)
    ids = rasterize([(mapping(g), k + 1) for k, (_, _, g) in enumerate(conc)], out_shape=(h, w), transform=tf, fill=0, dtype="int16")
    v = a[ids > 0]
    hipso = [round(float((v > x).mean() * 100), 2) for x in range(0, 2000, 10)]

    # Os cortes do desenho de abertura: um de 5 em 5 quilómetros, com pontos de 1 em 1, em dezenas de metros
    linhas = []
    for yy in range(275_500, -300_000, -5000):
        r = int((y1 - yy) / 100)
        if r < 5 or r + 5 >= h:
            continue
        m, e = a[r - 5:r + 5].mean(axis=0), ids[r] > 0
        c = [int((-128_000 + x * 1000 - x0) / 100) for x in range(290)]
        l = [int(round(m[k:k + 10].mean() / 10)) if e[k:k + 10].mean() > 0.5 else -1 for k in c]
        i = [n for n, z in enumerate(l) if z >= 0]
        if i:
            linhas.append([round(yy / 1000, 1), i[0], l[i[0]:i[-1] + 1]])

    concelhos, blocos = [], {}
    for k, (cod, nome, g) in enumerate(conc):
        z = a[ids == k + 1]
        concelhos.append([cod, SEM_COTA.get(cod) or cume(cotas, t, g), int(z.min()), int(round(z.mean())), round(float((z > 700).mean() * 100))])
        blocos[cod] = t.bloco(g, CONTINENTE, 96)

    # Os cumes com nome que dominam a vizinhança: são os que aparecem nos cortes
    cumes: list = []
    for p in sorted((p for p in cotas.n if p[0] >= 150), key=lambda p: -p[0]):
        raio = 3500 if p[0] > 400 else 6000
        if all((p[2] - o[2]) ** 2 + (p[3] - o[3]) ** 2 > raio**2 for o in cumes):
            cumes.append(p)
    lista = [[round(p[0]), cotas.nome(p[2], p[3]), round(p[2] / 1000, 2), round(p[3] / 1000, 2)] for p in cumes]
    lista += [[1545, "Nevosa", 7.94, 238.36], [1486, "Montesinho", 109.72, 258.88]]
    lista = [["Torre" if c[1] == "Estrela" and c[0] > 1900 else c[1], c[0], c[2], c[3]] for c in lista if c[1]]

    serras = []
    for nome, ponto, x, y, alt in SERRAS:
        p = cotas.mais_alto(shapely.Point(x, y).buffer(600)) if alt is None else (alt, "", x, y)
        serras.append({"nome": nome, "cume": ponto, "h": round(p[0]), "x": round(p[2] / 1000, 1), "y": round(p[3] / 1000, 1), "p": silhueta(t, terra, p[2], p[3], p[0])})
    ilhas = []
    for cod, nome, crs, caixa, alt, ponto in ILHAS:
        g = ilha(t, crs, caixa)
        blocos[cod] = t.bloco(g, crs, 96)
        x, y = g.centroid.x, g.centroid.y
        meio = max(13_000, (g.bounds[2] - g.bounds[0]) / 2 + 1500)
        n = int(2 * meio / 250)
        z, _ = t.grelha(crs, x - meio, y + 25_000, 250, n, 200)
        m = rasterize([(mapping(g.buffer(200)), 1)], out_shape=(200, n), transform=_, fill=0, dtype="uint8")
        q = (z * m).max(axis=0)
        if alt:
            c = int(q.argmax())
            q = q + (alt - q[c]) * np.exp(-((np.arange(n) - c) / 4) ** 2)
        b = g.bounds
        ilhas.append({"id": cod, "nome": nome, "cume": ponto, "h": alt or int(round(float(q.max()) / 5) * 5), "modelo": alt is None, "km2": round(g.area / 1e6), "p": [int(round(float(k))) for k in q],
                      "d": caminho(g, 150), "caixa": [round(b[0] / 1000, 2), round(-b[3] / 1000, 2), round(b[2] / 1000, 2), round(-b[1] / 1000, 2)]})
        print(nome, round(g.area / 1e6), blocos[cod]["max"], alt)

    gx0, gy1, c = -128_000, 278_000, 750
    gw, gh = 387, 774
    g, tf = t.grelha(CONTINENTE, gx0, gy1, c, gw, gh)
    dentro = rasterize([(mapping(terra), 1)], out_shape=(gh, gw), transform=tf, fill=0, dtype="uint8") > 0
    gravar(DADOS / "relevo" / "grelha.json", codificar(g, dentro, 4) | {"c": c, "x0": gx0 / 1000, "y1": gy1 / 1000, "cumes": lista})
    gravar(DADOS / "relevo" / "blocos.json", blocos)
    gravar(DADOS / "relevo" / "relevo.json", {"linhas": linhas, "hipso": hipso, "media": round(float(v.mean())), "concelhos": concelhos, "serras": serras, "ilhas": ilhas,
                                            "contorno": caminho(terra, 350, 1, 2e6), "area": round(terra.area / 1e6)})


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--pasta", type=Path, required=True)
    main(p.parse_args().pasta)
