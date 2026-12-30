"""De onde vem e para onde vai cada voo do mapa do espaço aéreo (página /espaco-aereo).

Os aviões não emitem a partida nem o destino: sabe-se o que o mesmo número de voo fez nas últimas semanas. O adsb.lol publica todos os dias o arquivo de tudo
o que os seus recetores captaram (GitHub, ODbL 1.0). Lê-se em corrente, sem o guardar, e fica o aeroporto onde cada voo que passou nas regiões portuguesas
começou e aquele onde acabou, nos últimos 28 dias.

Quando só se viu uma das pontas (sobre o oceano ou a América do Sul há poucos recetores), a outra vem da lista de rotas do Virtual Radar Server (GitHub, CC0),
mantida por voluntários, e só se o que se viu combinar com ela. A lista sozinha não chega: com os voos nunca vistos, falha um em cada dez.
A função que entrega as posições (web/api/avioes.mjs) só mostra a rota quando ela combina com a posição e o rumo do avião.

Saída: um só ficheiro, rotas.json, no ramo «rotas-voos» do repositório (.github/workflows/rotas-voos.yml), que tem sempre um só commit. Uso:

    python -m pipeline.rotas_voos --saida ../rotas --anterior ../anterior [--dias 2] [--dia 2026-12-28]
"""

from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
import math
import re
import tarfile
import urllib.error
import urllib.request
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from multiprocessing import Pool
from pathlib import Path
from typing import Any, Iterable, Iterator

RAIZ = Path(__file__).resolve().parents[2]
MAPA = RAIZ / "web" / "public" / "mapas" / "espaco-aereo.json"
NOMES = RAIZ / "data" / "aeroportos.json"
OUTROS_NOMES = Path(__file__).with_name("aeroportos_nomes.json")
ROBO = {"User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"}
ARQUIVO = "https://github.com/adsblol/globe_history_{a}/releases/download/v{d}-planes-readsb-{r}-0/v{d}-planes-readsb-{r}-0.tar.{p}"
LISTA = "https://codeload.github.com/vradarserver/standing-data/tar.gz/refs/heads/main"
GUARDA = 28
"""Um avião a menos disto de um aeroporto, e a menos de 3500 pés acima dele, está a sair de lá ou a chegar."""
RAIO, ALTURA = 14.0, 3500
"""Pista usada por voos comerciais: tem código IATA e pelo menos este número de rotas na lista."""
MINIMO_ROTAS = 10
"""Cada dia que passa, o que se viu conta menos: uma rota nova pesa tanto como a antiga ao fim de poucos dias. Ficam as rotas com pelo menos um quinto do peso."""
ESQUECE, QUOTA = 0.85, 0.2
"""Em quantos dias se tem de ver uma viagem para ela contar. Vista uma só vez, falha uma em cada vinte (aviões privados, desvios); em dois dias, quase nenhuma."""
MINIMO_DIAS = 2

Ponto = tuple[float, float]


def distancia(a: Ponto, b: Ponto) -> float:
    """Quilómetros pelo caminho mais curto; os pontos são (longitude, latitude)."""
    x, y, u, v = (math.radians(q) for q in (*a, *b))
    h = math.sin((v - y) / 2) ** 2 + math.cos(y) * math.cos(v) * math.sin((u - x) / 2) ** 2
    return 12742 * math.asin(min(1.0, math.sqrt(h)))


def dentro(p: list[list[float]], x: float, y: float) -> bool:
    d, j = False, len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > y) != (p[j][1] > y) and x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]:
            d = not d
        j = i
    return d


_REGIOES: list[list[list[float]]] = []


def regioes() -> list[list[list[float]]]:
    if not _REGIOES:
        _REGIOES.extend(json.loads(MAPA.read_text(encoding="utf-8"))["regioes"].values())
    return _REGIOES


def em_portugal(lon: float, lat: float) -> bool:
    return -45 < lon < -5 and 15 < lat < 46 and any(dentro(r, lon, lat) for r in regioes())


def normalizar(voo: str) -> str | None:
    """«TAP0123 » → «TAP123»: as três letras da companhia e o número sem os zeros da frente. Nulo se não for um voo comercial."""
    m = re.fullmatch(r"([A-Z]{3})(\d[A-Z0-9]{0,4})", voo.strip())
    if not m:
        return None
    n = m[2].lstrip("0")
    return m[1] + (n if n and n[0].isdigit() else "0" + n)


def viagens(bruto: bytes) -> list[dict[str, Any]]:
    """As viagens de um avião nesse dia que passaram nas regiões portuguesas. Formato «trace» do readsb: [segundos, lat, lon, altitude, nós, rumo, sinais, …, dados]."""
    try:
        d = json.loads(gzip.decompress(bruto) if bruto[:2] == b"\x1f\x8b" else bruto)
    except (OSError, ValueError):
        return []
    saida: list[dict[str, Any]] = []
    perna: list[list[Any]] = []

    def fechar() -> None:
        dentro_ = [p for p in perna if p[3] != "ground" and em_portugal(p[2], p[1])]
        if len(perna) < 4 or not dentro_:
            return
        # O número do voo muda com o avião ainda no chão: contam só os que emitiu no ar
        voos = Counter(p[8]["flight"].strip() for p in perna if p[3] != "ground" and len(p) > 8 and isinstance(p[8], dict) and p[8].get("flight"))
        voo = normalizar(voos.most_common(1)[0][0]) if voos else None
        if voo:
            passo = max(1, len(dentro_) // 5)
            saida.append({"voo": voo, "de": [perna[0][2], perna[0][1], perna[0][3]], "para": [perna[-1][2], perna[-1][1], perna[-1][3]],
                          "meio": [[p[2], p[1], p[3], p[5]] for p in dentro_[passo // 2::passo]][:6]})

    for p in d.get("trace") or []:
        if p[6] & 2 and perna:
            fechar()
            perna = []
        perna.append(p)
    fechar()
    return saida


class _Corrente(io.RawIOBase):
    """As partes do arquivo, umas a seguir às outras, como se fossem um só ficheiro."""

    def __init__(self, enderecos: Iterable[str]):
        self._enderecos, self._atual = list(enderecos), None

    def readable(self) -> bool:
        return True

    def readinto(self, b: Any) -> int:
        while True:
            if self._atual is None:
                if not self._enderecos:
                    return 0
                self._atual = urllib.request.urlopen(urllib.request.Request(self._enderecos.pop(0), headers=ROBO), timeout=120)
            x = self._atual.read(len(b))
            if x:
                b[: len(x)] = x
                return len(x)
            self._atual = None


def _existe(url: str) -> bool:
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=ROBO, method="HEAD"), timeout=60):
            return True
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return False
        raise


def ler_dia(dia: date) -> list[dict[str, Any]] | None:
    """Todas as viagens desse dia, ou nulo se o arquivo ainda não foi publicado."""
    for replica in ("prod", "staging"):
        partes = []
        for p in ("aa", "ab", "ac", "ad"):
            url = ARQUIVO.format(a=dia.year, d=dia.strftime("%Y.%m.%d"), r=replica, p=p)
            if not _existe(url):
                break
            partes.append(url)
        if partes:
            break
    else:
        return None

    def ficheiros() -> Iterator[bytes]:
        with tarfile.open(fileobj=io.BufferedReader(_Corrente(partes), 1 << 20), mode="r|") as t:
            for m in t:
                if m.isfile() and "traces/" in m.name and m.name.endswith(".json") and (f := t.extractfile(m)):
                    yield f.read()

    with Pool() as p:
        return [v for r in p.imap_unordered(viagens, ficheiros(), chunksize=32) for v in r]


def ler_lista() -> tuple[dict[str, dict[str, Any]], dict[str, list[str]]]:
    """Os aeroportos e as rotas do Virtual Radar Server."""
    with urllib.request.urlopen(urllib.request.Request(LISTA, headers=ROBO), timeout=300) as r:
        b = r.read(80_000_000)
    aeroportos: dict[str, dict[str, Any]] = {}
    rotas: dict[str, list[str]] = {}
    with tarfile.open(fileobj=io.BytesIO(b), mode="r:gz") as t:
        for m in t:
            pasta = m.name.split("/")[1:2]
            if not m.isfile() or not m.name.endswith(".csv") or pasta not in (["airports"], ["routes"]) or not (f := t.extractfile(m)):
                continue
            for x in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig")):
                if pasta == ["routes"]:
                    rotas[x["Callsign"]] = x["AirportCodes"].split("-")
                elif x["ICAO"] and x["Latitude"] and x["Longitude"]:
                    aeroportos[x["ICAO"]] = {"iata": x["IATA"], "nome": x["Name"], "local": x["Location"], "pais": x["CountryISO2"], "lon": float(x["Longitude"]), "lat": float(x["Latitude"]), "pes": float(x["AltitudeFeet"] or 0)}
    if len(aeroportos) < 5000 or len(rotas) < 200_000:
        raise ValueError(f"Lista de rotas incompleta: {len(aeroportos)} aeroportos, {len(rotas)} rotas")
    return aeroportos, rotas


class Pistas:
    """Encontra o aeroporto comercial de onde um avião está a sair ou onde está a chegar."""

    def __init__(self, aeroportos: dict[str, dict[str, Any]], rotas: dict[str, list[str]]):
        usos = Counter(a for r in rotas.values() for a in r)
        self.a = aeroportos
        self.grelha: dict[tuple[int, int], list[str]] = {}
        for k, x in aeroportos.items():
            if x["iata"] and usos[k] >= MINIMO_ROTAS:
                self.grelha.setdefault((math.floor(x["lon"]), math.floor(x["lat"])), []).append(k)

    def no_caminho(self, de: str, para: str, onde: list[float]) -> bool:
        a, b, p = ((self.a[de]["lon"], self.a[de]["lat"]), (self.a[para]["lon"], self.a[para]["lat"]), (onde[0], onde[1]))
        return distancia(a, p) + distancia(p, b) <= distancia(a, b) * 1.08 + 60

    def perto(self, ponto: list[Any]) -> str | None:
        lon, lat, alt = ponto
        if alt is None:
            return None
        i, j = math.floor(lon), math.floor(lat)
        perto = [(distancia((lon, lat), (self.a[k]["lon"], self.a[k]["lat"])), k) for a in (-1, 0, 1) for b in (-1, 0, 1) for k in self.grelha.get((i + a, j + b), [])]
        d, k = min(perto, default=(1e9, ""))
        return k if d < RAIO and (0 if alt == "ground" else alt) <= self.a[k]["pes"] + ALTURA else None


NADA = "----"


def pernas_da_lista(rota: list[str]) -> list[tuple[str, str]]:
    return [(a, b) for a, b in zip(rota, rota[1:]) if len(a) == len(b) == 4 and a != b]


def vistas_do_dia(lista: list[dict[str, Any]], pistas: Pistas, rotas: dict[str, list[str]]) -> dict[str, str]:
    """O que se viu de cada voo: «LPPTLFPO».

    Quando só se viu uma ponta, a outra é a da lista, em minúsculas («sbgrLPPT»), se o sítio onde o avião começou ou deixou de ser captado ficar no caminho
    entre as duas; se não ficar, fica «----LPPT», que diz que a lista não serve para este voo.
    """
    saida: dict[str, str] = {}
    for v in lista:
        de, para = pistas.perto(v["de"]), pistas.perto(v["para"])
        if de and para and de != para:
            saida[v["voo"]] = de + para
        elif (de or para) and de != para and v["voo"] not in saida:
            onde = (v["para"] if de else v["de"])[:2]
            servem = [(a, b) for a, b in pernas_da_lista(rotas.get(v["voo"], [])) if (a == de or b == para) and a in pistas.a and b in pistas.a and pistas.no_caminho(a, b, onde)]
            saida[v["voo"]] = (de or (servem[0][0].lower() if len(servem) == 1 else NADA)) + (para or (servem[0][1].lower() if len(servem) == 1 else NADA))
    return saida


def montar(dias: dict[str, dict[str, str]], aeroportos: dict[str, dict[str, Any]], rotas: dict[str, list[str]], nomes: dict[str, list[Any]]) -> dict[str, Any]:
    """O ficheiro do site: em «rotas», cada voo tem as rotas que costuma fazer, da mais vista para a menos vista."""
    ultimo = date.fromisoformat(max(dias))
    pesos: dict[str, dict[str, float]] = {}
    vezes: Counter[str] = Counter()
    meias: dict[str, list[str]] = {}
    for dia, voos in dias.items():
        peso = ESQUECE ** (ultimo - date.fromisoformat(dia)).days
        for voo, r in voos.items():
            if r.isupper() and NADA not in r:
                pesos.setdefault(voo, {})[r] = pesos.get(voo, {}).get(r, 0.0) + peso
                vezes[voo] += 1
            else:
                meias.setdefault(voo, []).append(r)
    vistas: dict[str, list[str]] = {}
    for voo, c in pesos.items():
        fica = [r for r, x in sorted(c.items(), key=lambda y: -y[1]) if x >= QUOTA * sum(c.values())]
        if vezes[voo] >= MINIMO_DIAS or (fica[0][:4], fica[0][4:]) in pernas_da_lista(rotas.get(voo, [])):
            vistas[voo] = fica
    for voo, m in meias.items():
        # Só com uma ponta, tudo o que se viu tem de estar de acordo com a mesma viagem da lista
        if voo not in pesos and len(m) >= MINIMO_DIAS and len({r.upper() for r in m}) == 1 and NADA not in m[0]:
            vistas[voo] = [m[0].upper()]
    vistas = {v: r for v, r in vistas.items() if all(p[i:i + 4] in aeroportos for p in r for i in (0, 4))}
    usados = {p[i:i + 4] for r in vistas.values() for p in r for i in (0, 4)}
    a = {}
    for k in sorted(usados):
        x, n = aeroportos[k], nomes.get(k)
        a[k] = [n[0] if n else x["local"] or x["nome"], n[1] if n else x["pais"], x["iata"], round(x["lon"], 3), round(x["lat"], 3)]
    return {"v": 1, "de": min(dias), "ate": max(dias), "aeroportos": a, "rotas": {k: "".join(v[:4]) for k, v in sorted(vistas.items())}}


def ler_nomes() -> dict[str, list[Any]]:
    n = json.loads(OUTROS_NOMES.read_text(encoding="utf-8")) if OUTROS_NOMES.exists() else {}
    return {**n, **{k: v[:2] for k, v in json.loads(NOMES.read_text(encoding="utf-8")).items() if k != "_"}}


def principal() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--saida", required=True, type=Path)
    p.add_argument("--anterior", type=Path)
    p.add_argument("--dias", type=int, default=2, help="quantos dias novos se leem, no máximo")
    p.add_argument("--dia", type=date.fromisoformat, action="append")
    o = p.parse_args()
    hoje = datetime.now(timezone.utc).date()
    antes = o.anterior / "dias.json" if o.anterior else None
    dias: dict[str, dict[str, str]] = json.loads(antes.read_text(encoding="utf-8")) if antes and antes.exists() else {}
    dias = {d: v for d, v in dias.items() if (hoje - date.fromisoformat(d)).days <= GUARDA}
    aeroportos, rotas = ler_lista()
    pistas, lidos = Pistas(aeroportos, rotas), 0
    for dia in o.dia or [hoje - timedelta(days=i) for i in range(1, 8)]:
        if dia.isoformat() in dias or lidos >= o.dias:
            continue
        v = ler_dia(dia)
        if v is None:
            print(f"{dia}: ainda não publicado")
            continue
        lidos += 1
        d = vistas_do_dia(v, pistas, rotas)
        # Um dia normal tem mais de mil; muito menos quer dizer que o arquivo ficou incompleto
        inteiras = sum(r.isupper() and NADA not in r for r in d.values())
        if inteiras < 300:
            print(f"::warning::{dia}: só {inteiras} voos com partida e chegada, em {len(v)} viagens; não se guarda")
            continue
        dias[dia.isoformat()] = dict(sorted(d.items()))
        print(f"{dia}: {len(v)} viagens, {inteiras} voos com partida e chegada")
    if not dias:
        raise SystemExit("Sem nenhum dia de viagens vistas")
    f = montar(dias, aeroportos, rotas, ler_nomes())
    o.saida.mkdir(parents=True, exist_ok=True)
    for nome, x in (("rotas.json", f), ("dias.json", dict(sorted(dias.items())))):
        (o.saida / nome).write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(f['rotas'])} voos em {len(dias)} dias, {len(f['aeroportos'])} aeroportos")


if __name__ == "__main__":
    principal()
