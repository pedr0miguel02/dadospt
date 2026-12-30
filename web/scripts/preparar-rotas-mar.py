"""As rotas dos navios na página /navios: quantas vezes foi atravessado cada quilómetro quadrado de mar, por tipo de navio.

Fonte: Agência Europeia da Segurança Marítima (EMSA), «Route Density Map», publicado na EMODnet Human Activities (CC BY 4.0). A EMSA refaz o percurso de
cada navio a partir das posições AIS e conta as vezes que os percursos atravessam cada quadrado de uma grelha europeia de 1 km de lado.

Saída:
  web/public/dados/navios/rotas/<ano>-<tipo>.webp: a grelha passada para a projeção do mapa, em tons de cinzento, com a escala logarítmica log(1 + n) / log(1 + TETO);
  data/mar/rotas-navios.json: o ano, os cantos da imagem e os quadrados mais atravessados em cada sítio, lidos na grelha original.

A EMSA junta um ano novo em cada mês de janeiro ou fevereiro. Uso (precisa de rasterio e pyproj; os ficheiros ficam na pasta indicada):

    python web/scripts/preparar-rotas-mar.py --ano 2025 --pasta /tmp/rotas
"""
import argparse
import json
import math
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.warp import Resampling, reproject

WEB = Path(__file__).resolve().parents[1]
ROBO = {"User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"}
SERVICO = "https://ows.emodnet-humanactivities.eu/wcs"
"""A chave de cada tipo no site e a da EMSA."""
TIPOS = {"tudo": "all", "carga": "01", "pesca": "02", "passageiros": "03", "tanque": "04", "outros": "05"}
TETO = 20_000
"""Oeste, sul, este, norte do que se mostra: a zona económica exclusiva portuguesa e o que a rodeia."""
CAIXA = (-35.5, 26.5, -5.5, 45.8)
PIXEL = 1_250.0
"""Sítios onde se procura o quadrado mais atravessado: tipo, oeste, sul, este, norte."""
SITIOS = {
    "travessia-tejo": ("passageiros", -9.18, 38.67, -9.05, 38.75), "travessia-sado": ("passageiros", -8.95, 38.45, -8.83, 38.55),
    "roca": ("tanque", -10.6, 38.5, -9.7, 39.0), "vicente": ("carga", -9.7, 36.5, -9.0, 37.0), "matosinhos": ("pesca", -8.8, 41.1, -8.65, 41.25),
    "canal-faial": ("passageiros", -28.65, 38.5, -28.5, 38.58), "funchal": ("passageiros", -16.95, 32.6, -16.85, 32.66), "ponta-delgada": ("carga", -25.75, 37.68, -25.55, 37.76),
}


def baixar(tipo: str, ano: int, f: Path) -> None:
    q = [("service", "WCS"), ("request", "GetCoverage"), ("version", "2.0.1"), ("coverageId", f"emodnet__routedensity_{tipo}avg"), ("format", "image/tiff"),
         ("subset", f'time("{ano}-01-01T00:00:00.000Z")'), ("subset", "X(-4000000,-600000)"), ("subset", "Y(2980000,5800000)"), ("outputCrs", "http://www.opengis.net/def/crs/EPSG/0/3035")]
    with urllib.request.urlopen(urllib.request.Request(f"{SERVICO}?{urllib.parse.urlencode(q)}", headers=ROBO), timeout=300) as r:
        dados = r.read()
    if dados[:4] not in (b"II*\0", b"MM\0*"):
        raise SystemExit(f"{tipo}: a resposta não é uma imagem: {dados[:300]!r}")
    f.write_bytes(dados)


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--ano", type=int, required=True)
    a.add_argument("--pasta", type=Path, required=True)
    o = a.parse_args()
    o.pasta.mkdir(parents=True, exist_ok=True)
    grelhas, base = {}, None
    for nome, codigo in TIPOS.items():
        f = o.pasta / f"{o.ano}-{nome}.tif"
        if not f.exists():
            baixar(codigo, o.ano, f)
        with rasterio.open(f) as r:
            g = r.read(1).astype("int64")
            if r.crs.to_epsg() != 3035 or (r.transform.a, r.transform.e) != (1000.0, -1000.0) or (base and base != (r.transform, g.shape)):
                raise SystemExit(f"{nome}: a grelha não é a de 1 km da EMSA")
            base = (r.transform, g.shape)
        grelhas[nome] = np.where(g > 0, g, 0)
    soma = sum(g for k, g in grelhas.items() if k != "tudo")
    if not np.array_equal(soma, grelhas["tudo"]):
        raise SystemExit("os tipos somados não dão o total")

    R = 6378137.0
    mx, my = (lambda lon: math.radians(lon) * R), (lambda lat: math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * R)
    x0, x1, y0, y1 = mx(CAIXA[0]), mx(CAIXA[2]), my(CAIXA[1]), my(CAIXA[3])
    w, h = round((x1 - x0) / PIXEL), round((y1 - y0) / PIXEL)
    destino = rasterio.transform.from_bounds(x0, y0, x1, y1, w, h)
    pasta = WEB / "public" / "dados" / "navios" / "rotas"
    pasta.mkdir(parents=True, exist_ok=True)
    for nome, g in grelhas.items():
        v = np.zeros((h, w), dtype="float32")
        reproject((np.log1p(g) / math.log(1 + TETO)).astype("float32"), v, src_transform=base[0], src_crs="EPSG:3035", dst_transform=destino, dst_crs="EPSG:3857", resampling=Resampling.bilinear)
        f = pasta / f"{o.ano}-{nome}.webp"
        Image.fromarray((v * 255).clip(0, 255).round().astype("uint8")).save(f, quality=66, method=6)
        print(f"{f.name}: {w}×{h}, {f.stat().st_size // 1024} KB, máximo {g.max()}")

    para, volta = Transformer.from_crs(4326, 3035, always_xy=True), Transformer.from_crs(3035, 4326, always_xy=True)
    t, picos = base[0], {}
    lin, col = np.indices(base[1])
    for sitio, (tipo, oe, su, es, no) in SITIOS.items():
        cx, cy = para.transform([oe, es, oe, es], [su, su, no, no])
        i0, i1, j0, j1 = int((min(cx) - t.c) / 1000), int((max(cx) - t.c) / 1000) + 1, int((t.f - max(cy)) / 1000), int((t.f - min(cy)) / 1000) + 1
        lon, lat = volta.transform(t.c + (col[j0:j1, i0:i1] + 0.5) * 1000, t.f - (lin[j0:j1, i0:i1] + 0.5) * 1000)
        g = np.where((lon >= oe) & (lon <= es) & (lat >= su) & (lat <= no), grelhas[tipo][j0:j1, i0:i1], -1)
        j, i = np.unravel_index(g.argmax(), g.shape)
        picos[sitio] = {"tipo": tipo, "n": int(g[j, i]), "todos": int(grelhas["tudo"][j0 + j, i0 + i]), "lon": round(float(lon[j, i]), 3), "lat": round(float(lat[j, i]), 3)}
        print(sitio, picos[sitio])
    (WEB.parent / "data" / "mar" / "rotas-navios.json").write_text(json.dumps({"ano": o.ano, "teto": TETO, "caixa": CAIXA, "picos": picos}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
