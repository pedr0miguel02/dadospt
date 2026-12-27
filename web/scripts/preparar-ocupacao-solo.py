"""Prepara a página /ocupacao-do-solo a partir da Carta de Uso e Ocupação do Solo (COS) da Direção-Geral do Território.

    python scripts/preparar-ocupacao-solo.py PASTA

A COS desenha Portugal continental em polígonos, cada um com uma classe de quatro níveis. Há duas séries, que a DGT avisa que não se
comparam entre si: a série 1 (1995, 2007, 2010, 2015 e 2018) e a série 2 (2018 e 2025, com regras novas). Este ficheiro:

1. descarrega cada edição (0,6 a 0,9 GB) e passa-a a uma grelha de 20 metros, uma classe por quadrado, conferindo a área de cada classe
   com a que a DGT escreve no ficheiro (a diferença tem de ser inferior a 0,1 % ou 150 hectares);
2. cruza a grelha com os concelhos da Carta Administrativa Oficial (CAOP) e soma os hectares de cada classe em cada concelho;
3. cruza a primeira e a última edição de cada série, para saber que classe havia antes em cada lugar;
4. faz as imagens dos mapas: o continente em quadrados de 240 metros e cada concelho em quadrados de 60 metros, com a classe que ocupa
   mais área em cada quadrado. Nas imagens, o tom de cinzento é o número da classe (classe x 16); numa edição que não é a de referência
   da série, 240 quer dizer «igual à de referência», o que as torna muito mais pequenas.

A COS sai de anos a anos: corre-se à mão quando a DGT publica uma edição nova. Precisa de rasterio, pyogrio, shapely, opencv e pillow.
Saídas: data/ocupacao-solo.json (o país) e web/public/solo/ (as imagens e os concelhos).
"""

from __future__ import annotations

import json
import sqlite3
import subprocess
import sys
import zipfile
from pathlib import Path

import cv2
import numpy as np
import pyogrio
import rasterio
import shapely
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin

RAIZ = Path(__file__).resolve().parents[2]
SAIDA, IMAGENS = RAIZ / "data" / "ocupacao-solo.json", RAIZ / "web" / "public" / "solo"
BASE = "https://geo2.dgterritorio.gov.pt/"
AGENTE = "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"
SERIES = {
    "s1": {"1995": "cos/S1/COS1995/COS1995v2-S1-gpkg.zip", "2007": "cos/S1/COS2007/COS2007v3-S1-gpkg.zip", "2010": "cos/S1/COS2010/COS2010v2-S1-gpkg.zip", "2015": "cos/S1/COS2015/COS2015v2-S1-gpkg.zip", "2018": "cos/S1/COS2018/COS2018v2-S1-gpkg.zip"},
    "s2": {"2018": "cos/S2/COS2018/COS2018v4-S2-gpkg.zip", "2025": "cos/S2/COS2025/COS2025v1-S2-gpkg.zip"},
}
CAOP = "caop/CAOP_Continente_2025-gpkg.zip"
X0, Y1, R = -145000, 277000, 20
W, H = (163000 - X0) // R, (Y1 + 327000) // R
T = from_origin(X0, Y1, R, R)
HA = R * R / 1e4
PAIS, CONCELHO = 12, 3  # quadrados de 20 m por ponto do mapa: 240 m e 60 m
IGUAL = 15


def buscar(pasta: Path, caminho: str) -> Path:
    z = pasta / Path(caminho).name
    if not z.exists():
        subprocess.run(["curl", "-sf", "--retry", "3", "-A", AGENTE, "-o", str(z), BASE + caminho], check=True)
    with zipfile.ZipFile(z) as f:
        nome = next(n for n in f.namelist() if n.endswith(".gpkg"))
        f.extract(nome, pasta)
    return pasta / nome


def grelha(pasta: Path, serie: str, ano: str) -> tuple[np.ndarray, list]:
    """A edição em quadrados de 20 metros e a lista das classes: [nível 1, nome, código, nome, hectares na DGT, polígonos]."""
    tif, lista = pasta / f"{serie}_{ano}.tif", pasta / f"{serie}_{ano}.json"
    if tif.exists() and lista.exists():
        with rasterio.open(tif) as d:
            return d.read(1), json.loads(lista.read_text(encoding="utf-8"))
    f = buscar(pasta, SERIES[serie][ano])
    camada = next(c[0] for c in pyogrio.list_layers(f) if c[1])
    b = sqlite3.connect(f)
    cols = [r[1] for r in b.execute(f'pragma table_info("{camada}")')]
    col = lambda fim: next(c for c in cols if c.lower().endswith(fim))  # noqa: E731
    n1c, n1l, n4c, n4l, area = col("n1_c"), col("n1_l"), col("n4_c"), col("n4_l"), next(c for c in cols if c.lower().startswith("area"))
    cl = [list(r) for r in b.execute(f'select "{n1c}","{n1l}","{n4c}","{n4l}",sum("{area}"),count(*) from "{camada}" group by 3 order by 3')]
    b.close()
    ids = {r[2]: i + 1 for i, r in enumerate(cl)}
    g, n = np.zeros((H, W), np.uint8), pyogrio.read_info(f, layer=camada)["features"]
    for s in range(0, n, 40000):
        _, _, geo, v = pyogrio.raw.read(f, layer=camada, columns=[n4c], skip_features=s, max_features=40000)
        rasterize(zip(shapely.from_wkb(geo), [ids[x] for x in v[0]]), out=g, transform=T)
    f.unlink()
    with rasterio.open(tif, "w", driver="GTiff", width=W, height=H, count=1, dtype="uint8", crs="EPSG:3763", transform=T, compress="deflate", tiled=True) as d:
        d.write(g, 1)
    lista.write_text(json.dumps(cl, ensure_ascii=False), encoding="utf-8")
    return g, cl


def faixas(k: int = 1):
    """As linhas da grelha em faixas (são 465 milhões de quadrados: de uma vez, não cabem na memória)."""
    n = 1200 // k * k
    return (slice(y, min(y + n, H)) for y in range(0, H, n))


def nivel1(g: np.ndarray, cl: list, conc: np.ndarray) -> np.ndarray:
    """A classe de nível 1 de cada quadrado, com zero fora dos concelhos."""
    lut = np.zeros(256, np.uint8)
    lut[1 : len(cl) + 1] = [int(r[0]) for r in cl]
    n1 = cv2.LUT(g, lut)
    for f in faixas():
        n1[f][conc[f] == 0] = 0
    return n1


def contar(a: np.ndarray, b: np.ndarray, na: int, nb: int) -> np.ndarray:
    """Hectares de cada par de valores de duas grelhas."""
    t = np.zeros(na * nb, np.int64)
    for f in faixas():
        t += np.bincount((a[f].astype(np.uint32) * nb + b[f]).ravel(), minlength=na * nb)
    return t.reshape(na, nb) * HA


def conferir(g: np.ndarray, cl: list, qual: str) -> None:
    a = sum(np.bincount(g[f].ravel(), minlength=256) for f in faixas()) * HA
    for i, r in enumerate(cl):
        if abs(a[i + 1] - r[4]) > max(150, r[4] * 0.001):
            raise ValueError(f"{qual}: {r[3]} tem {a[i + 1]:.0f} ha na grelha e {r[4]:.0f} ha na DGT")


def concelhos(pasta: Path) -> tuple[np.ndarray, list, np.ndarray]:
    f = buscar(pasta, CAOP)
    _, _, geo, v = pyogrio.raw.read(f, layer="cont_municipios", columns=["dtmn", "municipio", "area_ha"])
    geo = shapely.from_wkb(geo)
    g = rasterize(zip(geo, range(1, len(geo) + 1)), out_shape=(H, W), transform=T, dtype="uint16", fill=0)
    return g, [[str(c), n, round(float(a), 1)] for c, n, a in zip(*v)], geo


def maioria(n1: np.ndarray, k: int) -> np.ndarray:
    """A classe de nível 1 com mais área em cada quadrado de k x k (0 onde mais de metade fica fora de Portugal)."""
    if n1.shape[0] > 6000:
        return np.vstack([maioria(n1[f], k) for f in faixas(k) if n1[f].shape[0] >= k])
    h, w = n1.shape[0] // k, n1.shape[1] // k
    n1 = n1[: h * k, : w * k]
    melhor, qual = np.zeros((h, w), np.float32), np.zeros((h, w), np.uint8)
    fora = cv2.resize((n1 == 0).astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
    for c in range(1, 10):
        p = cv2.resize((n1 == c).astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
        m = p > melhor
        melhor[m], qual[m] = p[m], c
    qual[fora > 0.5] = 0
    return qual


def gravar(g: np.ndarray, f: Path) -> int:
    im = Image.fromarray(g, "P")
    im.putpalette([v for i in range(16) for v in (i * 16,) * 3])
    f.parent.mkdir(parents=True, exist_ok=True)
    im.save(f, bits=4, optimize=True)
    return f.stat().st_size


def contornos(lista: list, geo: np.ndarray, valores: list) -> None:
    """Os concelhos para o mapa da página: [código, contorno, canto da imagem de 60 m, série 1, série 2], nas unidades do mapa (240 m)."""
    m = R * PAIS
    def caminho(g) -> str:
        t = ""
        for p in shapely.get_parts(g):
            for a in [p.exterior, *p.interiors]:
                xy = np.round((shapely.get_coordinates(a)[:-1] - [X0, Y1]) / [m, -m], 1)
                if len(xy) > 2:
                    t += "M" + "L".join(f"{x:g} {y:g}" for x, y in xy) + "Z"
        return t
    simples = shapely.coverage_simplify(geo, 800)
    fora = []
    for k, (cod, _, area) in enumerate(lista):
        x0, y0, x1, y1 = shapely.bounds(geo[k])
        a, b = int((x0 - X0) // R) // CONCELHO * CONCELHO, int((Y1 - y1) // R) // CONCELHO * CONCELHO
        c, d = -(-(int((x1 - X0) // R) + 1) // CONCELHO) * CONCELHO, -(-(int((Y1 - y0) // R) + 1) // CONCELHO) * CONCELHO
        fora.append([cod, caminho(simples[k]), [round(v / PAIS, 2) for v in (a, b, c - a, d - b)], area, *valores[k]])
    dist = [caminho(shapely.coverage_union_all([g for g, (c, *_) in zip(simples, lista) if c[:2] == x])) for x in sorted({c[:2] for c, *_ in lista})]
    (IMAGENS / "concelhos.json").write_text(json.dumps({"concelhos": fora, "distritos": "".join(dist)}, separators=(",", ":")), encoding="utf-8")


def main() -> None:
    pasta = Path(sys.argv[1])
    conc, lista, geo = concelhos(pasta)
    limites = shapely.bounds(geo)
    nomes: dict[str, str] = {}
    fora: dict = {"fonte": "Direção-Geral do Território, Carta de Uso e Ocupação do Solo", "series": {}}
    por: dict[tuple[str, str], np.ndarray] = {}
    tamanho = 0
    for s, edicoes in SERIES.items():
        ref = list(edicoes)[-1]
        g, cl = grelha(pasta, s, ref)
        n1r = nivel1(g, cl, conc)
        del g
        pais_r = maioria(n1r, PAIS)
        det: dict[int, list[np.ndarray]] = {}
        serie = {"anos": list(edicoes), "referencia": ref, "classes": {}, "total": {}, "detalhe": {}}
        for ano in edicoes:
            g, cl = grelha(pasta, s, ano)
            conferir(g, cl, f"{s} {ano}")
            n1 = nivel1(g, cl, conc)
            h = contar(conc, g, len(lista) + 1, 256)
            del g
            for r in cl:
                nomes[f"{s}.{r[2]}"] = r[3]
                serie["classes"][r[0]] = r[1]
            m = np.zeros((len(lista) + 1, 10))
            for i, r in enumerate(cl):
                m[:, int(r[0])] += h[:, i + 1]
            por[(s, ano)] = m
            serie["total"][ano] = [round(v) for v in m[1:].sum(0)[1:]]
            serie["detalhe"][ano] = {r[2]: round(h[1:, i + 1].sum()) for i, r in enumerate(cl)}
            p = maioria(n1, PAIS)
            tamanho += gravar(p if ano == ref else np.where((p == pais_r), IGUAL, p).astype(np.uint8), IMAGENS / f"{s}-{ano}.png")
            if ano == list(edicoes)[0]:
                x = contar(n1, n1r, 16, 16)
                serie["mudou"] = [[round(v) for v in l[1:10]] for l in x[1:10]]
            for k, (x0, y0, x1, y1) in enumerate(limites):
                a, b, c, d = int((x0 - X0) // R), int((Y1 - y1) // R), int((x1 - X0) // R) + 1, int((Y1 - y0) // R) + 1
                a, b = a // CONCELHO * CONCELHO, b // CONCELHO * CONCELHO
                c, d = -(-c // CONCELHO) * CONCELHO, -(-d // CONCELHO) * CONCELHO
                rec = lambda q: maioria(np.where(conc[b:d, a:c] == k + 1, q[b:d, a:c], 0).astype(np.uint8), CONCELHO)  # noqa: E731
                q, qr = rec(n1), rec(n1r)
                det.setdefault(k, []).append(q if ano == ref else np.where(q == qr, IGUAL, q).astype(np.uint8))
            print(s, ano, serie["total"][ano], flush=True)
        for k, l in det.items():
            # As edições de cada série vão na mesma imagem, umas por baixo das outras
            tamanho += gravar(np.vstack(l), IMAGENS / "c" / f"{lista[k][0]}-{s}.png")
        fora["series"][s] = serie
    contornos(lista, geo, [[[[round(v) for v in por[(s, a)][k + 1][1:]] for a in SERIES[s]] for s in SERIES] for k in range(len(lista))])
    fora["nomes"] = nomes
    fora["mapa"] = {"largura": W // PAIS, "altura": H // PAIS, "metros": R * PAIS, "x0": X0, "y1": Y1}
    SAIDA.write_text(json.dumps(fora, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Ocupação do solo: {len(lista)} concelhos, {tamanho / 1e6:.1f} MB de imagens, {SAIDA.stat().st_size / 1e3:.0f} kB de dados.")


if __name__ == "__main__":
    main()
