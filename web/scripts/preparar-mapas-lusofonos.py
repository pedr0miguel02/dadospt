"""Os mapas dos nove países de língua portuguesa: o relevo de cada um numa imagem e, à parte, os contornos e o lugar das cidades.

    pip install --require-hashes -r web/scripts/requirements-mapas.lock
    python web/scripts/preparar-mapas-lusofonos.py --pasta /uma/pasta/grande

Limites: GISCO (Eurostat), países a 1:1 000 000, 2024 (© EuroGeographics, © FAO das Nações Unidas).
Altitudes: Copernicus GLO-90 (© DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, disponibilizado no âmbito do COPERNICUS pela
União Europeia e pela ESA). Rios, lagos e lugar das cidades: Natural Earth 1:10 000 000, em domínio público.

Cada país fica num quadrado, numa projeção que conserva as áreas (azimutal de Lambert) com o centro nele: assim, dois países desenhados com os
mesmos quilómetros por ponto podem comparar-se. As ilhas que ficavam longe demais vão para uma caixa, à mesma escala do resto.
Escreve web/public/mapas/lusofonia/<país>.webp e data/temas/lusofonia_mapas.json. O terreno não muda: só se volta a correr para mexer no desenho.
"""
from __future__ import annotations

import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
import rasterio
import shapely
from pyproj import Geod, Transformer
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy.ndimage import gaussian_filter
from shapely.geometry import box, shape

from terreno import RAIZ, baixar

GISCO = "https://gisco-services.ec.europa.eu/distribution/v2/countries/geojson/CNTR_RG_01M_2024_4326.geojson"
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_{}.geojson"
LADO = 1500  # pontos de cada imagem

# Cada painel: (oeste, sul, leste, norte) do que entra e, numa caixa, o canto superior esquerdo dela, em partes do quadrado.
PAINEIS: dict[str, list[tuple[tuple[float, float, float, float], tuple[float, float] | None]]] = {
    "BR": [((-75, -35, -34, 6), None)],
    "CV": [((-26, 14, -22, 18), None)],
    "GW": [((-18, 10, -13, 13), None)],
    "PT": [((-10, 36, -6, 43), None), ((-31.4, 39.2, -30.9, 39.9), (0.03, 0.05)), ((-28.95, 38.2, -26.9, 39.2), (0.03, 0.19)), ((-26, 36.8, -24.9, 38), (0.03, 0.42)), ((-17.4, 32.3, -16.2, 33.2), (0.03, 0.66))],
    "ST": [((6.3, -0.1, 6.9, 0.5), None), ((7.2, 1.45, 7.6, 1.8), (0.66, 0.06))],
    "GQ": [((8.2, 0.8, 11.5, 3.9), None), ((5.5, -1.6, 5.8, -1.3), (0.05, 0.68))],
    "AO": [((11, -19, 25, -4), None)],
    "MZ": [((30, -27, 41, -10), None)],
    "TL": [((124, -9.6, 127.5, -8), None)],
}
FOLGA = {"ST": 1.5, "PT": 1.07, "GQ": 1.12, "CV": 1.14, "TL": 1.1, "GW": 1.1}
# Quanto o mapa se afasta do meio, em partes do quadrado, para dar lugar às caixas
DESVIO = {"ST": (-0.12, 0.06), "PT": (0.10, 0)}
# (nome, longitude, latitude, importância: 0 a capital, 1 sempre à vista, 2 só com largura para isso; lado do nome: d, e, c, b ou r, por baixo e para a direita)
CIDADES = {
    "BR": [("Brasília", 0, "d"), ("São Paulo", 1, "e"), ("Rio de Janeiro", 1, "d"), ("Salvador", 1, "d"), ("Fortaleza", 1, "d"), ("Recife", 1, "e"), ("Manaus", 1, "d"), ("Belém", 1, "d"), ("Porto Alegre", 1, "d"), ("Belo Horizonte", 2, "d"), ("Curitiba", 2, "d"), ("Cuiabá", 2, "e"), ("Porto Velho", 2, "d")],
    "CV": [("Praia", 0, "b"), ("Mindelo", 1, "e")],
    "GW": [("Bissau", 0, "b"), ("Bafatá", 1, "b"), ("Gabu", 1, "d"), ("Cacheu", 1, "c"), ("Bolama", 2, "b"), ("Catió", 1, "d"), ("Farim", 2, "d")],
    "PT": [("Lisboa", 0, "d"), ("Porto", 1, "d"), ("Coimbra", 1, "d"), ("Faro", 1, "c"), ("Évora", 1, "d"), ("Braga", 2, "d"), ("Bragança", 2, "e"), ("Guarda", 2, "e"), ("Funchal", 2, "b"), ("Ponta Delgada", 2, "r")],
    "ST": [("São Tomé", 0, "e"), ("Santo António", 1, "e")],
    "GQ": [("Ciudad de la Paz", 0, "b"), ("Malabo", 1, "e"), ("Bata", 1, "e"), ("Mongomo", 1, "e"), ("Evinayong", 2, "b")],
    "AO": [("Luanda", 0, "d"), ("Huambo", 1, "d"), ("Benguela", 1, "b"), ("Lubango", 1, "d"), ("Cabinda", 1, "e"), ("Malanje", 1, "d"), ("Saurimo", 1, "b"), ("Luena", 1, "d"), ("Uíge", 2, "d"), ("Menongue", 2, "d"), ("Moçâmedes", 2, "b"), ("Soyo", 2, "d")],
    "MZ": [("Maputo", 0, "c"), ("Beira", 1, "e"), ("Nampula", 1, "e"), ("Tete", 1, "c"), ("Quelimane", 1, "e"), ("Pemba", 1, "e"), ("Lichinga", 1, "d"), ("Inhambane", 1, "e"), ("Chimoio", 2, "c"), ("Xai-Xai", 2, "c")],
    "TL": [("Díli", 0, "b"), ("Baucau", 1, "b"), ("Suai", 1, "c"), ("Pante Macassar", 1, "b"), ("Lospalos", 1, "b"), ("Maliana", 2, "b")],
}
# O que o Natural Earth não tem, ou tem com outro nome (coordenadas GeoNames, CC BY 4.0)
FALTAM = {"Ciudad de la Paz": (10.8225, 1.5889), "Baucau": (126.4564, -8.4757), "Suai": (125.2550, -9.3129), "Pante Macassar": (124.3710, -9.2030), "Lospalos": (127.0008, -8.5217), "Maliana": (125.2197, -8.9917)}
ILHAS = {"CV": [("Santo Antão", -25.17, 17.07), ("São Vicente", -24.97, 16.84), ("São Nicolau", -24.27, 16.61), ("Sal", -22.93, 16.73), ("Boa Vista", -22.81, 16.10), ("Maio", -23.16, 15.22), ("Santiago", -23.63, 15.08), ("Fogo", -24.38, 14.93), ("Brava", -24.70, 14.85)]}
# As mesmas cores para a mesma altitude em todos os países
TONS = [(0, "#8fbf83"), (150, "#a9cb8a"), (400, "#d3dc9c"), (800, "#ecd99a"), (1200, "#dfb678"), (1700, "#c28e60"), (2300, "#9d6d55"), (3000, "#efe9e4")]


def mudar(f, g):
    return shapely.transform(g, f, interleaved=False)


def cor(h: str) -> np.ndarray:
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], "float32")


def partes(g) -> list:
    return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and not p.is_empty]


def altitudes(pasta: Path, laea: str, ox: float, oy: float, celula: float, w: int, h: int, zona) -> np.ndarray:
    """As altitudes médias num retângulo da projeção, só dos mosaicos de um grau que tocam na zona (em graus)."""
    alvo, fora = from_origin(ox, oy, celula, celula), np.full((h, w), np.nan, "float32")
    b, graus = zona.bounds, []
    for la in range(int(np.floor(b[1])), int(np.floor(b[3])) + 1):
        for lo in range(int(np.floor(b[0])), int(np.floor(b[2])) + 1):
            if zona.intersects(box(lo, la, lo + 1, la + 1)):
                graus.append((la, lo))
    passo = max(1, min(8, int(celula / 180)))

    def ler(p):
        la, lo = p
        n = f"Copernicus_DSM_COG_30_{'N' if la >= 0 else 'S'}{abs(la):02d}_00_{'E' if lo >= 0 else 'W'}{abs(lo):03d}_00_DEM"
        guardado = pasta / f"{n}-p{passo}.npz"
        if not guardado.exists():
            try:
                with rasterio.open(f"/vsicurl/https://copernicus-dem-90m.s3.amazonaws.com/{n}/{n}.tif") as f:
                    a = f.read(1, out_shape=(f.height // passo, f.width // passo), resampling=Resampling.average).astype("float32")
                    lim = np.array(f.bounds)
            except rasterio.errors.RasterioIOError as e:
                if "404" not in str(e):
                    raise
                # Não há mosaico: é só mar
                a, lim = np.zeros((0, 0), "float32"), np.zeros(4)
            np.savez_compressed(guardado, a=a, lim=lim)
        z = np.load(guardado)
        return z["a"], z["lim"]

    with ThreadPoolExecutor(12) as fila:
        for a, lim in fila.map(ler, graus):
            if not a.size:
                continue
            tmp = np.full((h, w), np.nan, "float32")
            de = from_origin(lim[0], lim[3], (lim[2] - lim[0]) / a.shape[1], (lim[3] - lim[1]) / a.shape[0])
            reproject(a, tmp, src_transform=de, src_crs="EPSG:4326", dst_transform=alvo, dst_crs=laea, dst_nodata=np.nan, resampling=Resampling.bilinear)
            fora = np.where(np.isnan(fora), tmp, fora)
    # As costuras entre mosaicos deixam riscos de um ponto sem valor
    vazio = np.isnan(fora)
    cheio = np.where(vazio, 0, fora)
    if vazio.any():
        peso = gaussian_filter((~vazio).astype("float32"), 2)
        cheio = np.where(vazio & (peso > 0.05), gaussian_filter(cheio, 2) / np.maximum(peso, 1e-6), cheio)
    return cheio


def pintar(alt: np.ndarray, celula: float) -> np.ndarray:
    """A cor de cada altitude, com a luz de noroeste. O exagero acerta-se para os montes se lerem tanto no Brasil como em São Tomé."""
    niveis, cores = [t[0] for t in TONS], np.stack([cor(t[1]) for t in TONS])
    base = np.stack([np.interp(alt, niveis, cores[:, i]) for i in range(3)], -1)
    luz = np.zeros(alt.shape, "float32")
    for sigma, peso in ((0.7, 0.62), (3.5, 0.38)):
        gy, gx = np.gradient(gaussian_filter(alt, sigma), celula)
        forte = np.hypot(gx, gy)
        forca = 0.55 / max(np.percentile(forte[alt > 1], 90) if (alt > 1).any() else 1, 1e-6)
        gx, gy = gx * forca, gy * forca
        n = np.sqrt(gx * gx + gy * gy + 1)
        for az, p in ((315, 0.6), (275, 0.2), (355, 0.2)):
            a = np.radians(az)
            luz += peso * p * ((-gx * np.sin(a) + gy * np.cos(a)) * 0.707 + 0.707) / n
    luz = luz / 0.707
    return np.clip(base * np.clip(0.30 + 0.70 * luz, 0.35, 1.22)[..., None], 0, 255)


def mascara(ps: list, para, tam: int) -> np.ndarray:
    m = np.zeros((tam, tam), "uint8")
    for p in ps:
        cv2.fillPoly(m, [np.round(para(np.asarray(p.exterior.coords)) * 256).astype("int32")], 255, cv2.LINE_AA, 8)
        for f in p.interiors:
            cv2.fillPoly(m, [np.round(para(np.asarray(f.coords)) * 256).astype("int32")], 0, cv2.LINE_AA, 8)
    return m


def tracado(ps: list, tol: float, minimo: float, casas: int) -> str:
    """Um traçado em quilómetros, com y para baixo."""
    s = []
    for p in ps:
        if p.area < minimo:
            continue
        c = np.asarray(p.simplify(tol).exterior.coords)[:-1]
        if len(c) < 3:
            continue
        s.append("M" + "L".join(f"{x:.{casas}f} {y:.{casas}f}" for x, y in c) + "Z")
    return "".join(s).replace(".0 ", " ").replace(".0L", "L").replace(".0Z", "Z").replace("-0 ", "0 ")


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--pasta", type=Path, required=True)
    a.add_argument("--so", nargs="*")
    op = a.parse_args()
    op.pasta.mkdir(parents=True, exist_ok=True)
    ler = lambda url, nome: json.loads(baixar(url, op.pasta / nome).read_text("utf-8"))["features"]
    paises = {f["properties"]["CNTR_ID"]: shape(f["geometry"]).buffer(0) for f in ler(GISCO, "paises.json")}
    rios = [(shape(f["geometry"]), f["properties"].get("scalerank") or 9) for f in ler(NE.format("rivers_lake_centerlines"), "rivers_lake_centerlines.json") if f["geometry"]]
    lagos = [shape(f["geometry"]).buffer(0) for f in ler(NE.format("lakes"), "lakes.json") if f["geometry"]]
    lugares = {}
    for f in ler(NE.format("populated_places"), "populated_places.json"):
        q = f["properties"]
        for nome in (q.get("NAME_PT"), q["NAME"]):
            lugares.setdefault((q["ISO_A2"], nome), tuple(f["geometry"]["coordinates"]))
    destino = RAIZ / "data" / "temas" / "lusofonia_mapas.json"
    saida = json.loads(destino.read_text("utf-8")) if destino.exists() and op.so else {}
    imagens = RAIZ / "web" / "public" / "mapas" / "lusofonia"
    imagens.mkdir(parents=True, exist_ok=True)
    terra = Geod(ellps="WGS84")

    for iso in op.so or PAINEIS:
        pais = paises[iso]
        principal = shapely.unary_union([p for p in partes(pais) if box(*PAINEIS[iso][0][0]).contains(p.representative_point())])
        b = principal.bounds
        lon0, lat0 = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        crs = lambda lo, la: f"+proj=laea +lat_0={la} +lon_0={lo} +datum=WGS84 +units=m"
        meu = Transformer.from_crs("EPSG:4326", crs(lon0, lat0), always_xy=True).transform
        mb = mudar(meu, principal).bounds
        lado = max(mb[2] - mb[0], mb[3] - mb[1]) * FOLGA.get(iso, 1.05)
        x0, y1 = (mb[0] + mb[2]) / 2 - lado / 2, (mb[1] + mb[3]) / 2 + lado / 2
        dx, dy = DESVIO.get(iso, (0, 0))
        x0, y1 = x0 - dx * lado, y1 + dy * lado
        celula = lado / LADO
        img, alfa = np.zeros((LADO, LADO, 3), "float32"), np.zeros((LADO, LADO), "float32")
        contorno, caixas, sitios = [], [], []

        for zona, canto in PAINEIS[iso]:
            aqui = [p for p in partes(pais) if box(*zona).contains(p.representative_point())]
            junto = shapely.unary_union(aqui)
            if canto is None:
                pj, desl = meu, (0.0, 0.0)
                proj = crs(lon0, lat0)
                jx, jy, jw, jh = x0, y1, LADO, LADO
            else:
                c = junto.centroid
                proj = crs(c.x, c.y)
                pj = Transformer.from_crs("EPSG:4326", proj, always_xy=True).transform
                q = mudar(pj, junto).bounds
                f = lado * 0.022
                larg, alto = q[2] - q[0] + 2 * f, q[3] - q[1] + 2 * f
                jx, jy, jw, jh = q[0] - f, q[3] + f, int(np.ceil(larg / celula)), int(np.ceil(alto / celula))
                desl = (x0 + canto[0] * lado - jx, y1 - canto[1] * lado - jy)
                caixas.append([round(v * 100, 2) for v in (canto[0], canto[1], larg / lado, alto / lado)])
            para = lambda c, jx=jx, jy=jy: np.stack([(c[:, 0] - jx) / celula, (jy - c[:, 1]) / celula], -1)
            planos = [p for g in aqui for p in partes(mudar(pj, g))]
            tam = max(jw, jh)
            m = mascara(planos, para, tam)[:jh, :jw].astype("float32") / 255
            alt = altitudes(op.pasta, proj, jx, jy, celula, jw, jh, junto.buffer(0.02))
            c = pintar(np.maximum(alt, 0), celula)
            if canto is None:  # rios e lagos, só no mapa grande
                agua = np.zeros((LADO, LADO), "uint8")
                for r, escala in rios:
                    if not r.intersects(principal):
                        continue
                    r2 = mudar(pj, r.intersection(principal.buffer(0.03)))
                    for lin in getattr(r2, "geoms", [r2]):
                        if lin.geom_type == "LineString":
                            cv2.polylines(agua, [np.round(para(np.asarray(lin.coords)) * 256).astype("int32")], False, 255, max(1, int(round(3.6 - escala * 0.32))), cv2.LINE_AA, 8)
                for g in lagos:
                    if g.intersects(principal):
                        agua = np.maximum(agua, mascara(partes(mudar(pj, g)), para, LADO))
                k = agua[..., None].astype("float32") / 255
                c = c * (1 - k) + cor("#4c8fd6") * k
                # Os vizinhos: uma mancha lisa e leve, que serve de claro e de escuro
                perto = Transformer.from_crs(proj, "EPSG:4326", always_xy=True).transform
                janela = mudar(perto, box(x0, y1 - lado, x0 + lado, y1).segmentize(lado / 40)).buffer(0.3)
                viz = np.zeros((LADO, LADO), "uint8")
                fronteira = np.zeros((LADO, LADO), "uint8")
                for outro, g in paises.items():
                    if outro == iso or not g.intersects(janela):
                        continue
                    pl = [p for x in partes(g.intersection(janela)) for p in partes(mudar(pj, x))]
                    viz = np.maximum(viz, mascara(pl, para, LADO))
                    for p in pl:
                        cv2.polylines(fronteira, [np.round(para(np.asarray(p.exterior.coords)) * 256).astype("int32")], True, 255, 2, cv2.LINE_AA, 8)
                v = viz.astype("float32") / 255 * 0.30 * (1 - 0.55 * fronteira.astype("float32") / 255)
                img[:] = cor("#7f8794")
                alfa = np.maximum(alfa, v)
                img = img * (1 - m[..., None]) + c * m[..., None]
                alfa = m + alfa * (1 - m)
            else:
                px, py = int(round((jx + desl[0] - x0) / celula)), int(round((y1 - jy - desl[1]) / celula))
                tira = (slice(py, py + jh), slice(px, px + jw))
                img[tira] = np.where(m[..., None] > 0, c, img[tira])
                alfa[tira] = m
            contorno += [shapely.affinity.affine_transform(p, [0.001, 0, 0, -0.001, (desl[0] - x0) / 1000, (y1 - desl[1]) / 1000]) for p in planos]
            for nome, imp, lugar in CIDADES[iso]:
                ll = FALTAM.get(nome) or lugares[(iso, nome)]
                if box(*zona).contains(shapely.Point(ll)):
                    x, y = pj(*ll)
                    sitios.append([nome, imp, lugar, round((x + desl[0] - x0) / lado * 100, 2), round((y1 - y - desl[1]) / lado * 100, 2)])
        km = lado / 1000
        ilhas = [[n, round((meu(lo, la)[0] - x0) / lado * 100, 2), round((y1 - meu(lo, la)[1]) / lado * 100, 2), "b" if n in ("São Vicente", "Boa Vista") else "c"] for n, lo, la in ILHAS.get(iso, [])]
        # A capital do país à do nosso, pela linha mais curta sobre a Terra
        cap = next(n for n, i, _ in CIDADES[iso] if i == 0)
        ll = FALTAM.get(cap) or lugares[(iso, cap)]
        lx = lugares[("PT", "Lisboa")]
        solto = [shapely.affinity.affine_transform(p, [0.001, 0, 0, -0.001, 0, 0]) for p in partes(mudar(meu, principal))]
        sb = shapely.unary_union(solto).bounds
        saida[iso] = {
            "km": round(km, 1), "cidades": sorted(sitios, key=lambda s: s[1]), "ilhas": ilhas, "caixas": caixas,
            "capital": [round(v, 3) for v in ll], "lisboa": round(terra.inv(lx[0], lx[1], ll[0], ll[1])[2] / 1000), "centro": [round(lon0, 2), round(lat0, 2)],
            "contorno": tracado(contorno, km * 0.0012, (km * 0.0022) ** 2, 1 if km > 700 else 2),
            # Para comparar tamanhos: só a parte maior de cada país, a partir do seu centro
            "forma": {"d": tracado([shapely.affinity.translate(p, -(sb[0] + sb[2]) / 2, -(sb[1] + sb[3]) / 2) for p in solto], max(sb[2] - sb[0], sb[3] - sb[1]) * 0.0022, (km * 0.004) ** 2, 1 if km > 300 else 2), "l": round(sb[2] - sb[0], 1), "a": round(sb[3] - sb[1], 1)},
        }
        rgba = np.dstack([np.clip(img, 0, 255), np.clip(alfa, 0, 1) * 255]).round().astype("uint8")
        cv2.imwrite(str(imagens / f"{iso.lower()}.webp"), cv2.cvtColor(rgba, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_WEBP_QUALITY, 80])
        print(iso, f"{km:.0f} km", (imagens / f"{iso.lower()}.webp").stat().st_size // 1024, "kB", len(json.dumps(saida[iso])) // 1024, "kB", saida[iso]["lisboa"], flush=True)
    destino.write_text(json.dumps(saida, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")


if __name__ == "__main__":
    main()
