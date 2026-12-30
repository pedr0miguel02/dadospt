"""Os radares fixos de velocidade e os sítios das portagens, para o mapa da página /transportes: data/transportes/radares.json.

Vêm do OpenStreetMap (licença ODbL), por ser a fonte que se pode reutilizar sem autorização: a lista oficial dos radares está publicada pela ANSR
em radaresavista.pt, mas os termos desse site pedem autorização escrita para a reproduzir. A página diz que são dados do OpenStreetMap e liga à
lista oficial.

- Radares: os pontos «highway=speed_camera», com o limite de velocidade. Os que controlam a velocidade média são os que pertencem a uma relação
  «enforcement=average_speed». Dois aparelhos no mesmo sítio (um por sentido) ficam num só ponto.
- Portagens: as cabines («barrier=toll_booth») e os pórticos («highway=toll_gantry»), juntos por praça. O OpenStreetMap ainda tem pórticos de
  autoestradas que deixaram de ter portagem: só ficam os que estão junto de um troço da tabela de taxas do IMT (portagens.json).

A estrada de cada ponto é a mais próxima no desenho oficial da Infraestruturas de Portugal (estradas-detalhe.json).

    python web/scripts/preparar-radares.py [--ficheiro resposta.json]
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import shapely
from pyproj import Transformer
from shapely.geometry import LineString, Point

PASTA = Path(__file__).resolve().parents[2] / "data" / "transportes"
SAIDA = PASTA / "radares.json"
AGENTE = {"User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"}
SERVIDORES = ("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter")
PERGUNTA = """[out:json][timeout:170];area["ISO3166-1"="PT"][admin_level=2]->.p;
(node(area.p)["highway"="speed_camera"];relation(area.p)["type"="enforcement"]["enforcement"="average_speed"];nwr(area.p)["barrier"="toll_booth"];nwr(area.p)["highway"="toll_gantry"];);out center body;"""
#: A quantos metros da estrada fica, no máximo, um radar; e de um troço pago, um pórtico e uma praça (as praças ficam nos ramais dos nós)
PERTO, PORTICO, PRACA = 60, 120, 1500
MINIMO_RADARES, MINIMO_PORTAGENS = 140, 120
TM06 = Transformer.from_crs(4326, 3763, always_xy=True)


def ler_osm() -> dict:
    for tentativa in range(6):
        servidor = SERVIDORES[tentativa % len(SERVIDORES)]
        try:
            with urllib.request.urlopen(urllib.request.Request(servidor, data=urllib.parse.urlencode({"data": PERGUNTA}).encode(), headers=AGENTE), timeout=200) as r:
                d = json.load(r)
            if d.get("remark"):
                raise ValueError(d["remark"])
            return d
        except (OSError, ValueError) as erro:
            print(f"{servidor}: {erro}", file=sys.stderr)
            time.sleep(15 * (tentativa + 1))
    raise SystemExit("Nenhum servidor do OpenStreetMap respondeu.")


def descodificar(s: str) -> list[tuple[int, int]]:
    """O traço guardado (web/lib/transportesTipos.ts, descodificarTraco), nas unidades do mapa."""
    o, i, x, y = [], 0, 0, 0
    while i < len(s):
        q = []
        for _ in range(2):
            desvio = r = 0
            while True:
                b = ord(s[i]) - 63
                i += 1
                r |= (b & 31) << desvio
                desvio += 5
                if b < 32:
                    break
            q.append(~(r >> 1) if r & 1 else r >> 1)
        x, y = x + q[0], y + q[1]
        o.append((x, y))
    return o


def tracos() -> tuple[tuple[list, list], tuple[list, list]]:
    """As estradas e os troços com portagem, em metros (PT-TM06), com o nome de cada um."""
    x0, y1 = json.loads((PASTA / "mapa-portugal.json").read_text(encoding="utf-8"))["origem"]

    def linha(s: str) -> LineString | None:
        p = descodificar(s)
        return LineString([(x0 + a * 10, y1 - b * 10) for a, b in p]) if len(p) > 1 else None

    e, d = (json.loads((PASTA / f).read_text(encoding="utf-8")) for f in ("estradas.json", "estradas-detalhe.json"))
    est = [(g, r["n"]) for r, partes in zip(e["estradas"], d["detalhe"], strict=True) for s in partes[0] + partes[1] if (g := linha(s))]
    pag = [(g, i) for i, t in enumerate(json.loads((PASTA / "portagens.json").read_text(encoding="utf-8"))["trocos"]) if t[4] and (g := linha(t[4]))]
    return tuple(map(list, zip(*est))), tuple(map(list, zip(*pag)))


def juntar(pontos: list, distancia: float) -> list[list]:
    """Grupos de pontos em que cada um está a menos de `distancia` metros de outro do grupo."""
    grupos: list[list] = []
    for p in pontos:
        meus = [g for g in grupos if any(p["g"].distance(q["g"]) < distancia for q in g)]
        grupos = [g for g in grupos if g not in meus] + [[p, *(q for g in meus for q in g)]]
    return grupos


def limite(t: dict) -> int | None:
    m = re.match(r"\d{2,3}$", str(t.get("maxspeed", "")))
    return int(m[0]) if m and 30 <= int(m[0]) <= 120 else None


def montar(d: dict) -> dict:
    (vias, nomes), (pagos, quais) = tracos()
    ruas, taxas = shapely.STRtree(vias), shapely.STRtree(pagos)
    media = {m["ref"] for r in d["elements"] if r["type"] == "relation" and r.get("tags", {}).get("enforcement") == "average_speed" for m in r["members"]}
    radares, cabines = [], []
    for e in d["elements"]:
        t = e.get("tags", {})
        lon, lat = (e.get("lon"), e.get("lat")) if e["type"] == "node" else ((e.get("center") or {}).get("lon"), (e.get("center") or {}).get("lat"))
        if lon is None or not -10 < lon < -6:  # as ilhas ficam de fora: a rede da Infraestruturas de Portugal é a do continente
            continue
        p = {"g": Point(*TM06.transform(lon, lat)), "lon": lon, "lat": lat, "t": t}
        if t.get("highway") == "speed_camera":
            i = ruas.nearest(p["g"])
            if vias[i].distance(p["g"]) < PERTO:  # os das ruas ficam de fora: o mapa só tem a rede nacional
                radares.append(p | {"v": limite(t), "m": int(e["id"] in media), "e": nomes[i]})
        elif t.get("highway") == "toll_gantry" or t.get("barrier") == "toll_booth":
            portico = t.get("highway") == "toll_gantry"
            i = taxas.nearest(p["g"])
            # As cancelas de parques de estacionamento também se marcam como cabines de portagem
            if pagos[i].distance(p["g"]) < (PORTICO if portico else PRACA) and t.get("access") not in ("private", "no") and "parking" not in str(t):
                cabines.append(p | {"p": portico, "i": quais[i], "d": pagos[i].distance(p["g"])})
    saida = []
    for chave in {(r["v"], r["m"], r["e"]) for r in radares}:
        for g in juntar([r for r in radares if (r["v"], r["m"], r["e"]) == chave], 45):
            saida.append([round(sum(q["lon"] for q in g) / len(g), 5), round(sum(q["lat"] for q in g) / len(g), 5), chave[0], chave[1], chave[2]])
    pracas = []
    for g in juntar(cabines, 150):
        perto = min(g, key=lambda q: q["d"])
        nome = next((re.sub(r"\s*\([^)]*\)$", "", q["t"]["name"]).strip() for q in g if q["t"].get("name")), None)
        pracas.append([round(sum(q["lon"] for q in g) / len(g), 5), round(sum(q["lat"] for q in g) / len(g), 5), int(all(q["p"] for q in g)), perto["i"], nome])
    if len(saida) < MINIMO_RADARES or len(pracas) < MINIMO_PORTAGENS:
        raise SystemExit(f"Resposta incompleta: {len(saida)} radares e {len(pracas)} portagens")
    ordem = lambda x: [str(v) for v in x]  # noqa: E731
    return {"fonte": "OpenStreetMap", "licenca": "ODbL 1.0", "radares": sorted(saida, key=ordem), "portagens": sorted(pracas, key=ordem)}


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("--ficheiro", type=Path, help="uma resposta já descarregada")
    x = a.parse_args()
    d = montar(json.loads(x.ficheiro.read_text(encoding="utf-8")) if x.ficheiro else ler_osm())
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    igual = {k: v for k, v in antes.items() if k != "lido"} == d
    print(len(d["radares"]), "radares e", len(d["portagens"]), "portagens;", "sem alterações" if igual else "gravado")
    if not igual:
        SAIDA.write_text(json.dumps(d | {"lido": datetime.now(timezone.utc).strftime("%Y-%m-%d")}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
