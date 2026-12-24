"""Peças comuns a preparar-relevo.py e preparar-areas-protegidas.py: descarregar, ler altitudes, recortar blocos e escrever contornos.

Altitudes: modelo digital Copernicus GLO-30 e GLO-90 (© DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, disponibilizado no
âmbito do COPERNICUS pela União Europeia e pela ESA), de utilização livre. É um modelo de superfície: inclui a copa das árvores e os edifícios.
Cotas: Altimetria de Portugal Continental 1:50 000, pontos (Direção-Geral do Território, CC BY 4.0).
Concelhos: CAOP 2025 (Direção-Geral do Território, CC BY 4.0).

As fontes ficam numa pasta à parte (argumento --pasta), porque são grandes; só se descarregam uma vez.
"""
from __future__ import annotations

import gzip
import http.client
import json
import re
import shutil
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
import shapely
from pyproj import Transformer
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject, transform_bounds
from shapely.geometry import mapping, shape

RAIZ = Path(__file__).resolve().parents[2]
DADOS = RAIZ / "data"
CONTINENTE, MADEIRA = "EPSG:3763", "EPSG:5016"
MOSAICOS = [f"N{la}W{lo:03d}" for la in range(36, 43) for lo in (7, 8, 9, 10)] + "N36W026 N37W025 N37W026 N38W028 N38W029 N39W028 N39W029 N39W032 N32W017 N32W018 N33W017 N30W016 N30W017".split()
COTAS = "https://geo2.dgterritorio.gov.pt/geoserver/altimetria/wfs?service=wfs&version=2.0.0&request=GetFeature&typeNames=altimetria:Cota_altimetrica&outputFormat=application/json&srsName=EPSG:4326&count=5000&sortBy=id_GML&startIndex="
CAOP = "https://ogcapi.dgterritorio.gov.pt/collections/municipios/items?f=json&limit=100&offset="


def baixar(url: str, destino: Path) -> Path | None:
    """Guarda `url` em `destino`, se ainda lá não estiver. Há servidores (o do ICNF) que param a meio de um ficheiro grande: ao fim de dois
    minutos sem chegar nada, desiste-se desse pedido e faz-se outro."""
    if destino.exists() and destino.stat().st_size:
        return destino
    parcial = destino.with_name(destino.name + ".parte")
    for espera in (0, 10, 30, 90, 180, 300):
        time.sleep(espera)
        try:
            pedido = urllib.request.Request(url, headers={"Accept-Encoding": "gzip"})  # um GeoJSON comprimido vem cinco vezes mais pequeno
            with urllib.request.urlopen(pedido, timeout=120) as r, parcial.open("wb") as f:
                shutil.copyfileobj(gzip.GzipFile(fileobj=r) if r.headers.get("Content-Encoding") == "gzip" else r, f, 1 << 20)
            parcial.replace(destino)
            return destino
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):  # não há mosaico: é só mar
                return None
            print(f"{destino.name}: HTTP {e.code}", flush=True)
        except (OSError, EOFError, http.client.HTTPException) as e:
            print(f"{destino.name}: {type(e).__name__} ao fim de {parcial.stat().st_size // 1024 if parcial.exists() else 0} kB", flush=True)
    raise OSError(url)


class Terreno:
    def __init__(self, pasta: Path, altitudes: bool = True):
        """`altitudes=False`: só para os concelhos, sem descarregar mais de um gigabyte de mosaicos."""
        self.pasta = pasta
        pasta.mkdir(parents=True, exist_ok=True)
        self.mosaicos: dict[int, dict[str, Path]] = {30: {}, 90: {}}
        for n in MOSAICOS if altitudes else []:
            la, lo = n[1:3], n[4:7]
            for res, arc in ((90, 30), (30, 10)):
                if res == 30 and n[4:6] == "02" or res == 30 and n[4:6] == "03":
                    continue  # nos Açores basta o de 90 metros
                nome = f"Copernicus_DSM_COG_{arc}_N{la}_00_W{lo}_00_DEM"
                f = baixar(f"https://copernicus-dem-{res}m.s3.amazonaws.com/{nome}/{nome}.tif", pasta / f"{n}-{res}.tif")
                if f:
                    self.mosaicos[res][n] = f

    def grelha(self, crs: str, x0: float, y1: float, celula: float, w: int, h: int) -> tuple[np.ndarray, object]:
        """As alturas médias numa grelha. Sem mosaico, é mar."""
        res = 30 if celula < 110 else 90
        t = from_origin(x0, y1, celula, celula)
        b = transform_bounds(crs, "EPSG:4326", x0, y1 - h * celula, x0 + w * celula, y1)
        out = np.full((h, w), np.nan, "float32")
        for la in range(int(np.floor(b[1])), int(np.floor(b[3])) + 1):
            for lo in range(int(np.floor(b[0])), int(np.floor(b[2])) + 1):
                n = f"N{la}W{-lo:03d}"
                f = self.mosaicos[res].get(n) or self.mosaicos[90].get(n)
                if not f:
                    continue
                with rasterio.open(f) as s:
                    a = np.full((h, w), np.nan, "float32")
                    modo = Resampling.average if celula > s.res[0] * 111_000 * 1.3 else Resampling.bilinear
                    reproject(rasterio.band(s, 1), a, dst_transform=t, dst_crs=crs, resampling=modo, dst_nodata=np.nan)
                    out = np.where(np.isnan(out), a, out)
        return np.maximum(np.nan_to_num(out, nan=0), 0), t

    def bloco(self, g, crs: str, n: int) -> dict:
        """Um pedaço de terreno com a forma do limite. Se for pequeno, o quadrado à volta, com a forma marcada."""
        x0, y0, x1, y1 = g.bounds
        ext = max(x1 - x0, y1 - y0)
        perto = ext < 2600
        if perto:
            lado, w, h = max(ext * 1.5, 1500), 48, 48
            c = lado / 48
            bx, by = (x0 + x1) / 2 - lado / 2, (y0 + y1) / 2 + lado / 2
        else:
            c = ext * 1.02 / n
            w, h = int(np.ceil((x1 - x0) * 1.02 / c)), int(np.ceil((y1 - y0) * 1.02 / c))
            bx, by = (x0 + x1) / 2 - w * c / 2, (y0 + y1) / 2 + h * c / 2
        a, t = self.grelha(crs, bx, by, c, w, h)
        m = rasterize([(mapping(g), 1)], out_shape=(h, w), transform=t, fill=0, dtype="uint8", all_touched=perto) > 0
        d = a[m] if m.any() else a
        r = codificar(a, np.ones_like(m) if perto else m, max(1, int(np.ceil((a.max() - a.min()) / 500))))
        r |= {"c": round(c), "min": int(round(d.min())), "max": int(round(d.max()))}
        if perto:
            r["m"] = "".join("1" if x else "0" for x in m.ravel())
        return r

    def concelhos(self) -> list[tuple[str, str, object]]:
        t = Transformer.from_crs("EPSG:4326", CONTINENTE, always_xy=True).transform
        out = []
        for i in (0, 100, 200):
            f = baixar(f"{CAOP}{i}", self.pasta / f"concelhos-{i}.json")
            for x in json.loads(f.read_text(encoding="utf-8"))["features"]:
                g = shapely.transform(shape(x["geometry"]), lambda c: np.column_stack(t(c[:, 0], c[:, 1])))
                out.append((x["properties"]["dtmn"], x["properties"]["municipio"], g.simplify(20).buffer(0)))
        assert len(out) == 278
        return sorted(out)

    def cotas(self) -> list[tuple[float, str, float, float]]:
        """(altitude, nome do vértice geodésico ou vazio, x, y)"""
        t = Transformer.from_crs("EPSG:4326", CONTINENTE, always_xy=True).transform
        out = []
        for i in range(0, 60_100, 5000):
            f = baixar(f"{COTAS}{i}", self.pasta / f"cotas-{i}.json")
            for x in json.loads(f.read_text(encoding="utf-8"))["features"]:
                c, p = x["geometry"]["coordinates"], x["properties"]
                c = c[0] if isinstance(c[0], list) else c
                if p["H_ortometr"] is not None:
                    out.append((p["H_ortometr"], p["Designacao"] or "", *t(c[0], c[1])))
        assert len(out) > 55_000
        return out


class Cotas:
    """O ponto cotado mais alto dentro de um limite e o vértice com nome mais perto de um sítio."""

    def __init__(self, cotas):
        self.c, self.n = cotas, [p for p in cotas if p[1]]
        self.a, self.an = (shapely.STRtree([shapely.Point(p[2], p[3]) for p in x]) for x in (self.c, self.n))

    def mais_alto(self, g, folga=60):
        q = g.buffer(folga)
        l = [self.c[i] for i in self.a.query(q, predicate="contains")]
        return max(l) if l else None

    def nome(self, x, y, raio=120):
        p = shapely.Point(x, y)
        l = [(shapely.Point(self.n[i][2], self.n[i][3]).distance(p), self.n[i][1]) for i in self.an.query(p.buffer(raio))]
        l = [z for z in l if z[0] < raio]
        return bonito(min(l)[1]) if l else None


def cume(cotas: Cotas, terreno: Terreno, g) -> list:
    """[altitude, nome, x, y, 1 se vem do modelo]. A cota da DGT; se o modelo passar 12 metros acima, o cume não tem cota e vale o modelo."""
    x0, y0, x1, y1 = g.bounds
    w, h = int((x1 - x0) / 30) + 2, int((y1 - y0) / 30) + 2
    a, t = terreno.grelha(CONTINENTE, x0 - 30, y1 + 30, 30, w, h)
    a = np.where(rasterize([(mapping(g), 1)], out_shape=(h, w), transform=t, fill=0, dtype="uint8", all_touched=True) > 0, a, -1)
    i = int(a.argmax())
    p = cotas.mais_alto(g)
    if p is None or a.max() > p[0] + 12:
        return [int(round(float(a.max()) / 5) * 5), None, round(x0 - 30 + (i % w + 0.5) * 30), round(y1 + 30 - (i // w + 0.5) * 30), 1]
    nome = "Torre" if p[0] > 1990 else cotas.nome(p[2], p[3])  # o vértice da Torre chama-se Estrela
    return [round(p[0]), nome, round(p[2]), round(p[3]), 0]


def codificar(a: np.ndarray, dentro: np.ndarray, passo: int) -> dict:
    """Uma grelha em texto: em cada linha, a primeira coluna e as diferenças entre células seguidas, uma letra cada (lib/relevo.ts lê-a)."""
    q = np.round(a / passo).astype(int)
    linhas = []
    for y in range(q.shape[0]):
        xs = np.where(dentro[y])[0]
        if not len(xs):
            linhas.append("")
            continue
        s, antes = f"{xs[0]};", 0
        for x in range(xs[0], xs[-1] + 1):
            if not dentro[y, x]:
                s += "~"
                continue
            d = int(q[y, x]) - antes
            antes = int(q[y, x])
            s += (chr(d + 79) if d < 13 else chr(d + 80)) if -44 <= d <= 44 else "}" + chr(35 + (d + 2500) // 70) + chr(35 + (d + 2500) % 70)
        linhas.append(s)
    return {"w": int(q.shape[1]), "h": int(q.shape[0]), "q": passo, "l": linhas}


def caminho(g, tolerancia: float, casas=2, area_minima=0.0) -> str:
    """O contorno em SVG, em quilómetros, com o y para baixo."""
    g = g.simplify(tolerancia)
    partes = [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon"]
    grandes = [p for p in partes if p.area >= area_minima] or partes
    s = ""
    for p in grandes:
        for anel in [p.exterior, *(i for i in p.interiors if shapely.Polygon(i).area > max(area_minima, (4 * tolerancia) ** 2))]:
            c = [(round(x / 1000, casas), round(-y / 1000, casas)) for x, y in list(anel.coords)[:-1]]
            if len(c) < 3:
                continue
            s += f"M{c[0][0]:g} {c[0][1]:g}"
            a = c[0]
            for b in c[1:]:
                dx, dy = round(b[0] - a[0], casas), round(b[1] - a[1], casas)
                if dx or dy:
                    s += f"l{dx:g} {dy:g}"
                    a = b
            s += "z"
    return s


MINUSCULAS = {"DE", "DA", "DO", "DAS", "DOS", "E", "D", "A", "O", "AO", "NA", "NO"}


def bonito(s: str) -> str:
    """"SÃO PEDRO DE AÇOR-PN" → "São Pedro de Açor"."""
    s = re.sub(r"(-(TF\d+|P[NSEW]{0,3}|M[NSEW]{0,3}))+$|\s+\d$", "", s).strip()
    return " ".join(w.lower() if i and w in MINUSCULAS else "-".join(x[:1] + x[1:].lower() for x in w.split("-")) for i, w in enumerate(s.split()))


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode()).strip("-")


def gravar(f: Path, d) -> None:
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{f.relative_to(RAIZ)}: {f.stat().st_size / 1000:.0f} kB")
