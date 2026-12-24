"""Gera o mapa de base da página /transportes: terra e água, limites dos municípios e nomes dos lugares.

Para Lisboa e para o Porto grava data/transportes/mapa-lisboa.json e data/transportes/mapa-porto.json, com:
  - a terra: os municípios da Carta Administrativa Oficial de Portugal (CAOP) juntos num só desenho, sem as águas
    de transição (os estuários do Tejo, do Sado e do Douro e a foz do Leça), para o mar e os rios se verem;
  - os limites entre municípios (só os que passam em terra);
  - o nome de cada município e de cada freguesia (a «designação simplificada» da CAOP, com o município), no ponto
    mais afastado dos limites, e a área, para decidir quais aparecem primeiro.

Fontes:
  - CAOP 2025 de Portugal continental, da Direção-Geral do Território (licença CC BY 4.0), em GeoPackage:
    https://geo2.dgterritorio.gov.pt/caop/CAOP_Continente_2025-gpkg.zip
  - Massas de água superficiais de transição de Portugal continental, da Agência Portuguesa do Ambiente (SNIAmb):
    https://sniambgeoviewer.apambiente.pt/Geodocs/shpzips/wise_vw_surfacewaterbody_transitional_ptcont.zip

Os desenhos são simplificados (Douglas-Peucker, 10 m) e gravados como «encoded polyline», em décimas de milésimo de
grau a partir do canto noroeste da caixa, como os traçados das linhas.

Os limites e a costa não mudam de um ano para o outro à escala deste mapa; corre-se à mão quando sair uma CAOP nova
(precisa de shapely e pyproj; não faz parte da compilação nem das recolhas):
    python3 -I scripts/mapa-base-transportes.py /caminho/Continente_CAOP2025.gpkg /caminho/wise_vw_surfacewaterbody_transitional_ptcont.shp
"""

from __future__ import annotations

import json
import sqlite3
import struct
import sys
from pathlib import Path

from pyproj import Transformer
from shapely import wkb
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Polygon, box
from shapely.ops import linemerge, polylabel, transform, unary_union  # noqa: F401 (transform: shapely 2.0)

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "transportes"
PASSO = 10_000
TOLERANCIA = 10.0  # metros

# A caixa de cada mapa: a das paragens de todas as redes da região, com folga para o mar e os vizinhos (o bastante
# para o mapa encher um ecrã largo ou um telemóvel ao alto sem se ver o fim da terra).
REGIOES = {
    "lisboa": {"caixa": (-10.05, 38.05, -7.85, 39.45), "nome": "Área Metropolitana de Lisboa"},
    "porto": {"caixa": (-9.15, 40.95, -8.05, 41.52), "nome": "Área Metropolitana do Porto"},
}

PARA_TM06 = Transformer.from_crs(4326, 3763, always_xy=True)
PARA_GRAUS = Transformer.from_crs(3763, 4326, always_xy=True)


def geometria(blob: bytes):
    """Uma geometria de GeoPackage: cabeçalho «GP», envelope opcional e WKB."""
    bandeiras = blob[3]
    envelope = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(bandeiras >> 1) & 7]
    return wkb.loads(bytes(blob[8 + envelope:]))


def ler_shp(caminho: Path) -> list[Polygon]:
    """Os polígonos (tipo 5) de um shapefile em graus, com os buracos no sítio."""
    dados = caminho.read_bytes()
    i, saida = 100, []
    while i < len(dados):
        _, comp = struct.unpack(">ii", dados[i:i + 8])
        i += 8
        rec = dados[i:i + comp * 2]
        i += comp * 2
        if struct.unpack("<i", rec[:4])[0] != 5:
            continue
        npartes, npontos = struct.unpack("<ii", rec[36:44])
        partes = list(struct.unpack(f"<{npartes}i", rec[44:44 + 4 * npartes]))
        base = 44 + 4 * npartes
        pts = [struct.unpack("<dd", rec[base + 16 * k: base + 16 * k + 16]) for k in range(npontos)]
        aneis = [Polygon(pts[a:b]).buffer(0) for a, b in zip(partes, partes[1:] + [npontos]) if b - a >= 4]
        # Nos shapefiles os anéis exteriores andam no sentido dos ponteiros do relógio e os buracos ao contrário;
        # a diferença simétrica dos anéis dá o polígono certo nos dois casos.
        forma = None
        for a in aneis:
            forma = a if forma is None else forma.symmetric_difference(a)
        if forma is not None and not forma.is_empty:
            saida.append(forma)
    return saida


def codificar(pontos: list[tuple[int, int]]) -> str:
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


def poligonos(g) -> list[Polygon]:
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [p for x in getattr(g, "geoms", []) for p in poligonos(x)]


def linhas(g) -> list[LineString]:
    if g.is_empty:
        return []
    if isinstance(g, LineString):
        return [g]
    if isinstance(g, MultiLineString):
        return list(g.geoms)
    return [l for x in getattr(g, "geoms", []) for l in linhas(x)]


def gerar(regiao: str, caop: sqlite3.Connection, agua_tm: list) -> dict:
    lon0, lat0, lon1, lat1 = REGIOES[regiao]["caixa"]
    grelha = lambda lon, lat: (round((lon - lon0) * PASSO), round((lat1 - lat) * PASSO))
    caixa_g = box(lon0, lat0, lon1, lat1)
    caixa_tm = transform(PARA_TM06.transform, caixa_g.segmentize(0.01))

    municipios = []
    for dtmn, nome, blob in caop.execute("select dtmn, municipio, geom from cont_municipios"):
        g = geometria(blob)
        if g.intersects(caixa_tm):
            municipios.append((dtmn, nome, g))
    freguesias = []
    for dtmnfr, curta, municipio, blob in caop.execute("select dtmnfr, designacao_simplificada, municipio, geom from cont_freguesias"):
        g = geometria(blob)
        if g.intersects(caixa_tm):
            freguesias.append((dtmnfr, curta, g, municipio))

    agua = unary_union([a for a in agua_tm if a.intersects(caixa_tm)])
    terra = unary_union([g for _, _, g in municipios]).difference(agua)
    terra_s = terra.simplify(TOLERANCIA, preserve_topology=True)
    # Limites entre municípios que passam em terra: os troços da CAOP entre freguesias de municípios diferentes
    # (os da costa e os do meio dos rios ficam de fora)
    tracos = []
    for d, e, blob in caop.execute("select ea_direita, ea_esquerda, geom from cont_trocos where significado_linha = 'Limite em Terra'"):
        if d[:4] != e[:4]:
            g = geometria(blob)
            if g.intersects(caixa_tm):
                tracos += linhas(g)
    interiores_s = linemerge(linhas(linemerge(tracos).intersection(terra))).simplify(TOLERANCIA, preserve_topology=True)

    em_graus = lambda g: transform(PARA_GRAUS.transform, g).intersection(caixa_g)
    aneis = []
    for p in poligonos(em_graus(terra_s)):
        for anel in [p.exterior, *p.interiors]:
            pts = [grelha(x, y) for x, y in anel.coords]
            limpos = [pts[0]] + [q for a, q in zip(pts, pts[1:]) if q != a]
            if len(limpos) >= 4:
                aneis.append(codificar(limpos[:-1]))
    limites = []
    for l in linhas(em_graus(interiores_s)):
        pts = [grelha(x, y) for x, y in l.coords]
        limpos = [pts[0]] + [q for a, q in zip(pts, pts[1:]) if q != a]
        if len(limpos) >= 2:
            limites.append(codificar(limpos))

    def rotulo(g) -> tuple[int, int] | None:
        maior = max(poligonos(g), key=lambda p: p.area)
        c = polylabel(maior, tolerance=20)
        lon, lat = PARA_GRAUS.transform(c.x, c.y)
        if not (lon0 < lon < lon1 and lat0 < lat < lat1):
            return None
        return grelha(lon, lat)

    nomes_m = []
    for dtmn, nome, g in sorted(municipios, key=lambda m: -m[2].area):
        r = rotulo(g)
        if r:
            nomes_m.append([dtmn, nome, r[0], r[1], round(g.area / 1e6, 1)])
    nomes_f = []
    for dtmnfr, curta, g, municipio in sorted(freguesias, key=lambda f: -f[2].area):
        r = rotulo(g)
        if r:
            nomes_f.append([dtmnfr, curta, r[0], r[1], round(g.area / 1e6, 2), municipio])

    return {
        "fonte": "Direção-Geral do Território, Carta Administrativa Oficial de Portugal (CAOP 2025); Agência Portuguesa do Ambiente, massas de água de transição",
        "licenca": "CC BY 4.0",
        "versao": "CAOP 2025",
        "regiao": REGIOES[regiao]["nome"],
        "caixa": [lon0, lat0, lon1, lat1],
        "passo": PASSO,
        "terra": aneis,
        "limites": limites,
        "municipios": nomes_m,
        "freguesias": nomes_f,
    }


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    caop = sqlite3.connect(sys.argv[1])
    agua = [transform(PARA_TM06.transform, p) for p in ler_shp(Path(sys.argv[2]))]
    PASTA.mkdir(parents=True, exist_ok=True)
    for regiao in REGIOES:
        dados = gerar(regiao, caop, agua)
        texto = json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
        (PASTA / f"mapa-{regiao}.json").write_text(texto + "\n", encoding="utf-8")
        pontos = sum(len(a) for a in dados["terra"])
        print(f"{regiao}: {len(dados['terra'])} anéis de terra, {len(dados['limites'])} limites, "
              f"{len(dados['municipios'])} municípios, {len(dados['freguesias'])} freguesias; {len(texto) // 1024} KB ({pontos} carateres de terra)")


if __name__ == "__main__":
    main()
