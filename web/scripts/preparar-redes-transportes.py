"""Prepara os mapas da página /transportes: o país, as estradas e a ferrovia.

Grava em data/transportes:
  - mapa-portugal.json: a terra (continente, com os estuários recortados, e ilhas), os países vizinhos à volta, os limites dos concelhos e os nomes das cidades;
  - estradas.json: a lista das estradas (número, tipo, extensão, faixas, quem as gere, distritos) e o traçado para o mapa afastado;
  - estradas-detalhe.json: o mesmo traçado, com mais pormenor, para o mapa aproximado;
  - ferrovia.json: as linhas, os troços entre estações, as estações e o caminho entre cada par de estações seguidas dos comboios.

As coordenadas estão em unidades de 10 metros (PT-TM06/ETRS89), a partir do canto noroeste do mapa. As ilhas ficam em molduras no Atlântico,
à esquerda do continente, com a escala de cada moldura.

Fontes:
  - Rede Rodoviária Nacional e Rede Ferroviária Nacional, Infraestruturas de Portugal (dados.gov.pt, CC BY 4.0);
  - Carta Administrativa Oficial de Portugal (CAOP 2025), Direção-Geral do Território (CC BY 4.0);
  - Redes de Transporte de Portugal 1:200 000, Direção-Geral do Território (CC BY 4.0): as estradas das ilhas, que a rede nacional não inclui;
  - servidões da rede ferroviária, Direção-Geral do Território (CC BY 4.0): dois troços que faltam no desenho da ferrovia;
  - massas de água de transição, Agência Portuguesa do Ambiente; Espanha: Eurostat/GISCO, limites administrativos © EuroGeographics;
  - estações: planos de horários da CP e da Fertagus (GTFS).

A Infraestruturas de Portugal atualiza os seus dois ficheiros de tempos a tempos. Todos os domingos (mapas.yml) pergunta-se ao dados.gov.pt a data
de cada um; só se mudou é que se prepara tudo de novo.
    python web/scripts/preparar-redes-transportes.py --pasta /tmp/redes [--so-se-mudou]
"""

from __future__ import annotations

import argparse
import collections
import csv
import heapq
import io
import json
import math
import re
import sqlite3
import struct
import sys
import unicodedata
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
import shapely
from pyproj import CRS, Transformer
from shapely import wkb
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import linemerge, polylabel, substring, unary_union

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "transportes"
CATALOGO = RAIZ / "catalogo"
AGENTE = {"User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"}

UNIDADE = 10.0  # metros
CONJUNTO = "https://dados.gov.pt/api/1/datasets/{}/"
CAOP = "https://geo2.dgterritorio.gov.pt/caop/CAOP_{}_2025-gpkg.zip"
DGT200 = "https://geo2.dgterritorio.gov.pt/ATOM-download/SCN200K/RedeTransportes/RedeTransportes.zip"
TRANSICAO = "https://sniambgeoviewer.apambiente.pt/Geodocs/shpzips/wise_vw_surfacewaterbody_transitional_ptcont.zip"
ESPANHA = "https://gisco-services.ec.europa.eu/distribution/v2/countries/geojson/CNTR_RG_10M_2024_4326.geojson"
GTFS = {"CP": "https://publico.cp.pt/gtfs/gtfs.zip", "Fertagus": "https://www.fertagus.pt/GTFSTMLzip/Fertagus_GTFS.zip"}

TM06 = Transformer.from_crs(4326, 3763, always_xy=True)
# O canto do mapa, em metros TM06, e o tamanho: o continente com folga e, à esquerda, a coluna das ilhas
X0, Y1 = -272_000.0, 290_000.0
LARGURA, ALTURA = 446_000.0, 606_000.0
CONTINENTE = (-128_000.0, -301_000.0, 163_000.0, 277_000.0)
# Molduras das ilhas: (chave, sistema de coordenadas, caixa em graus, x, y, largura e altura em metros do mapa)
MOLDURAS = [
    ("ocidental", 5014, (-31.32, 39.33, -31.03, 39.76), 8_000, 92_000, 21_000, 44_000),
    ("central", 5015, (-28.90, 38.33, -27.00, 39.13), 35_000, 92_000, 88_000, 44_000),
    ("oriental", 5015, (-25.92, 36.88, -24.98, 37.95), 8_000, 146_000, 58_000, 76_000),
    ("madeira", 5016, (-17.33, 32.58, -16.23, 33.17), 8_000, 232_000, 103_000, 66_000),
]


# --- Ler -------------------------------------------------------------------------------------------------
def descarregar(url: str, destino: Path) -> Path:
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=300) as r:
            dados = r.read()
        destino.write_bytes(dados)
    return destino


def recurso(conjunto: str) -> tuple[str, str]:
    """(endereço do ficheiro, data) da versão mais recente de um conjunto do dados.gov.pt."""
    with urllib.request.urlopen(urllib.request.Request(CONJUNTO.format(conjunto), headers=AGENTE), timeout=60) as r:
        d = json.load(r)
    rs = [x for x in d["resources"] if (x.get("format") or "").lower() == "zip"]
    melhor = max(rs, key=lambda x: x["last_modified"])
    return melhor["url"], melhor["last_modified"][:10]


def ler_shp(zip_: Path, nome: str) -> list[tuple[dict, object]]:
    """Os registos de um shapefile dentro de um zip: (atributos, geometria shapely ou None)."""
    with zipfile.ZipFile(zip_) as z:
        base = next(n[:-4] for n in z.namelist() if n.lower().endswith(".shp") and Path(n).stem.lower() == nome.lower())
        nomes = {n.lower(): n for n in z.namelist()}
        shp, dbf = z.read(nomes[(base + ".shp").lower()]), z.read(nomes[(base + ".dbf").lower()])
        cpg = z.read(nomes[(base + ".cpg").lower()]).decode().strip() if (base + ".cpg").lower() in nomes else "utf-8"
    n, comeco, comp = struct.unpack("<IHH", dbf[4:12])
    campos, i = [], 32
    while dbf[i] != 13:
        campos.append((dbf[i:i + 11].split(b"\0")[0].decode(), dbf[i + 16]))
        i += 32
    atributos = []
    for k in range(n):
        r, o, a = dbf[comeco + k * comp + 1: comeco + (k + 1) * comp], 0, {}
        for c, t in campos:
            a[c] = r[o:o + t].decode(cpg if cpg.lower() not in ("65001", "utf-8", "utf8") else "utf-8", "replace").strip()
            o += t
        atributos.append(a)
    geos, i = [], 100
    while i < len(shp):
        comp = struct.unpack(">i", shp[i + 4:i + 8])[0] * 2
        rec = shp[i + 8:i + 8 + comp]
        i += 8 + comp
        tipo = struct.unpack("<i", rec[:4])[0]
        if tipo == 0:
            geos.append(None)
        elif tipo % 10 == 1:
            geos.append(Point(struct.unpack("<dd", rec[4:20])))
        else:
            np_, npt = struct.unpack("<ii", rec[36:44])
            partes = list(struct.unpack(f"<{np_}i", rec[44:44 + 4 * np_])) + [npt]
            pts = np.frombuffer(rec, "<f8", npt * 2, 44 + 4 * np_).reshape(-1, 2)
            aneis = [pts[a:b] for a, b in zip(partes, partes[1:]) if b - a >= 2]
            if tipo % 10 == 3:
                geos.append(shapely.multilinestrings([shapely.linestrings(a) for a in aneis]))
            else:
                g = None
                for a in aneis:
                    p = Polygon(a).buffer(0)
                    g = p if g is None else g.symmetric_difference(p)
                geos.append(g)
    return list(zip(atributos, geos))


def de_gpkg(blob: bytes):
    envelope = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(blob[3] >> 1) & 7]
    return wkb.loads(bytes(blob[8 + envelope:]))


def transform(funcao, g):
    return shapely.transform(g, lambda p: np.column_stack(funcao(p[:, 0], p[:, 1])))


# --- Desenho ---------------------------------------------------------------------------------------------
def codificar(pontos: list[tuple[int, int]]) -> str:
    """«Encoded polyline», em unidades inteiras do mapa."""
    saida, px, py = [], 0, 0
    for x, y in pontos:
        for v in (x - px, y - py):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 0x20:
                saida.append(chr((0x20 | (v & 0x1F)) + 63))
                v >>= 5
            saida.append(chr(v + 63))
        px, py = x, y
    return "".join(saida)


def grelha(x: float, y: float) -> tuple[int, int]:
    return round((x - X0) / UNIDADE), round((Y1 - y) / UNIDADE)


def traco(l: LineString, tolerancia: float) -> str | None:
    pts = [grelha(*c[:2]) for c in l.simplify(tolerancia, preserve_topology=False).coords]
    pts = [pts[0]] + [q for a, q in zip(pts, pts[1:]) if q != a]
    return codificar(pts) if len(pts) >= 2 else None


def linhas(g) -> list[LineString]:
    if g is None or g.is_empty:
        return []
    if g.geom_type == "LineString":
        return [LineString([c[:2] for c in g.coords])]
    return [l for x in getattr(g, "geoms", []) for l in linhas(x)]


def poligonos(g) -> list[Polygon]:
    if g is None or g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    return [p for x in getattr(g, "geoms", []) for p in poligonos(x)]


def juntar(ls: list[LineString]) -> list[LineString]:
    """Os troços seguidos num só traço (menos pontas e menos bytes)."""
    if len(ls) < 2:
        return ls
    return linhas(linemerge([LineString([(round(x, 1), round(y, 1)) for x, y in l.coords]) for l in ls]))


def aneis(g, tolerancia: float, minimo: float) -> list[str]:
    saida = []
    for p in poligonos(g.simplify(tolerancia, preserve_topology=True)):
        if p.area < minimo:
            continue
        for anel in [p.exterior, *[i for i in p.interiors if Polygon(i).area > minimo]]:
            pts = [grelha(*c[:2]) for c in anel.coords]
            pts = [pts[0]] + [q for a, q in zip(pts, pts[1:]) if q != a]
            if len(pts) >= 4:
                saida.append(codificar(pts[:-1]))
    return saida


class Moldura:
    """Leva as coordenadas em graus de um grupo de ilhas para a sua moldura no mapa."""

    def __init__(self, chave, epsg, graus, x, y, larg, alt):
        self.chave, self.graus, self.x, self.y, self.larg, self.alt = chave, graus, x, y, larg, alt
        self.t = Transformer.from_crs(4326, epsg, always_xy=True)
        self.epsg = epsg
        b = transform(self.t.transform, box(*graus).segmentize(0.05)).bounds
        self.b = b
        self.k = min(larg / (b[2] - b[0]), alt / (b[3] - b[1]))
        self.dx = X0 + x + (larg - (b[2] - b[0]) * self.k) / 2
        self.dy = Y1 - y - alt + (alt - (b[3] - b[1]) * self.k) / 2

    def metros(self, x, y, *_):
        return self.dx + (np.asarray(x) - self.b[0]) * self.k, self.dy + (np.asarray(y) - self.b[1]) * self.k

    def lonlat(self, lon, lat, *_):
        return self.metros(*self.t.transform(lon, lat))

    def tem(self, lon, lat):
        a, b, c, d = self.graus
        return a <= lon <= c and b <= lat <= d


ILHAS = [Moldura(*m) for m in MOLDURAS]


def no_mapa(lon: float, lat: float) -> tuple[int, int] | None:
    for m in ILHAS:
        if m.tem(lon, lat):
            return grelha(*(float(v) for v in m.lonlat(lon, lat)))
    if -9.8 < lon < -6 and 36.8 < lat < 42.3:
        return grelha(*TM06.transform(lon, lat))
    return None


# --- O país ----------------------------------------------------------------------------------------------
# As cidades com nome no mapa afastado (as capitais de distrito e as das ilhas primeiro); ao aproximar, aparecem os concelhos
def cidades() -> list[list]:
    saida = []
    for nome, lon, lat, nivel in json.loads((CATALOGO / "cidades-mapa.json").read_text(encoding="utf-8"))["cidades"]:
        p = no_mapa(lon, lat)
        if p:
            saida.append([nome, *p, nivel])
    return saida


def pais(pasta: Path) -> dict:
    gpkgs = []
    for parte in ("Continente", "RAA", "RAM"):
        z = descarregar(CAOP.format(parte), pasta / f"caop-{parte}.zip")
        with zipfile.ZipFile(z) as zz:
            for n in zz.namelist():
                if n.endswith(".gpkg"):
                    if not (pasta / n).exists():
                        zz.extract(n, pasta)
                    gpkgs.append((parte, pasta / n))
    terra, limites, contornos = [], [], []
    for parte, f in gpkgs:
        c = sqlite3.connect(f)
        tabelas = [t for (t,) in c.execute("select table_name from gpkg_contents")]
        tm, tt = next(t for t in tabelas if t.endswith("_municipios")), next(t for t in tabelas if t.endswith("_trocos"))
        srs = c.execute("select srs_id from gpkg_geometry_columns where table_name = ?", (tm,)).fetchone()[0]
        formas = [(dtmn, nome, de_gpkg(b)) for dtmn, nome, b in c.execute(f"select dtmn, municipio, geom from {tm}")]
        tracos = [de_gpkg(b) for d, e, b in c.execute(f"select ea_direita, ea_esquerda, geom from {tt} where significado_linha = 'Limite em Terra'") if (d or "")[:4] != (e or "")[:4]]
        if parte == "Continente":
            agua = unary_union([transform(TM06.transform, g) for _, g in ler_shp(descarregar(TRANSICAO, pasta / "transicao.zip"), "wise_vw_surfacewaterbody_transitional_ptcont") if g is not None])
            t = unary_union([g for _, _, g in formas]).difference(agua.buffer(0))
            terra.append(t)
            limites += linhas(linemerge([l for g in tracos for l in linhas(g)]).intersection(t))
            contornos += [(d, n, g) for d, n, g in formas]
        else:
            para_graus = Transformer.from_crs(srs, 4326, always_xy=True)
            for m in ILHAS:
                leva = lambda x, y, *_: m.lonlat(*para_graus.transform(x, y))
                centro = lambda g: para_graus.transform(g.centroid.x, g.centroid.y)
                gs = [(d, n, transform(leva, p)) for d, n, g in formas for p in poligonos(g) if m.tem(*centro(p)) and p.area > 200_000]
                if gs:
                    terra.append(unary_union([g.buffer(0) for _, _, g in gs]))
                    limites += [transform(leva, l) for g in tracos for l in linhas(g) if m.tem(*centro(l))]
                    contornos += gs
        c.close()
    paises = json.loads(descarregar(ESPANHA, pasta / "paises.geojson").read_text(encoding="utf-8"))["features"]
    # Os vizinhos vão muito além do mapa, para não se ver onde acabam quando se arrasta
    quadro = box(X0 - 700_000, Y1 - ALTURA - 500_000, X0 + LARGURA + 800_000, Y1 + 500_000)
    perto = unary_union([shape(f["geometry"]).buffer(0) for f in paises if f["properties"]["CNTR_ID"] in ("ES", "GI", "AD", "FR", "MA")]).intersection(box(-14, 31.5, 8, 48.5))
    # Espanha passa um pouco por baixo de Portugal: a fronteira que se vê é a portuguesa, com mais pormenor
    vizinho = transform(TM06.transform, perto.segmentize(0.2)).intersection(quadro).buffer(4_000).difference(box(X0 - 60_000, Y1 - ALTURA - 60_000, CONTINENTE[0] + 40_000, 239_000))
    print("terra:", len(terra), "partes;", len(contornos), "concelhos")
    return {
        "fonte": "Direção-Geral do Território, CAOP 2025; Agência Portuguesa do Ambiente, massas de água de transição; Eurostat/GISCO, © EuroGeographics (países vizinhos)",
        "unidade": UNIDADE, "largura": round(LARGURA / UNIDADE), "altura": round(ALTURA / UNIDADE),
        "origem": [X0, Y1],
        "continente": [*grelha(CONTINENTE[0], CONTINENTE[3]), *grelha(CONTINENTE[2], CONTINENTE[1])],
        "molduras": [[round(m.x / UNIDADE), round(m.y / UNIDADE), round(m.larg / UNIDADE), round(m.alt / UNIDADE)] for m in ILHAS],
        "ilhas": [{"epsg": m.epsg, "graus": m.graus, "k": m.k, "b": [m.b[0], m.b[1]], "d": [m.dx, m.dy]} for m in ILHAS],
        "terra": [a for t in terra for a in aneis(t, 45 if t is terra[0] else 30, 60_000)],
        "espanha": aneis(vizinho, 500, 5e6),
        "limites": [t for l in juntar(limites) if (t := traco(l, 90))],
        "cidades": cidades(),
        "concelhos": [[n, *grelha(c.x, c.y), round(p.area / 1e6)] for _, n, g in sorted(contornos, key=lambda m: -m[2].area) for p in [max(poligonos(g), key=lambda p: p.area)] for c in [polylabel(p, tolerance=200)]],
    }


# --- As estradas -----------------------------------------------------------------------------------------
CLASSES = [("A", "Autoestrada"), ("IP", "Itinerário principal"), ("IC", "Itinerário complementar"), ("EN", "Estrada nacional"), ("ER", "Estrada regional")]
NOMES = {"PVG": ("Ponte Vasco da Gama", None), "Ponte Velha de Ponte de LIma": ("Ponte Velha de Ponte de Lima", None), "VP LEIRIA": ("VP Leiria", None), "Est. Costa de Caparica": ("Estrada da Costa de Caparica", None), "Trecho da Circular Urbana": ("Circular Urbana", None), "CSB": ("CSB", "Circular Sul de Braga"), "VICEG": ("VICEG", "Via de Cintura Externa da Guarda")}
GESTAO = {"IP": "IP", "Município": "Municípios", "Concessão": "Concessão", "Subconcessão": "Subconcessão", "Subconcessão_corredor_IP_IC": "Subconcessão", "Outra": "Outra", "": "Sem indicação"}


def sem_duplicar(ls: list[LineString], passo=100.0, limite=70.0) -> float:
    """A extensão de uma estrada em quilómetros, sem contar duas vezes os troços com as duas faixas desenhadas em separado.

    Um ponto que tem, a menos de 70 metros e ao lado, outro traço da mesma estrada e com a mesma direção vale metade."""
    P, D, ids, pos, peso = [], [], [], [], []
    for i, l in enumerate(ls):
        n = max(1, int(l.length // passo))
        s = (np.arange(n) + 0.5) * l.length / n
        p, q, r = (shapely.get_coordinates(shapely.line_interpolate_point(l, np.clip(s + d, 0, l.length))) for d in (0, 5, -5))
        v = q - r
        P.append(p); D.append(v / (np.hypot(v[:, 0], v[:, 1])[:, None] + 1e-9)); ids += [i] * n; pos += list(s); peso += [l.length / n] * n
    P, D, ids, pos, peso = np.vstack(P), np.vstack(D), np.array(ids), np.array(pos), np.array(peso)
    arvore, meio = shapely.STRtree(shapely.points(P)), np.ones(len(P))
    a, b = arvore.query(shapely.points(P), predicate="dwithin", distance=limite + passo / 2)
    u = P[b] - P[a]
    lado, frente = np.abs(u[:, 0] * D[a][:, 1] - u[:, 1] * D[a][:, 0]), np.abs((u * D[a]).sum(1))
    serve = (a != b) & ~((ids[a] == ids[b]) & (np.abs(pos[a] - pos[b]) < 1500)) & (np.abs((D[a] * D[b]).sum(1)) > 0.94) & (lado > 4) & (lado < limite) & (frente < passo)
    meio[np.unique(a[serve])] = 0.5
    return float((peso * meio).sum() / 1000)


def numero_na_estrada(a: dict) -> tuple[str, set[str]]:
    """O número de um troço e os outros que tem.

    O ficheiro dá o número do itinerário (IC7) também às estradas nacionais por onde ele há de passar enquanto não é construído, com o número delas em
    road1 a road4 (EN17). O IMT só conta como itinerário o que está feito como tal (701 km de IC com uma faixa; aqui, sem esses troços, 676): nesses
    troços vale o número da estrada nacional, que é o que está na estrada, e o itinerário fica de fora."""
    numero = re.sub(r"\s+", " ", a["roadnumber"]).strip()
    outros = [x for i in (1, 2, 3, 4) if (x := (a[f"road{i}"] or "").strip())]
    if re.fullmatch(r"(IP|IC)\d+", numero):
        nacional = next((x for x in outros if re.fullmatch(r"E[NR]\d+(-\d+)*[A-Z]?", x)), None)
        if nacional:
            return nacional, {x for x in outros if not re.fullmatch(r"(IP|IC)\d+", x)} - {nacional}
    return numero, set(outros)


class Rede:
    """O grafo de todas as estradas construídas, para seguir cada uma de ponta a ponta.

    O ficheiro da Infraestruturas de Portugal dá a cada troço um número (roadnumber) e, em road1 a road4, os outros números da mesma estrada: a EN2 é,
    em partes do percurso, a ER2 ou o IP3. A extensão de uma estrada é a do caminho entre as suas duas pontas, seguindo todos os troços
    que têm o número dela. Os poucos bocados sem número (rotundas, travessias de cidades, pontes) contam, mas só se a estrada for quase toda contínua."""

    TOQUE = 12.0  # metros: duas pontas mais perto do que isto são o mesmo cruzamento
    DESVIO = 30.0  # um metro fora da estrada «custa» trinta: só se sai dela quando não há outro caminho

    def __init__(self, regs):
        self.numeros, self.dono, ls, duas = [], [], [], []
        for a, g in regs:
            if g is None or a["estado"] != "Construído":
                continue
            numero, outros = numero_na_estrada(a)
            self.numeros.append((NOMES.get(numero, (numero,))[0], outros))
            for l in linhas(g):
                ls.append(l)
                self.dono.append(len(self.numeros) - 1)
                duas.append("+" in (a["n_vias"] or ""))  # «2+2»: cada sentido tem o seu traço
        # Corta-se cada linha onde a ponta de outra lhe toca
        pontas = shapely.points([c for l in ls for c in (l.coords[0], l.coords[-1])])
        p, i = shapely.STRtree(ls).query(shapely.buffer(pontas, self.TOQUE), predicate="intersects")
        cortes = collections.defaultdict(set)
        for a, b in zip(p, i):
            d = ls[b].project(pontas[a])
            if self.TOQUE < d < ls[b].length - self.TOQUE:
                cortes[b].add(round(d, 1))
        # As duas faixas de uma autoestrada só se tocam nas pontas. Ligam-se também onde uma delas tem um corte, para o caminho mais longo não ir por uma
        # e voltar pela outra
        faixas = []
        p, i = shapely.STRtree(ls).query(pontas, predicate="dwithin", distance=90)
        for a, b in zip(p, i):
            da = a // 2
            if da != b and duas[da] and duas[b] and self.numeros[self.dono[da]][0] == self.numeros[self.dono[b]][0]:
                d = ls[b].project(pontas[a])
                if self.TOQUE < d < ls[b].length - self.TOQUE and ls[b].distance(pontas[a]) > self.TOQUE:
                    cortes[b].add(round(d, 1))
                    faixas.append((pontas[a], ls[b].interpolate(round(d, 1))))
        self.segs, dono = [], []
        for k, l in enumerate(ls):
            ds = [0.0]
            for d in sorted(cortes[k]):
                if d - ds[-1] > 3:
                    ds.append(d)
            for a, b in zip(ds, [*ds[1:], l.length]):
                if b - a > 0.2:
                    self.segs.append(substring(l, a, b))
                    dono.append(self.dono[k])
        self.dono, self.comp = dono, [l.length for l in self.segs]
        pontos = np.array([c for l in self.segs for c in (l.coords[0], l.coords[-1])])
        pai = list(range(len(pontos)))

        def acha(a):
            while pai[a] != a:
                pai[a] = pai[pai[a]]
                a = pai[a]
            return a

        geo = shapely.points(pontos)
        for a, b in zip(*shapely.STRtree(geo).query(geo, predicate="dwithin", distance=self.TOQUE + 3)):
            a, b = acha(a), acha(b)
            if a != b:
                pai[max(a, b)] = min(a, b)
        if faixas:
            arvore = shapely.STRtree(geo)
            for a, b in zip(arvore.nearest([a for a, _ in faixas]), arvore.nearest([b for _, b in faixas])):
                a, b = acha(a), acha(b)
                if a != b:
                    pai[max(a, b)] = min(a, b)
        self.no = [acha(k) for k in range(len(pontos))]
        self.pontos, self.vizinhos = pontos, collections.defaultdict(list)
        for k, c in enumerate(self.comp):
            a, b = self.no[2 * k], self.no[2 * k + 1]
            self.vizinhos[a].append((b, c, k))
            self.vizinhos[b].append((a, c, k))
        self.por_numero = collections.defaultdict(set)
        for k, d in enumerate(self.dono):
            for n in {self.numeros[d][0], *self.numeros[d][1]}:
                self.por_numero[n].add(k)

    def caminhos(self, origens, dela: set[int], quadro) -> tuple[dict, dict]:
        x0, y0, x1, y1 = quadro
        dist, veio, fila = {o: 0.0 for o in origens}, {}, [(0.0, o) for o in origens]
        while fila:
            d, u = heapq.heappop(fila)
            if d > dist[u]:
                continue
            for w, c, k in self.vizinhos[u]:
                x, y = self.pontos[w]
                if not (x0 < x < x1 and y0 < y < y1):
                    continue
                n = d + (c if k in dela else c * self.DESVIO)
                if n < dist.get(w, math.inf):
                    dist[w], veio[w] = n, (u, k)
                    heapq.heappush(fila, (n, w))
        return dist, veio

    def seguir(self, numeros: set[str]) -> dict | None:
        """O caminho entre as duas pontas mais afastadas da estrada: os troços por ordem, os quilómetros e a parte que tem mesmo o número dela."""
        dela = set().union(*(self.por_numero[n] for n in numeros))
        if not dela:
            return None
        nos = sorted({v for k in dela for v in (self.no[2 * k], self.no[2 * k + 1])})
        ps = self.pontos[nos]
        # Numa autoestrada, a ponta de uma faixa e a da outra, ao lado, são o mesmo sítio: sem isto, o caminho mais longo ia por uma e voltava pela outra
        geo, ao_lado = shapely.points(ps), collections.defaultdict(list)
        for a, b in zip(*shapely.STRtree(geo).query(geo, predicate="dwithin", distance=150)):
            ao_lado[nos[a]].append(nos[b])
        quadro = (*(ps.min(0) - 15_000), *(ps.max(0) + 15_000))
        ponta = nos[0]
        for _ in range(4):
            dist, veio = self.caminhos(ao_lado[ponta], dela, quadro)
            perto = {v: min(dist.get(u, math.inf) for u in ao_lado[v]) for v in nos if v in dist}
            outra = max(perto, key=perto.get)
            ponta, antes = min(ao_lado[outra], key=lambda u: dist.get(u, math.inf)), ponta
        # (na última volta, «antes» é a origem e «ponta» o destino)
        ordem_, v = [], ponta
        while v in veio:
            v, k = veio[v]
            ordem_.append(k)
        ordem_.reverse()
        antes = v
        total = sum(self.comp[k] for k in ordem_)
        return {"km": total / 1000, "parte": sum(self.comp[k] for k in ordem_ if k in dela) / total if total else 0.0, "segs": ordem_, "dela": dela, "pontas": (self.pontos[antes], self.pontos[ponta])}


CONTINUA = 0.95  # abaixo disto, a estrada tem buracos a mais para se dizer quanto mede de ponta a ponta


def concelhos_do_continente(pasta: Path) -> tuple[shapely.STRtree, list, list[str]]:
    f = next(pasta.glob("Continente_*.gpkg"))
    c = sqlite3.connect(f)
    tm = next(t for (t,) in c.execute("select table_name from gpkg_contents") if t.endswith("_municipios"))
    ms = [(n, de_gpkg(b)) for n, b in c.execute(f"select municipio, geom from {tm}")]
    c.close()
    return shapely.STRtree([g for _, g in ms]), [g for _, g in ms], [n for n, _ in ms]


def percursos(regs, lista: list[dict], pasta: Path) -> tuple[list[dict], list]:
    """As estradas inteiras: a EN125 junta os troços EN125 e ER125 e os que hoje também são o IC4."""
    rede, (arvore, _, nomes) = Rede(regs), concelhos_do_continente(pasta)
    oficiais = json.loads((CATALOGO / "extensoes-oficiais.json").read_text(encoding="utf-8"))["estradas"]
    grupos: dict[str, list[int]] = collections.defaultdict(list)
    for i, e in enumerate(lista):
        grupos[re.sub(r"^ER(?=\d)", "EN", e["n"])].append(i)
    saida, detalhe, sem = [], [], []
    for chave, membros in grupos.items():
        proprios = {lista[i]["n"] for i in membros}
        r = rede.seguir(proprios)
        if r is None:  # só em obra ou em projeto
            p = {"n": lista[membros[0]]["n"], "m": membros, "km": None}
        else:
            autoestrada = lista[membros[0]]["c"] == "A"
            inteira = r["parte"] >= CONTINUA
            if autoestrada and inteira and abs(r["km"] - lista[membros[0]]["km"]) > max(0.6, 0.03 * r["km"]):
                print(f"{chave}: {r['km']:.1f} km de ponta a ponta, {lista[membros[0]]['km']} km somados")
            p = {"n": chave if chave in proprios else lista[membros[0]]["n"], "m": membros,
                 # Nas autoestradas, a soma do que está construído (a A13 tem duas partes); nas outras, só de ponta a ponta
                 "km": round(lista[membros[0]]["km"]) if autoestrada else round(r["km"]) if inteira and r["km"] >= 0.95 else round(r["km"], 1) if inteira else None}
            if chave in oficiais:
                p |= {"km": oficiais[chave]["km"], "oficial": [oficiais[chave]["fonte"], oficiais[chave]["url"]]}
            if p["km"] is None:
                sem.append(f"{chave} ({r['parte'] * 100:.0f} %)")
            else:
                onde = [nomes[int(arvore.nearest(shapely.points(q)))] for q in r["pontas"]]
                # A partir de Lisboa; nas outras, de norte para sul ou de oeste para leste
                (xa, ya), (xb, yb) = r["pontas"]
                if "Lisboa" in onde and onde[0] != onde[1]:
                    ao_contrario = onde[1] == "Lisboa"
                else:
                    ao_contrario = yb > ya if abs(ya - yb) > abs(xa - xb) else xb < xa
                if ao_contrario:
                    onde.reverse()
                p["de"], p["ate"] = onde
                # Os números que a sinalização tem ao longo do percurso, em percentagem
                c = collections.Counter()
                for k in r["segs"]:
                    n = rede.numeros[rede.dono[k]][0]
                    c[n if re.fullmatch(r"(A|IP|IC|EN|ER)\d+(-\d+)*[A-Z]?", n) or n in proprios else ""] += rede.comp[k]
                t = sum(c.values())
                p["partes"] = [[n, round(v / t * 100)] for n, v in c.most_common() if n and v / t >= 0.015]
            # O desenho do que não está nos troços com o número da própria estrada: os troços com outro número e as pontes entre eles
            de_outra = juntar([rede.segs[k] for k in (r["segs"] if p["km"] is not None else r["dela"]) if k in r["dela"] and rede.numeros[rede.dono[k]][0] not in proprios])
            ligacao = juntar([rede.segs[k] for k in r["segs"] if k not in r["dela"]]) if p["km"] is not None else []
            p["o"] = [[t for l in de_outra if l.length > 200 and (t := traco(l, 160))], [t for l in ligacao if l.length > 120 and (t := traco(l, 160))]]
            detalhe.append([[t for l in de_outra if (t := traco(l, 20))], [t for l in ligacao if (t := traco(l, 20))]])
        if r is None:
            p["o"] = [[], []]
            detalhe.append([[], []])
        for i in membros:
            lista[i]["p"] = len(saida)
        saida.append(p)
    print(len(saida), "percursos;", len(saida) - len(sem), "com extensão. Sem ela:", ", ".join(sem))
    return saida, detalhe


def ordem(nome: str):
    return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", nome)]


def estradas(pasta: Path, url: str, data: str) -> tuple[dict, dict]:
    regs = ler_shp(descarregar(url, pasta / f"estradas-{data}.zip"), "Rede_Rodoviaria")
    grupos: dict[str, dict] = {}
    for a, g in regs:
        if g is None or a["categoria"] in ("Ramos de Ligação", "Caminho Paralelo", ""):
            continue
        numero = numero_na_estrada(a)[0]
        m = re.fullmatch(r"(A|IP|IC|EN|ER)\d+(-\d+)*[A-Z]?", numero)
        nome = None
        if numero in NOMES:
            numero, nome = NOMES[numero]
        antiga = re.fullmatch(r"EX(IP|IC)(\d+)", numero)
        if antiga:
            numero, nome = f"Antigo {antiga[1]}{antiga[2]}", None
        if re.fullmatch(r"[Aa]cessos?( .*)?|[Ll]iga[cç][ãa]o.*|LigaçãoIC6|Rest.*|R(ua|amal) .*|Lig\. .*", numero):
            continue  # ligações sem número, com algumas centenas de metros
        classe = m[1] if m else "A" if a["categoria"] == "Auto-estrada" else ("ER" if a["categoria"] == "Estrada Regional" else "EN")
        e = grupos.setdefault(numero, {"classe": classe, "nome": nome, "feito": [], "falta": [], "gestao": collections.defaultdict(list), "vias": set(), "distritos": set(), "tambem": collections.Counter()})
        ls = linhas(g)
        if a["estado"] == "Construído":
            e["feito"] += ls
            e["gestao"][GESTAO.get(a["gestao"], "Outra")] += ls
            if a["n_vias"]:
                e["vias"].add(a["n_vias"])
            e["distritos"].add(a["distrito"].title().replace(" Do ", " do "))
        elif a["estado"] in ("Em Projeto", "Em Construção"):
            e["falta"].append((a["estado"], ls))
        # O itinerário de que cada autoestrada faz parte (a A37 é o IC19, a A1 é parte do IP1)
        if classe == "A" and a["estado"] == "Construído" and re.fullmatch(r"(IP|IC)\d+", a["road1"] or ""):
            e["tambem"][a["road1"]] += sum(l.length for l in ls)
    lista, geral, detalhe, total = [], [], [], collections.Counter()
    for numero, e in sorted(grupos.items(), key=lambda kv: ([c for c, _ in CLASSES].index(kv[1]["classe"]), ordem(kv[0]))):
        feito = juntar(e["feito"])
        em = {k: juntar([l for s, ls in e["falta"] if s == k for l in ls]) for k in ("Em Construção", "Em Projeto")}
        if not feito and not any(em.values()):
            continue
        km = sem_duplicar(feito) if feito else 0.0
        if km < 0.05 and not any(em.values()):
            continue  # um resto de poucos metros, sem desenho
        total[e["classe"]] += km
        tudo = sum(l.length for l in e["feito"])
        tambem = sorted((k for k, m in e["tambem"].items() if m > 0.4 * tudo), key=ordem)
        por = {k: sem_duplicar(v) for k, v in e["gestao"].items() if v}
        soma = sum(por.values()) or 1
        todos = shapely.MultiLineString(feito or [l for ls in em.values() for l in ls]).bounds
        lista.append({
            "n": numero, "c": e["classe"], **({"nome": e["nome"]} if e["nome"] else {}),
            "km": round(km, 1), "g": {k: round(v / soma * km, 1) for k, v in sorted(por.items(), key=lambda kv: -kv[1])},
            "v": sorted(e["vias"], key=lambda v: (sum(int(x) for x in v.split("+")), v)), "d": sorted(e["distritos"], key=lambda s: unicodedata.normalize("NFD", s)),
            **({"t": tambem} if tambem else {}),
            **{chave: round(sem_duplicar(ls), 1) for chave, ls in (("obra", em["Em Construção"]), ("projeto", em["Em Projeto"])) if ls and sum(l.length for l in ls) > 400},
            "b": [*grelha(todos[0], todos[3]), *grelha(todos[2], todos[1])],
        })
        geral.append([[t for l in feito if (l.length > 400 or len(feito) < 3) and (t := traco(l, 160))], [t for ls in em.values() for l in ls if l.length > 400 and (t := traco(l, 160))]])
        detalhe.append([[t for l in feito if (t := traco(l, 18))], [t for ls in em.values() for l in ls if l.length > 400 and (t := traco(l, 25))]])
    print({k: round(v) for k, v in total.items()}, "km;", len(lista), "estradas")
    inteiras, inteiras_detalhe = percursos(regs, lista, pasta)
    # As ilhas: a rede nacional só tem o continente; as estradas principais vêm das redes de transporte da DGT, sem número
    ilhas = {m.chave: {"larga": [], "outra": []} for m in ILHAS}
    for a, g in ler_shp(descarregar(DGT200, pasta / "dgt200.zip"), "Rodovia"):
        if g is None or g.bounds[0] > -12 or a["F_CODE"] != "AP030":
            continue
        for l in linhas(g):
            lon, lat = l.interpolate(0.5, normalized=True).coords[0]
            m = next((m for m in ILHAS if m.tem(lon, lat)), None)
            if m:
                ilhas[m.chave]["larga" if a["LTN"].split(".")[0] in ("4", "6") else "outra"].append(transform(m.lonlat, l))
    desenho = {tipo: [t for m in ILHAS for l in juntar(ilhas[m.chave][tipo]) if (t := traco(l, 25 * m.k))] for tipo in ("larga", "outra")}
    base = {"fonte": "Infraestruturas de Portugal, Rede Rodoviária Nacional (dados.gov.pt); Direção-Geral do Território, Redes de Transporte 1:200 000 (ilhas)", "versao": data}
    return {**base, "estradas": lista, "percursos": inteiras, "geral": geral, "ilhas": desenho}, {"versao": data, "detalhe": detalhe, "percursos": inteiras_detalhe}


# --- A ferrovia ------------------------------------------------------------------------------------------
def simples(s: str) -> str:
    s = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]", "", s)


def ler_gtfs(z: Path, f: str) -> list[dict]:
    with zipfile.ZipFile(z) as zz:
        return list(csv.DictReader(io.TextIOWrapper(zz.open(f), encoding="utf-8-sig")))


def ferrovia(pasta: Path, url: str, data: str) -> dict:
    regs = [(a, g) for a, g in ler_shp(descarregar(url, pasta / f"ferrovia-{data}.zip"), "Rede_Ferroviaria")]
    fora = set(json.loads((CATALOGO / "extensoes-oficiais.json").read_text(encoding="utf-8"))["ferrovia"]["fora_de_exploracao"])  # sem comboios: não constam do Diretório da Rede
    vias = [(a["designacao"], l) for a, g in regs if g is not None and a["designacao"] not in fora for l in linhas(g)]
    # Dois troços em exploração que faltam no desenho (ver a nota do ficheiro)
    ip = unary_union([l for _, l in vias]).buffer(60)
    for t in json.loads((CATALOGO / "ferrovia-trocos.json").read_text(encoding="utf-8"))["trocos"]:
        l = LineString(t["tm06"])
        if l.intersection(ip).length < l.length / 2:
            vias.append((t["linha"], l))
        else:
            print(t["linha"], "já vem com desenho completo: tirar de catalogo/ferrovia-trocos.json")
    nomes = json.loads((CATALOGO / "estacoes-nomes.json").read_text(encoding="utf-8"))["nomes"]
    est, de_quem = [], {}
    for op, u in GTFS.items():
        for s in ler_gtfs(descarregar(u, pasta / f"gtfs-{op.lower()}.zip"), "stops.txt"):
            x, y = TM06.transform(float(s["stop_lon"]), float(s["stop_lat"]))
            nome = re.sub(r"\s+", " ", s["stop_name"]).strip()
            nome = nomes.get(nome, nome).replace(" - ", "-")
            k = next((i for i, e in enumerate(est) if simples(e[0]) == simples(nome) and math.hypot(e[1] - x, e[2] - y) < 900), None)
            if k is None:
                k = len(est)
                est.append([nome, x, y])
            de_quem[f"{op}:{s['stop_id']}"] = k
    # O grafo: corta-se cada linha nas estações e nas junções
    pai: list[int] = []

    def acha(a: int) -> int:
        while pai[a] != a:
            pai[a] = pai[pai[a]]
            a = pai[a]
        return a

    def une(a: int, b: int) -> None:
        a, b = acha(a), acha(b)
        if a != b:
            pai[max(a, b)] = min(a, b)

    def novo() -> int:
        pai.append(len(pai))
        return len(pai) - 1

    cortes: dict[int, list[tuple[float, int]]] = collections.defaultdict(list)
    for _, x, y in est:
        k, p = novo(), Point(x, y)
        ds = [l.distance(p) for _, l in vias]
        for j, d in enumerate(ds):
            if d <= max(80, min(ds) + 1) and d < 400:
                cortes[j].append((vias[j][1].project(p), k))
    ligacoes = []
    pontas = []
    for j, (_, l) in enumerate(vias):
        for m, c in ((0.0, l.coords[0]), (l.length, l.coords[-1])):
            k = novo()
            cortes[j].append((m, k))
            pontas.append((k, Point(c), j))
    for k, p, j in pontas:
        perto = sorted((l.distance(p), i) for i, (_, l) in enumerate(vias) if i != j)
        juntas = [i for d, i in perto if d < 45] or ([perto[0][1]] if perto[0][0] < 1_000 else [])
        for i in juntas:
            l, q = vias[i][1], novo()
            m = l.project(p)
            cortes[i].append((m, q))
            if l.distance(p) < 45:
                une(k, q)
            else:
                ligacoes.append((k, q, LineString([p, l.interpolate(m)])))
    trocos = []
    for j, cs in cortes.items():
        cs.sort()
        g: list[tuple[float, int]] = []
        for m, k in cs:
            if g and m - g[-1][0] < 45:
                une(g[-1][1], k)
            else:
                g.append((m, k))
        trocos += [(a, b, j, substring(vias[j][1], ma, mb)) for (ma, a), (mb, b) in zip(g, g[1:])]
    trocos += [(a, b, -1, l) for a, b, l in ligacoes]
    trocos = [(acha(a), acha(b), j, l) for a, b, j, l in trocos if acha(a) != acha(b)]
    viz = collections.defaultdict(list)
    for i, (a, b, _, l) in enumerate(trocos):
        viz[a].append((b, l.length, i))
        viz[b].append((a, l.length, i))

    def caminho(o: int, d: int):
        fila, visto = [(0.0, o, -1, -1)], {}
        while fila:
            c, n, e, ant = heapq.heappop(fila)
            if n in visto:
                continue
            visto[n] = (e, ant, c)
            if n == d:
                s = []
                while n != o:
                    s.append(visto[n][0])
                    n = visto[n][1]
                return s[::-1], c
            for m, w, i in viz[n]:
                if m not in visto:
                    heapq.heappush(fila, (c + w, m, i, n))
        return None, None

    pares: dict[tuple[int, int], float] = {}
    for op in GTFS:
        ant = None
        for r in ler_gtfs(pasta / f"gtfs-{op.lower()}.zip", "stop_times.txt"):
            k = (r["trip_id"], de_quem[f"{op}:{r['stop_id']}"], float(r.get("shape_dist_traveled") or 0))
            if ant and ant[0] == k[0] and ant[1] != k[1]:
                pares.setdefault((min(ant[1], k[1]), max(ant[1], k[1])), abs(k[2] - ant[2]))
            ant = k
    feitos, sem, longe = {}, [], []
    for (a, b), d in sorted(pares.items()):
        c, m = caminho(acha(a), acha(b))
        if c is None:
            sem.append((est[a][0], est[b][0]))
            continue
        feitos[f"{a}-{b}"] = c
        if abs(m - d) > max(900, 0.08 * d):
            longe.append((est[a][0], est[b][0], round(m), round(d)))
    print(len(est), "estações;", len(trocos), "troços;", len(pares), "pares; sem caminho:", sem, "; diferenças com a CP:", longe)
    # O comprimento de cada linha e as estações por onde passa
    nomes_linhas = list(dict.fromkeys(n for n, _ in vias))
    oficial, info = json.loads((CATALOGO / "extensoes-oficiais.json").read_text(encoding="utf-8"))["ferrovia"]["km"], []
    for n in nomes_linhas:
        js = {j for j, (nn, _) in enumerate(vias) if nn == n}
        seg = [t for t in trocos if t[2] in js]
        nos = {acha(x) for t in seg for x in t[:2]}
        b = shapely.MultiLineString([l for nn, l in vias if nn == n]).bounds
        medido = sum(l.length for nn, l in vias if nn == n) / 1000
        if n not in oficial or abs(oficial[n] - medido) > max(1.5, 0.02 * medido):
            print(f"{n}: medidos {medido:.1f} km, no Diretório da Rede {oficial.get(n, 'não aparece')}")
        info.append([n, oficial.get(n, round(medido, 1)), [k for k in range(len(est)) if acha(k) in nos], [*grelha(b[0], b[3]), *grelha(b[2], b[1])]])
    return {
        "fonte": "Infraestruturas de Portugal, Rede Ferroviária Nacional (dados.gov.pt); Direção-Geral do Território (dois troços)", "versao": data,
        "linhas": info,
        "estacoes": [[n, *grelha(x, y)] for n, x, y in est],
        "codigos": de_quem,
        "trocos": [[acha(a), acha(b), nomes_linhas.index(vias[j][0]) if j >= 0 else -1, round(l.length), traco(l, 12) or codificar([grelha(*l.coords[0]), grelha(*l.coords[-1])])] for a, b, j, l in trocos],
        "nos": {str(k): acha(k) for k in range(len(est)) if acha(k) != k},
        "caminhos": feitos,
    }


def gravar(nome: str, d: dict) -> None:
    f = PASTA / nome
    f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(nome, round(f.stat().st_size / 1024), "KB")


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--pasta", type=Path, required=True, help="onde guardar os ficheiros descarregados")
    p.add_argument("--so-se-mudou", action="store_true", help="não faz nada se a Infraestruturas de Portugal não publicou ficheiros novos")
    a = p.parse_args()
    a.pasta.mkdir(parents=True, exist_ok=True)
    ue, de = recurso("rede-rodoviaria-nacional")
    uf, df = recurso("rede-ferroviaria-nacional")
    if a.so_se_mudou:
        antes = [json.loads((PASTA / f).read_text(encoding="utf-8")).get("versao") if (PASTA / f).exists() else None for f in ("estradas.json", "ferrovia.json")]
        if antes == [de, df]:
            print("Sem ficheiros novos da Infraestruturas de Portugal.")
            return 0
    gravar("mapa-portugal.json", pais(a.pasta))
    geral, detalhe = estradas(a.pasta, ue, de)
    gravar("estradas.json", geral)
    gravar("estradas-detalhe.json", detalhe)
    gravar("ferrovia.json", ferrovia(a.pasta, uf, df))
    return 0


if __name__ == "__main__":
    sys.exit(main())
