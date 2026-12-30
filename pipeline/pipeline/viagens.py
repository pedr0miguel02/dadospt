"""Horários de todas as empresas para o mapa «Em movimento» e para os itinerários, em ficheiros pequenos para o browser.

Junta os horários oficiais em GTFS dos próximos dias (Carris Metropolitana, Metro de Lisboa, Fertagus, Transtejo Soflusa, MobiCascais,
TCB, UNIR, empresas da Madeira e do Alto Tâmega, publicados pela TML na plataforma GO; Carris; STCP) com os que o site já recolhe em
data/transportes (CP e Metro do Porto), encosta cada percurso ao mapa e calcula os transbordos a pé pelas ruas.

O resultado divide-se em partes, para cada visita só descarregar o que usa: a «base» (metro, comboios e barcos de todo o país) e uma
parte por zona (autocarros e elétricos). Cada parte tem a rede, as viagens de cada um dos oito dias e os transbordos a pé. O índice
(indice.json) diz que ficheiros são. Ficam no ramo «horarios», que tem sempre um só commit (.github/workflows/horarios-transportes.yml),
e o site lê-os por /fonte/horarios/ (web/api/horarios.mjs).

Corre com:  python -m pipeline.viagens --saida ../horarios
"""
from __future__ import annotations

import argparse
import collections
import datetime as dt
import gzip
import hashlib
import json
import math
import re
import shutil
import sys
import time
import urllib.request
import zipfile
from pathlib import Path

import duckdb
import numpy as np
from numba import njit
from pyproj import Transformer
from scipy.spatial import cKDTree
from shapely import LineString

RAIZ = Path(__file__).resolve().parents[2]
TRANSPORTES, BASE = RAIZ / "data" / "transportes", RAIZ / "web" / "mapa-base"
AGENTE = {"User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"}
HUB = "https://go.tmlmobilidade.pt/hub/api/v1/Y4FLB/plans/gtfs"
CARRIS = "https://gateway.carris.pt/gateway/gtfs/api/v2.8/GTFS"
STCP = "https://dadosabertos.cm-porto.pt/api/3/action/package_show?id=horarios-paragens-e-rotas-stcp"
DIAS = 9  # ontem (para as viagens que passam da meia-noite), hoje e mais sete

EMPRESAS = [("ML", "Metro de Lisboa"), ("MP", "Metro do Porto"), ("CP", "CP"), ("FT", "Fertagus"), ("CA", "Carris"), ("CM", "Carris Metropolitana"), ("ST", "STCP"), ("UN", "UNIR"),
            ("MC", "MobiCascais"), ("TB", "TCB"), ("TT", "Transtejo Soflusa"), ("HF", "Horários do Funchal"), ("CAM", "CAM"), ("SI", "SIGA Rodoeste"), ("FL", "Flaviamobil")]
INDICE = {e: i for i, (e, _) in enumerate(EMPRESAS)}
AGENCIAS = {"IA2N9": "ML", "7NTB1": "FT", "LA77N": "CM", "BNA17": "CM", "YA15B": "CM", "A2L1N": "CM", "HF16N": "MC", "A3H3M": "TB", "LTP61": "TT", "1H6XC": "UN", "8NDX4": "UN", "KJTOU": "UN",
            "VZAS3": "UN", "OP1VZ": "UN", "REUCE": "HF", "GFQYB": "CAM", "4R614": "SI", "NIRIC": "FL"}
LINHAS_ML = {"Am": "Amarela", "Az": "Azul", "Vd": "Verde", "Vm": "Vermelha"}
TIPOS_CP = {"AP": "Alfa Pendular", "IC": "Intercidades", "IR": "InterRegional", "R": "Regional", "U": "Urbano"}
#: Empresas cujas posições em direto trazem o código da viagem: só destas vale a pena levar os códigos.
COM_CODIGO = {"ML", "FT", "CM", "MC", "TT", "UN", "HF", "CAM", "SI", "FL", "CA"}
#: Mínimo de viagens num dia útil: abaixo disto a recolha veio incompleta e não se publica.
MINIMOS = {"ML": 700, "CP": 700, "FT": 80, "CA": 5000, "CM": 12000, "ST": 2500, "TT": 200, "HF": 900}


def feriado(d: dt.date) -> bool:
    """Feriados nacionais (Código do Trabalho, art. 234.º)."""
    a, b, c = d.year % 19, d.year // 100, d.year % 100
    e = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
    f = (32 + 2 * (b % 4) + 2 * (c // 4) - e - c % 4) % 7
    m = e + f - 7 * ((a + 11 * e + 22 * f) // 451) + 114
    pascoa = dt.date(d.year, m // 31, m % 31 + 1)
    return d in {pascoa, pascoa - dt.timedelta(2), pascoa + dt.timedelta(60)} or (d.month, d.day) in {(1, 1), (4, 25), (5, 1), (6, 10), (8, 15), (10, 5), (11, 1), (12, 1), (12, 8), (12, 25)}


# ---------- nomes ----------
SIGLAS = {"IPO", "ISEP", "FEUP", "CTT", "EDP", "GNR", "PSP", "RTP", "ISCAP", "FEP", "FCUP", "FLUP", "USF", "UCSP", "EB", "ES", "BCG", "IMTT", "APDL", "CPN", "CMM", "AKI", "IKEA", "II", "III", "IV", "VI", "VII", "XXI", "XX",
          "XXIII", "SEA", "CP", "AEP", "SRR", "ISMAI", "ISPA", "ESAN", "CESPU", "TUAZ", "SDR", "SMTCB"}
LIGACOES = {"DA", "DE", "DO", "DAS", "DOS", "E", "À", "AO"}


def titulo(s: str | None) -> str:
    """Nomes em maiúsculas passam a minúsculas com inicial; os outros ficam como a empresa os escreve."""
    s = re.sub(r"\s+", " ", (s or "").replace("´", "’").strip().rstrip("*")).strip()
    s = re.sub(r"(?<=\d)\.(?= (?:Maio|Dezembro))", ".º", s)

    def fim(x: str) -> str:
        x = re.sub(r"(?<= )(?:D[aeo]s?|E|Ao|À)(?= )", lambda m: m[0].lower(), x)
        return re.sub(r"(?<=[A-Za-zÀ-ÿ]{2}\.)(?=[A-ZÀ-Ý])", " ", x)

    if not s.replace("º", "").replace("ª", "").isupper():
        return fim(s)

    def palavra(m: re.Match) -> str:
        p, meio = m[0], m.start() > 0
        if p in "ºª" or p in SIGLAS:
            return p
        if meio and (p in LIGACOES or (p == "D" and s[m.end():m.end() + 1] in "'’" and s[m.end():m.end() + 1])):
            return p.lower()
        return p.capitalize()

    return fim(re.sub(r"[^\W\d_]+", palavra, s))


def codigo(viagem: str) -> int:
    """24 bits do código da viagem (FNV-1a): os mesmos que web/api/veiculos.mjs envia."""
    h = 0x811C9DC5
    for b in viagem.encode():
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return (h >> 24 ^ h) & 0xFFFFFF


# ---------- recolha ----------
def obter(url: str, destino: Path, minimo: int) -> Path:
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=180) as r, destino.open("wb") as f:
                while bloco := r.read(1 << 20):
                    f.write(bloco)
            if destino.stat().st_size >= minimo and zipfile.is_zipfile(destino):
                return destino
            raise OSError(f"ficheiro com {destino.stat().st_size} bytes")
        except OSError as erro:
            print(f"{url}: {erro}", file=sys.stderr)
            time.sleep(20 * (tentativa + 1))
    raise SystemExit(f"Não foi possível obter {url}")


def endereco_stcp() -> str:
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(STCP, headers=AGENTE), timeout=60) as r:
                recursos = json.load(r)["result"]["resources"]
            break
        except (OSError, ValueError, KeyError) as erro:
            if tentativa == 3:
                raise SystemExit(f"Não foi possível obter {STCP}: {erro}") from erro
            print(f"{STCP}: {erro}", file=sys.stderr)
            time.sleep(30 * (tentativa + 1))
    gtfs = [x for x in recursos if "gtfs" in x["name"].lower() and x["url"].startswith("https://dadosabertos.cm-porto.pt/")]
    return max(gtfs, key=lambda x: x.get("created") or x.get("last_modified") or "")["url"]


def recolher(pasta: Path) -> dict[str, Path]:
    pasta.mkdir(parents=True, exist_ok=True)
    fontes = {"hub": (HUB, 50_000_000), "ca": (CARRIS, 10_000_000), "st": (endereco_stcp(), 1_000_000)}
    saida = {}
    for nome, (url, minimo) in fontes.items():
        zip_ = pasta / f"{nome}.zip"
        if not zip_.exists():
            obter(url, zip_, minimo)
        d = pasta / nome
        if not d.exists():
            with zipfile.ZipFile(zip_) as z:
                for f in ("stops.txt", "trips.txt", "routes.txt", "calendar.txt", "calendar_dates.txt", "stop_times.txt", "shapes.txt"):
                    if f in z.namelist():
                        z.extract(f, d)
        saida[nome] = d
        print(nome, "recolhido", flush=True)
    return saida


# ---------- leitura dos GTFS ----------
class Viagem:
    __slots__ = ("emp", "linha", "destino", "sentido", "paragens", "chega", "parte", "forma", "mascara", "codigo")

    def __init__(self, emp, linha, destino, sentido, paragens, chega, parte, forma, mascara, cod):
        self.emp, self.linha, self.destino, self.sentido, self.paragens = emp, linha, destino, sentido, paragens
        self.chega, self.parte, self.forma, self.mascara, self.codigo = chega, parte, forma, mascara, cod


#: Carris: as posições em direto trazem o número interno da linha (o início de route_id: 199), não o que está escrito no autocarro (736)
ROTAS_CARRIS: dict[str, str] = {}


def nome_do_destino(s: str, emp: str) -> str:
    """O destino que a empresa dá à viagem, limpo: a barra que separa o destino do percurso («Funchal|VIA RAPIDA») passa a texto e, nas duas
    empresas que misturam palavras em maiúsculas («11 Esc. ALFREDO DA SILVA», «CAMBEDO (Chaves)»), essas palavras passam a minúsculas."""
    s = titulo(s).replace("VIA RAPIDA", "Via Rápida").replace("VIA RÁPIDA", "Via Rápida").replace("Via Rapida", "Via Rápida").replace("Larnja", "Laranja")
    if emp == "TB":
        s = re.sub(r"^\d{1,3} (?=[^\W\d_])", "", s)  # o número é o da linha, que já aparece ao lado
    if emp in ("TB", "FL"):
        s = re.sub(r"[^\W\d_]{2,}", lambda m: m[0] if m[0] in SIGLAS or not m[0].isupper() else m[0].lower() if m.start() and m[0] in LIGACOES | {"VIA"} else m[0].capitalize(), s)
        s = s.replace("STº", "Stº")
    if m := re.fullmatch(r"([^|]+?)\s*\|\s*([^|]+)", s):
        a, b = m.groups()
        if a.startswith(("Circular", "Circuito")):
            s = f"{a}: {b}"
        elif b.startswith("Via Rápida"):
            s = f"{a} pela {b}"
        elif re.match(r"(?i:via|por|pela|pelo) ", b):
            s = f"{a} {b[0].lower()}{b[1:]}"
        else:
            s = f"{a}, {b}" if "(" in b else f"{a} ({b[0].lower() + b[1:] if b.startswith('Circular') else b})"
    return re.sub(r"(?<=[ (])(?:Via(?! Rápida)|Até)(?= )", lambda m: m[0].lower(), s)


def barco_circular(seq: tuple, nomes: list[str]) -> str:
    """O destino de um barco. A Transtejo Soflusa escreve «P.Brandão > Belém» (as paragens seguintes), que se lê mal; fica a última paragem ou,
    nas viagens que passam mais do que uma vez pelo mesmo cais, as paragens do circuito."""
    if len(set(seq)) == len(seq):
        return nomes[-1]
    voltas = list(dict.fromkeys(nomes))
    if seq[0] == seq[-1] and seq.count(seq[0]) == 2:
        voltas = voltas[1:]
    return "Circular por " + (", ".join(voltas[:-1]) + " e " if len(voltas) > 1 else "") + voltas[-1]


def ler_gtfs(bd: duckdb.DuckDBPyConnection, nome: str, d: Path, dias: list[dt.date]):
    def t(f):
        return f"read_csv('{d / f}.txt', all_varchar=true, header=true, quote='\"', ignore_errors=true)"

    servicos = collections.defaultdict(int)
    if (d / "calendar.txt").exists():
        semana = "monday,tuesday,wednesday,thursday,friday,saturday,sunday"
        for s, ini, fim, *w in bd.execute(f"select service_id, start_date, end_date, {semana} from {t('calendar')}").fetchall():
            for i, dia in enumerate(dias):
                if w[dia.weekday()] == "1" and ini <= f"{dia:%Y%m%d}" <= fim:
                    servicos[s] |= 1 << i
    pos = {f"{dia:%Y%m%d}": i for i, dia in enumerate(dias)}
    for s, dia, tipo in bd.execute(f"select service_id, date, exception_type from {t('calendar_dates')} where date in ({','.join(repr(x) for x in pos)})").fetchall():
        servicos[s] = servicos[s] | 1 << pos[dia] if tipo == "1" else servicos[s] & ~(1 << pos[dia])
    if nome == "st":
        # A STCP dá a cada serviço o nome do tipo de dia. O ficheiro de dezembro de 2026 punha «UTIL ESCOLAR» no dia 1 de janeiro:
        # num feriado só contam os serviços de feriado e, se não houver nenhum, esse dia fica sem horário.
        for i, dia in enumerate(dias):
            if feriado(dia):
                servicos = collections.defaultdict(int, {s: m if "FERIADO" in s.upper() else m & ~(1 << i) for s, m in servicos.items()})
    bd.execute("create or replace table sv (s varchar, m integer)")
    if ativos := [(s, m) for s, m in servicos.items() if m]:
        bd.executemany("insert into sv values (?, ?)", ativos)
    colunas = {x[0] for x in bd.execute(f"describe select * from {t('routes')}").fetchall()}
    ag = "coalesce(agency_id, '')" if "agency_id" in colunas else "''"
    linhas = {r[0]: r[1:] for r in bd.execute(f"select route_id, coalesce(route_short_name, ''), coalesce(route_long_name, ''), {ag} from {t('routes')}").fetchall()}
    if nome == "ca":
        ROTAS_CARRIS.update({rota.split("_")[0]: curta for rota, (curta, *_) in linhas.items() if curta})
    bd.execute(f"create or replace table tr as select t.trip_id, t.route_id, coalesce(t.trip_headsign, '') h, t.shape_id sh, coalesce(t.direction_id, '') d, sv.m from {t('trips')} t join sv on sv.s = t.service_id")

    def seg(c):
        return f"(split_part({c}, ':', 1)::int * 3600 + split_part({c}, ':', 2)::int * 60 + split_part({c}, ':', 3)::int)"

    consulta = f"""select tr.route_id, tr.h, tr.d, tr.sh, tr.m, tr.trip_id, list(s.stop_id order by s.stop_sequence::int), list({seg('s.arrival_time')} order by s.stop_sequence::int), list({seg('s.departure_time')} order by s.stop_sequence::int)
        from {t('stop_times')} s join tr using (trip_id) where s.arrival_time <> '' and s.departure_time <> '' group by 1, 2, 3, 4, 5, 6"""
    viagens, usadas, formas = [], set(), set()
    for rota, h, sentido, forma, m, tid, ps, ch, pa in bd.execute(consulta).fetchall():
        curta, longa, agencia = linhas.get(rota, ("", "", ""))
        emp = {"ca": "CA", "st": "ST"}.get(nome) or AGENCIAS.get(agencia)
        if not emp or len(ps) < 2:
            continue
        linha = LINHAS_ML.get(curta, curta) if emp == "ML" else curta or longa
        viagens.append(Viagem(emp, linha, h, {"0": 1, "1": 2}.get(sentido, 0), [(nome, p) for p in ps], ch, pa, (nome, forma) if forma else None, m, codigo(tid)))
        usadas.update(ps)
        if forma and emp != "ML" and emp != "FT":
            formas.add(forma)
    paragens = {(nome, i): (n, float(lo), float(la)) for i, n, lo, la in bd.execute(f"select stop_id, stop_name, stop_lon, stop_lat from {t('stops')}").fetchall() if i in usadas}
    bd.execute("create or replace table qs (s varchar)")
    if formas:
        bd.executemany("insert into qs values (?)", [(x,) for x in sorted(formas)])
    desenho = {(nome, s): (lo, la) for s, lo, la in bd.execute(
        f"select shape_id, list(shape_pt_lon::double order by shape_pt_sequence::int), list(shape_pt_lat::double order by shape_pt_sequence::int) from {t('shapes')} where shape_id in (select s from qs) group by 1").fetchall()}
    print(nome, len(viagens), "viagens", dict(collections.Counter(v.emp for v in viagens)), flush=True)
    return viagens, paragens, desenho


def mascara_do_site(d: dict, dias: list[dt.date]) -> list[int]:
    """As máscaras de data/transportes contam os dias a partir de «de»; aqui contam a partir do primeiro dia do ficheiro."""
    de, n, saida = dt.date.fromisoformat(d["de"]), d["dias"], []
    for m in d["mascaras"]:
        v = int(m, 16)
        saida.append(sum(1 << i for i, dia in enumerate(dias) if 0 <= (dia - de).days < n and v >> (dia - de).days & 1))
    return saida


def sem_paragens_impossiveis(viagens: list, onde: dict) -> int:
    """Tira das viagens as paragens que estão noutro ponto do país: um código trocado no horário da empresa põe, por exemplo, uma paragem de
    Sacavém no meio de uma linha de Setúbal, a 37 quilómetros e a um minuto da anterior. Fica a viagem, sem essa paragem. Só contam as que ficam
    a mais de cinco quilómetros da anterior e da seguinte e a que nenhum autocarro chegaria a tempo."""
    fora, vistas = {}, {}
    for v in viagens:
        if v.emp in ("ML", "MP", "CP", "FT", "TT") or len(v.paragens) < 4:
            continue
        ch = tuple(v.paragens)
        if ch not in vistas:
            x, y = plano([onde[p][1] for p in ch], [onde[p][2] for p in ch])
            vistas[ch] = np.hypot(np.diff(x), np.diff(y))
        d = vistas[ch]
        maus = {i for i in range(1, len(ch) - 1) if min(d[i - 1], d[i]) > 5_000 and d[i - 1] / max(60, v.chega[i] - v.parte[i - 1]) > 40 and d[i] / max(60, v.chega[i + 1] - v.parte[i]) > 40}
        if maus:
            for i in maus:
                fora[v.emp, v.linha, ch[i]] = onde[ch[i]][0]
            v.paragens, v.chega, v.parte = ([x for i, x in enumerate(L) if i not in maus] for L in (v.paragens, v.chega, v.parte))
    for (e, linha, _), nome in sorted(fora.items(), key=str):
        print(f"{e} {linha}: a paragem «{nome}» está noutro ponto do país; fica de fora desta linha", flush=True)
    return len(fora)


# ---------- geometria ----------
def descodifica(s: str):
    o, i, x, y = [], 0, 0, 0
    while i < len(s):
        for k in (0, 1):
            sh = r = 0
            while True:
                b = ord(s[i]) - 63
                i += 1
                r |= (b & 31) << sh
                sh += 5
                if b < 32:
                    break
            v = ~(r >> 1) if r & 1 else r >> 1
            if k == 0:
                x += v
            else:
                y += v
        o.append((x, y))
    return o


class Ferrovia:
    """O caminho de carris entre duas estações, de data/transportes/ferrovia.json."""

    def __init__(self):
        self.f = json.loads((TRANSPORTES / "ferrovia.json").read_text(encoding="utf-8"))
        self.t = Transformer.from_crs(3763, 4326, always_xy=True)
        self.trocos = [(t[0], t[1], self.graus(descodifica(t[4]))) for t in self.f["trocos"]]
        self.nos, self.estacoes = self.f["nos"], [(e[0], *self.graus([(e[1], e[2])])[0]) for e in self.f["estacoes"]]
        self.arvore = cKDTree(np.array([plano(e[1], e[2]) for e in self.estacoes]))

    def graus(self, u):
        a = np.array(u, float)
        return np.stack(self.t.transform(a[:, 0] * 10 - 272000, 290000 - a[:, 1] * 10), 1)

    def perto(self, lon, lat) -> int:
        return int(self.arvore.query(plano(lon, lat))[1])

    def caminho(self, a: int, b: int):
        i, j = min(a, b), max(a, b)
        js = self.f["caminhos"].get(f"{i}-{j}")
        if not js:
            q = np.array([self.estacoes[i][1:], self.estacoes[j][1:]], float)
        else:
            aqui, p = self.nos.get(str(i), i), []
            for k in js:
                n0, n1, c = self.trocos[k]
                certo = n0 == aqui
                p.append(c if certo else c[::-1])
                aqui = n1 if certo else n0
            q = np.concatenate(p)
        return q if a < b else q[::-1]


class Metros:
    """Os carris dos metros, estação a estação (viagens_metros.json, do OpenStreetMap)."""

    def __init__(self):
        d = json.loads((Path(__file__).parent / "viagens_metros.json").read_text(encoding="utf-8"))
        self.d, self.arvores, self.grafo = d, {}, {}
        for e, m in d.items():
            self.arvores[e] = cKDTree(np.array([plano(x[1], x[2]) for x in m["estacoes"]]))
            g = collections.defaultdict(dict)
            for ch, c in m["trocos"].items():
                i, j = map(int, ch.split("-"))
                q = np.array(c, float).reshape(-1, 2) / 1e6
                g[i][j], g[j][i] = q, q[::-1]
            self.grafo[e] = g

    def estacao(self, emp, lon, lat) -> int:
        d, i = self.arvores[emp].query(plano(lon, lat))
        if d > 700:
            raise ValueError(f"{emp}: paragem a {d:.0f} m da estação mais próxima")
        return int(i)

    def caminho(self, emp, a, b):
        g, vistos, fila = self.grafo[emp], {a: None}, collections.deque([a])
        while fila and b not in vistos:
            x = fila.popleft()
            for y in g[x]:
                if y not in vistos:
                    vistos[y] = x
                    fila.append(y)
        if b not in vistos:
            return None
        s = [b]
        while s[-1] != a:
            s.append(vistos[s[-1]])
        s.reverse()
        return np.concatenate([g[x][y] for x, y in zip(s, s[1:])])


KX = 111320 * math.cos(math.radians(39.9))


def plano(lon, lat):
    return np.asarray(lon) * KX, np.asarray(lat) * 110950.0


@njit(cache=True)
def alinhar(sx, sy, px, py):
    """Por ordem, o ponto do percurso mais próximo de cada paragem (a soma dos quadrados das distâncias é a menor possível)."""
    n, m = len(sx), len(px)
    custo, veio = np.empty((n, m)), np.empty((n, m), np.int32)
    for i in range(n):
        b, bj = 1e18, -1
        for j in range(m):
            d = (sx[i] - px[j]) ** 2 + (sy[i] - py[j]) ** 2
            if i == 0:
                custo[i, j], veio[i, j] = d, -1
            else:
                if custo[i - 1, j] < b:
                    b, bj = custo[i - 1, j], j
                custo[i, j], veio[i, j] = d + b, bj
    j, r = int(np.argmin(custo[n - 1])), np.empty(n, np.int32)
    for i in range(n - 1, -1, -1):
        r[i] = j
        j = veio[i, j]
    return r


# ---------- a pé ----------
QUADRO = 192
REGIOES = {"lx": (-9.55, 38.40, -8.60, 39.08), "po": (-8.88, 40.93, -8.28, 41.46), "ma": (-17.27, 32.62, -16.68, 32.88), "at": (-7.95, 41.27, -7.20, 41.86)}


@njit(cache=True)
def andar(livre, x0, y0, raio, dist):
    """Distâncias a pé em décimos de quadrícula, até `raio` quadrículas."""
    alt, larg = livre.shape
    lado, limite = 2 * raio + 1, raio * 10
    dist[:] = 30000
    cab = np.full(limite + 20, -1, np.int32)
    prox, val = np.full(lado * lado * 4, -1, np.int32), np.empty(lado * lado * 4, np.int32)
    dist[raio, raio] = 0
    val[0] = raio * lado + raio
    cab[0] = 0
    u = 1
    for c in range(limite + 1):
        while cab[c] >= 0:
            e = cab[c]
            cab[c] = prox[e]
            y, x = val[e] // lado, val[e] % lado
            if dist[y, x] != c:
                continue
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    xx, yy = x + dx, y + dy
                    if (dx == 0 and dy == 0) or xx < 0 or yy < 0 or xx >= lado or yy >= lado:
                        continue
                    gx, gy = x0 - raio + xx, y0 - raio + yy
                    if gx < 0 or gy < 0 or gx >= larg or gy >= alt or not livre[gy, gx]:
                        continue
                    k = c + (14 if dx and dy else 10)
                    if k < dist[yy, xx] and k <= limite and u < len(val):
                        dist[yy, xx] = k
                        val[u] = yy * lado + xx
                        prox[u] = cab[k]
                        cab[k] = u
                        u += 1


class Ruas:
    """As quadrículas de cerca de dez metros por onde se anda a pé (web/mapa-base/ape-*.bin)."""

    def __init__(self, r: str):
        b = gzip.decompress((BASE / f"ape-{r}.bin").read_bytes())
        n = int.from_bytes(b[:4], "little")
        q = json.loads(b[4:4 + n])["q"]
        xs, ys = [x for x, _ in q], [y for _, y in q]
        self.x0, self.y0 = min(xs), min(ys)
        self.g = np.zeros(((max(ys) - self.y0 + 1) * QUADRO, (max(xs) - self.x0 + 1) * QUADRO), np.uint8)
        p, tam = 4 + n, QUADRO * QUADRO // 8
        for i, (x, y) in enumerate(q):
            quadro = np.unpackbits(np.frombuffer(b, np.uint8, tam, p + i * tam)).reshape(QUADRO, QUADRO)
            self.g[(y - self.y0) * QUADRO:(y - self.y0 + 1) * QUADRO, (x - self.x0) * QUADRO:(x - self.x0 + 1) * QUADRO] = quadro

    def celula(self, lon, lat):
        """A quadrícula andável mais próxima, a distância até lá e o tamanho de uma quadrícula, em metros."""
        k = 2 ** 14 * QUADRO
        cx, cy = (lon + 180) / 360 * k - self.x0 * QUADRO, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * k - self.y0 * QUADRO
        a, b, m, melhor = int(cx), int(cy), 40075016.7 * math.cos(math.radians(lat)) / k, None
        for q in range(14):
            for yy in range(b - q, b + q + 1):
                for xx in ((a - q, a + q) if abs(yy - b) < q else range(a - q, a + q + 1)):
                    if 0 <= yy < self.g.shape[0] and 0 <= xx < self.g.shape[1] and self.g[yy, xx]:
                        h = math.hypot(xx + .5 - cx, yy + .5 - cy)
                        if melhor is None or h < melhor[0]:
                            melhor = (h, xx, yy)
            if melhor and melhor[0] <= q:
                break
        return melhor and (melhor[1], melhor[2], melhor[0] * m, m)


def transbordos(paragens, serve, maximo=620):
    """De cada paragem, as paragens próximas onde passam percursos que ali não passam, com os metros a pé."""
    lon, lat = np.array([p[1] for p in paragens]), np.array([p[2] for p in paragens])
    x, y = plano(lon, lat)
    arvore, raio = cKDTree(np.c_[x, y]), 66
    dist = np.empty((2 * raio + 1, 2 * raio + 1), np.int32)
    regiao = [next((r for r, (a, b, c, d) in REGIOES.items() if a <= lo <= c and b <= la <= d), None) for lo, la in zip(lon, lat)]
    ruas = {r: Ruas(r) for r in REGIOES}
    celulas = [ruas[r].celula(lon[i], lat[i]) if r else None for i, r in enumerate(regiao)]
    saida = []
    for i in range(len(paragens)):
        cand, perto = [j for j in arvore.query_ball_point([x[i], y[i]], 600) if j != i], []
        if celulas[i]:
            cx, cy, h, m = celulas[i]
            andar(ruas[regiao[i]].g, cx, cy, raio, dist)
            for j in cand:
                reta = math.hypot(x[i] - x[j], y[i] - y[j])
                if celulas[j] and regiao[j] == regiao[i]:
                    a, b = celulas[j][0] - cx + raio, celulas[j][1] - cy + raio
                    if 0 <= a <= 2 * raio and 0 <= b <= 2 * raio and dist[b, a] < 30000:
                        perto.append((dist[b, a] / 10 * m * .965 + h + celulas[j][2], j))
                        continue
                if reta < 45:
                    perto.append((reta * 1.4, j))
        else:
            perto = [(math.hypot(x[i] - x[j], y[i] - y[j]) * 1.4, j) for j in cand]
        perto.sort()
        ja, L = set(serve[i]), []
        for d, j in perto:
            if d <= maximo and not serve[j] <= ja:
                L.append((j, d))
                ja |= serve[j]
        saida.append(L)
    return saida


# ---------- junção ----------
SITES_OFICIAIS = ("metrolisboa.pt", "metrodoporto.pt", "cp.pt", "fertagus.pt", "ttsl.pt", "carris.pt", "carrismetropolitana.pt", "mobicascais.pt", "tcbarreiro.pt", "stcp.pt", "unirmobilidade.pt", "horariosdofunchal.pt", "siga.madeira.gov.pt", "madeira.gov.pt")


def ler_greves(ficheiro: Path) -> list[dict]:
    """As greves escritas à mão (data/transportes/greves.json), com as datas em segundos. Cada uma tem de citar o aviso oficial da empresa."""
    if not ficheiro.exists():
        return []
    from urllib.parse import urlparse
    from zoneinfo import ZoneInfo

    def seg(t: str) -> int:
        return int(dt.datetime.fromisoformat(t).replace(tzinfo=ZoneInfo("Europe/Lisbon")).timestamp())

    saida = []
    for g in json.loads(ficheiro.read_text(encoding="utf-8"))["greves"]:
        sitio = (urlparse(g["fonte"]).hostname or "").removeprefix("www.")
        a, b = map(seg, g["aviso"])
        if g["empresa"] not in INDICE or sitio not in SITES_OFICIAIS or not a < b or not g["titulo"] or not g["texto"]:
            raise ValueError(f"greve mal preenchida: {g['titulo']!r}")
        fora = [[seg(x), seg(y)] for x, y in g["sem_horario"]]
        if any(not a <= x < y <= b for x, y in fora):
            raise ValueError(f"período sem horário fora do aviso: {g['titulo']!r}")
        # O primeiro dia da greve: um serviço que fecha às 23h da véspera já conta para o dia seguinte
        ini = int(dt.datetime.fromtimestamp((fora[0][0] if fora else a) + 3 * 3600, ZoneInfo("Europe/Lisbon")).replace(hour=0, minute=0, second=0).timestamp())
        saida.append({"e": g["empresa"], "a": a, "b": b, "ini": ini, "t": g["titulo"], "d": g["texto"], "i": g["itinerarios"], "u": g["fonte"], "fora": fora, "o": "manual"})
    return saida


def tirar_greves(viagens: list, dias: list[dt.date], greves: list[dict]) -> int:
    """Nos períodos em que o horário não se aplica por causa de uma greve, as viagens dessa empresa saem do dia: mostrá-las seria inventar metros
    e comboios que não circulam."""
    from zoneinfo import ZoneInfo

    n = 0
    for g in greves:
        for a, b in g["fora"]:
            for i, d in enumerate(dias):
                zero = dt.datetime(d.year, d.month, d.day, tzinfo=ZoneInfo("Europe/Lisbon")).timestamp()
                if b <= zero or a >= zero + 30 * 3600:
                    continue
                for v in viagens:
                    if v.emp == g["e"] and v.mascara >> i & 1 and a <= zero + v.parte[0] < b:
                        v.mascara &= ~(1 << i)
                        n += 1
    return n


def dias_de_comparacao(dias: list[dt.date]) -> list[dt.date]:
    """Para cada feriado que calha num dia útil, o mesmo dia da semana mais próximo que não é feriado."""
    saida = []
    for d in dias:
        if feriado(d) and d.weekday() < 5:
            x = d + dt.timedelta(7)
            while feriado(x):
                x += dt.timedelta(7)
            if x not in dias and x not in saida:
                saida.append(x)
    return saida


def desenhos_antigos(bd, fontes: dict[str, Path], viagens: list, dias: list[dt.date]) -> tuple[list, dict, dict]:
    """O calendário de uma empresa pode acabar antes de ela publicar o seguinte. As posições em direto continuam: guarda-se o desenho das
    linhas da última semana com horário, sem viagens, só para encostar os veículos às ruas por onde passam."""
    com = {v.emp for v in viagens if v.mascara & ((1 << DIAS) - 2)}
    faltam, saida, paragens, formas = {"CA", "ST", *AGENCIAS.values()} - com - {"ML", "FT"}, [], {}, {}
    for atras in range(7, 92, 7):
        for nome, d in fontes.items():
            if not faltam & ({"CA"} if nome == "ca" else {"ST"} if nome == "st" else set(AGENCIAS.values())):
                continue
            v, p, f = ler_gtfs(bd, nome, d, [dias[0] + dt.timedelta(i - atras) for i in range(7)])
            v = [x for x in v if x.emp in faltam]
            for x in v:
                x.mascara = 0
            if v:
                saida += v
                usadas = {i for x in v for i in x.paragens}
                paragens.update({k: q for k, q in p.items() if k in usadas})
                formas.update({x.forma: f[x.forma] for x in v if x.forma in f})
        if novas := faltam & {x.emp for x in saida}:
            print(f"::warning::Sem horário para os próximos dias, fica só o desenho das linhas: {', '.join(sorted(novas))}", flush=True)
        faltam -= {x.emp for x in saida}
        if not faltam:
            break
    return saida, paragens, formas


def preparar(pasta: Path, hoje: dt.date, greves: list[dict] | None = None):
    reais = [hoje + dt.timedelta(days=i - 1) for i in range(DIAS)]
    dias = reais + dias_de_comparacao(reais)  # os de comparação saem no fim
    fontes = recolher(pasta)
    bd = duckdb.connect()
    bd.execute(f"set temp_directory='{pasta / 'tmp'}'; set preserve_insertion_order=false")
    viagens, brutas, formas = [], {}, {}
    for nome, d in fontes.items():
        v, p, f = ler_gtfs(bd, nome, d, dias)
        viagens += v
        brutas.update(p)
        formas.update(f)
    ferrovia, metros = Ferrovia(), Metros()
    # CP e Metro do Porto: horários que a recolha do site já valida
    co = json.loads((TRANSPORTES / "comboios.json").read_text(encoding="utf-8"))
    masc = mascara_do_site(co, dias)
    for tipo, seq, tempos, planos in co["percursos"]:
        t = co["tipos"][tipo]
        if t not in TIPOS_CP:
            continue
        n, ultimo = len(seq), ferrovia.estacoes[seq[-1]][0]
        for z in range(0, len(planos), 3):
            if m := masc[planos[z + 1]]:
                ini = planos[z] * 30
                ch = [ini if i == 0 else ini + tempos[2 * i - 2] * 30 for i in range(n)]
                viagens.append(Viagem("CP", TIPOS_CP[t], ultimo, 0, [("cp", s) for s in seq], ch, [ini if i == 0 else ch[i] if i == n - 1 else ini + tempos[2 * i - 1] * 30 for i in range(n)], None, m, 0))
        for s in seq:
            brutas["cp", s] = ferrovia.estacoes[s]
    mp = json.loads((TRANSPORTES / "metro-porto-horario.json").read_text(encoding="utf-8"))
    masc, est = mascara_do_site(mp, dias), metros.d["MP"]["estacoes"]
    for linha, seq, tempos, planos in mp["percursos"]:
        n = len(seq)
        for z in range(0, len(planos), 2):
            if m := masc[planos[z + 1]]:
                ini = planos[z] * 30
                ch = [ini if i == 0 else ini + tempos[2 * i - 2] * 30 for i in range(n)]
                viagens.append(Viagem("MP", metros.d["MP"]["linhas"][linha][0], est[seq[-1]][0], 0, [("mp", s) for s in seq], ch, [ini if i == 0 else ch[i] if i == n - 1 else ini + tempos[2 * i - 1] * 30 for i in range(n)], None, m, 0))
        for s in seq:
            brutas["mp", s] = est[s]
    # Reserva: nos dias em que a plataforma GO ainda não tem o plano seguinte, o horário que a própria empresa publica
    com = {e: 0 for e in ("ML", "FT")}
    for v in viagens:
        if v.emp in com:
            com[v.emp] |= v.mascara
    todos, est = (1 << DIAS) - 1, metros.d["ML"]["estacoes"]
    if falta := todos & ~com["ML"]:
        ml = json.loads((TRANSPORTES / "metro-lisboa-horario.json").read_text(encoding="utf-8"))
        masc = mascara_do_site(ml, dias)
        # O Metro tem um só horário para sábados, domingos e feriados. Se o calendário se esquece de um feriado, vale o do domingo
        domingo = next(i for i, d in enumerate(dias) if d.weekday() == 6)
        for i, d in enumerate(dias):
            if feriado(d) and d.weekday() < 5:
                masc = [m & ~(1 << i) | (m >> domingo & 1) << i for m in masc]
        for linha, seq, tempos, planos in ml["percursos"]:
            n = len(seq)
            for z in range(0, len(planos), 2):
                if m := masc[planos[z + 1]] & falta:
                    ini = planos[z] * 30
                    ch = [ini if i == 0 else ini + tempos[2 * i - 2] * 30 for i in range(n)]
                    viagens.append(Viagem("ML", metros.d["ML"]["linhas"][linha][0], est[seq[-1]][0], 0, [("mlx", s) for s in seq], ch, [ini if i == 0 else ch[i] if i == n - 1 else ini + tempos[2 * i - 1] * 30 for i in range(n)], None, m, 0))
            for s in seq:
                brutas["mlx", s] = est[s]
    if falta := todos & ~com["FT"]:
        masc = mascara_do_site(co, dias)
        for tipo, seq, tempos, planos in co["percursos"]:
            if co["tipos"][tipo] != "F":
                continue
            n = len(seq)
            for z in range(0, len(planos), 3):
                if m := masc[planos[z + 1]] & falta:
                    ini = planos[z] * 30
                    ch = [ini if i == 0 else ini + tempos[2 * i - 2] * 30 for i in range(n)]
                    viagens.append(Viagem("FT", "Fertagus", ferrovia.estacoes[seq[-1]][0], 0, [("cp", s) for s in seq], ch, [ini if i == 0 else ch[i] if i == n - 1 else ini + tempos[2 * i - 1] * 30 for i in range(n)], None, m, 0))
            for s in seq:
                brutas["cp", s] = ferrovia.estacoes[s]
    # Num feriado com tantas viagens como num dia útil, o calendário da empresa esqueceu-se do feriado: esse dia fica sem horário
    for i, d in enumerate(dias):
        if not feriado(d) or d.weekday() > 4:
            continue
        def quantas(e, k):
            return sum(v.mascara >> k & 1 for v in viagens if v.emp == e)
        uteis = [k for k, x in enumerate(dias) if x.weekday() < 5 and not feriado(x)]
        for e, _ in EMPRESAS:
            if i < DIAS and (n := quantas(e, i)) and n in {quantas(e, k) for k in uteis}:
                if e == "MP" and (domingo := next((k for k, x in enumerate(dias[:DIAS]) if x.weekday() == 6), None)) is not None:
                    # A Metro do Porto tem um só horário para domingos e feriados (avisos de 31-12-2025 e 27-11-2026)
                    print(f"{e}: {d} é feriado e o horário é o de um dia útil; fica o de domingos e feriados", flush=True)
                    for v in viagens:
                        if v.emp == e:
                            v.mascara = v.mascara & ~(1 << i) | (v.mascara >> domingo & 1) << i
                    continue
                print(f"{e}: {d} é feriado e o horário é o de um dia útil; fica sem horário nesse dia", flush=True)
                for v in viagens:
                    if v.emp == e:
                        v.mascara &= ~(1 << i)
    for v in viagens:
        v.mascara &= todos
    if n := tirar_greves(viagens, dias, greves or []):
        print(f"Greves: {n} viagens ficam de fora", flush=True)
    viagens = [v for v in viagens if v.mascara]
    antigas, p, f = desenhos_antigos(bd, fontes, viagens, reais)
    viagens += antigas
    # Sempre pela mesma ordem: com os mesmos horários saem ficheiros iguais, e quem já os tem não volta a descarregá-los
    viagens.sort(key=lambda v: (INDICE[v.emp], v.linha, v.sentido, [str(p) for p in v.paragens], v.parte[0], v.codigo, v.destino, v.mascara, str(v.forma)))
    brutas = {**p, **brutas}
    sem_paragens_impossiveis(viagens, brutas)
    formas.update(f)
    # paragens: as do metro juntam-se à estação
    indice, paragens, chaves = {}, [], {}

    def paragem(emp, ch):
        if (emp == "ML", ch) in indice:
            return indice[emp == "ML", ch]
        n, lo, la = brutas[ch]
        unica = ch
        if emp == "ML":
            i = metros.estacao("ML", lo, la)
            n, lo, la = metros.d["ML"]["estacoes"][i]
            unica = ("ml", i)
        if unica not in chaves:
            chaves[unica] = len(paragens)
            paragens.append((n if emp in ("ML", "MP", "CP") else titulo(n), lo, la, unica))
        indice[emp == "ML", ch] = chaves[unica]
        return chaves[unica]

    percursos = collections.defaultdict(list)
    for v in viagens:
        seq, ch, pa = tuple(paragem(v.emp, p) for p in v.paragens), np.array(v.chega), np.array(v.parte)
        if (np.diff(ch) < 0).any() or (pa < ch).any() or (ch[1:] < pa[:-1]).any():
            ch = np.maximum.accumulate(ch)
            pa = np.maximum(ch, np.minimum(pa, np.r_[ch[1:], pa[-1]]))
        percursos[INDICE[v.emp], v.linha, v.sentido, seq].append((int(pa[0]), tuple((ch - pa[0]).tolist()), tuple((pa - pa[0]).tolist()), v.mascara, v.codigo, v.destino, v.forma))
    # geometria de paragem a paragem
    trocos = {}
    for (e, _, _, seq), L in percursos.items():
        falta = [ab for ab in zip(seq, seq[1:]) if ab not in trocos and ab[0] != ab[1]]
        if not falta:
            continue
        emp = EMPRESAS[e][0]
        if emp in ("ML", "MP"):
            for a, b in falta:
                trocos[a, b] = (True, metros.caminho(emp, paragens[a][3][1], paragens[b][3][1]))
            continue
        if emp in ("CP", "FT"):
            for a, b in falta:
                i, j = (paragens[k][3][1] if paragens[k][3][0] == "cp" else ferrovia.perto(paragens[k][1], paragens[k][2]) for k in (a, b))
                trocos[a, b] = (True, ferrovia.caminho(i, j))
            continue
        forma = collections.Counter(x[6] for x in L if x[6]).most_common(1)
        g = formas.get(forma[0][0]) if forma else None
        if not g or len(g[0]) < 2:
            for ab in falta:
                trocos[ab] = (False, None)
            continue
        x, y = plano(*g)
        d = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
        t = np.unique(np.r_[d, np.arange(0, d[-1], 20.0)])
        px, py = np.interp(t, d, x), np.interp(t, d, y)
        sx, sy = plano([paragens[i][1] for i in seq], [paragens[i][2] for i in seq])
        sx, sy = np.asarray(sx, float), np.asarray(sy, float)
        r = alinhar(sx, sy, px, py)
        # Há desenhos oficiais que não entram na aldeia onde o horário manda parar (no Alto Tâmega, a mais de dois quilómetros). O percurso vai
        # então até à paragem e volta; sem isto, o autocarro parava no meio da estrada.
        longe = np.hypot(sx - px[r], sy - py[r]) > 150
        for i, ab in enumerate(zip(seq, seq[1:])):
            if ab not in trocos and ab[0] != ab[1]:
                q = np.c_[px[r[i]:r[i + 1] + 1], py[r[i]:r[i + 1] + 1]]
                q = np.concatenate([[[sx[i], sy[i]]]] * bool(longe[i]) + [q] + [[[sx[i + 1], sy[i + 1]]]] * bool(longe[i + 1]))
                trocos[ab] = (False, q / [KX, 110950.0])
    serve = collections.defaultdict(set)
    for z, ((_, _, _, seq), L) in enumerate(percursos.items()):
        if any(x[3] for x in L):
            for i in seq:
                serve[i].add(z)
    return reais, paragens, percursos, trocos, transbordos(paragens, serve)


def ler_indice(ficheiro: Path) -> dict | None:
    """O índice publicado da última vez: que partes há, que dias traz e quantas viagens de cada empresa."""
    try:
        c = json.loads(ficheiro.read_bytes())
        return c if c["v"] == 3 else None
    except (OSError, ValueError, KeyError, TypeError):
        return None


def conferir(percursos, dias, anterior: dict | None = None) -> dict[str, list[int]]:
    """Viagens por empresa e por dia. Uma empresa quase sem viagens nos próximos dias úteis pode ser uma recolha incompleta ou um calendário
    que acabou (vários acabam a 31 de dezembro). Se o ficheiro anterior tinha viagens dela para esses mesmos dias, a recolha veio incompleta e
    não se publica. Se já não tinha, publica-se sem ela: a página diz que não há horário, e os horários das outras não ficam parados."""
    conta = {e: [0] * len(dias) for e, _ in EMPRESAS}
    for (e, *_), L in percursos.items():
        for x in L:
            for i in range(len(dias)):
                conta[EMPRESAS[e][0]][i] += x[3] >> i & 1
    uteis, faltam = [i for i in range(1, len(dias)) if dias[i].weekday() < 5], []
    de = dt.date.fromisoformat(anterior["de"]) if anterior else None
    for e, minimo in MINIMOS.items():
        melhor = max((conta[e][i] for i in uteis), default=0)
        if melhor >= minimo:
            continue
        antes = [anterior["conta"].get(e, [])[k] for i in uteis if anterior and 0 <= (k := (dias[i] - de).days) < anterior["dias"]]
        if not anterior or max(antes, default=0) >= minimo:
            raise SystemExit(f"{e}: só {melhor} viagens no melhor dia útil, esperavam-se pelo menos {minimo}")
        faltam.append(e)
        print(f"::warning::{dict(EMPRESAS)[e]}: sem horário publicado para os próximos dias úteis ({melhor} viagens)")
    if len(faltam) > 3:
        raise SystemExit(f"Empresas a mais sem horário: {', '.join(faltam)}")
    return conta


def desenhar(fino: bool, q) -> list:
    """O desenho entre duas paragens, simplificado, em milionésimos de grau (carris) ou cem milésimos (ruas)."""
    if q is None or len(q) < 2:
        return []
    x, y = plano(q[:, 0], q[:, 1])
    w = np.array(LineString(np.c_[x, y]).simplify(.4 if fino else 2.0, preserve_topology=False).coords)
    return np.round(np.c_[w[:, 0] / KX, w[:, 1] / 110950.0] * (1e6 if fino else 1e5)).astype(int).tolist()


PARTES = {"base": ("ML", "MP", "CP", "FT", "TT"), "lx": ("CA", "CM", "MC", "TB"), "po": ("ST", "UN"), "ma": ("HF", "CAM", "SI"), "at": ("FL",)}


class Escritor:
    """Números de tamanho variável: sete bits por byte."""

    def __init__(self):
        self.o = bytearray()

    def u(self, v):
        v = int(v)
        if v < 0:
            raise ValueError(v)
        while v > 127:
            self.o.append(v & 127 | 128)
            v >>= 7
        self.o.append(v)

    def z(self, v):
        v = int(v)
        self.u(v * 2 if v >= 0 else -v * 2 - 1)

    def fecha(self, cabecalho: dict, resto: bytes = b"") -> bytes:
        j = json.dumps(cabecalho, ensure_ascii=False, separators=(",", ":")).encode()
        return gzip.compress(len(j).to_bytes(4, "little") + j + len(self.o).to_bytes(4, "little") + bytes(self.o) + resto, 9, mtime=0)


def viagens_do_dia(L, i: int) -> dict:
    """As viagens que interessam num dia: as do próprio dia, as da véspera que passam da meia-noite e as da madrugada seguinte."""
    v = {}
    for t, ch, pa, m, cod, _, _ in L:
        if m >> i & 1:
            v[t, ch, pa, cod] = 1
        if i and m >> (i - 1) & 1 and t + ch[-1] > 86400:
            v[t - 86400, ch, pa, cod] = 1
        if m >> (i + 1) & 1 and t < 21600:
            v[t + 86400, ch, pa, cod] = 1
    return v


def escrever(pasta: Path, dias, paragens, percursos, trocos, ape, agora: dt.datetime, anterior: dict | None = None, greves: list[dict] | None = None) -> dict:
    """Por zona, um ficheiro com a rede (paragens, percursos e desenho), um com os transbordos a pé e um com as viagens de cada dia. O índice diz quais são.
    O nome de cada ficheiro traz a soma de verificação do conteúdo, por isso pode ficar guardado no browser enquanto não mudar."""
    pasta.mkdir(parents=True, exist_ok=True)
    conta = conferir(percursos, dias, anterior)
    de = {INDICE[e]: p for p, emps in PARTES.items() for e in emps}
    dono, ordem = {}, {p: [] for p in PARTES}
    for parte in PARTES:
        for (e, _, _, seq) in percursos:
            if de[e] == parte:
                for s in seq:
                    if s not in dono:
                        dono[s] = parte
                        ordem[parte].append(s)
                    elif dono[s] not in ("base", parte):
                        raise SystemExit(f"Paragem de duas zonas: {paragens[s]}")
    nb, indice = len(ordem["base"]), {}
    for parte, S in ordem.items():
        for k, s in enumerate(S):
            indice[s] = k if parte == "base" else nb + k
    # os transbordos ficam na zona de quem os usa
    liga = {p: {} for p in PARTES}
    for i, L in enumerate(ape):
        for j, d in L:
            if i in dono and j in dono:
                p = dono[i] if dono[i] != "base" else dono[j]
                liga[p].setdefault(indice[i], []).append((indice[j], round(d)))
    saida, tamanhos, soma_base = {}, {}, None

    def grava(nome: str, b: bytes) -> str:
        soma = hashlib.sha256(b).hexdigest()[:10]
        ficheiro = f"{nome}-{soma}.bin"
        (pasta / ficheiro).write_bytes(b)
        tamanhos[nome] = len(b)
        return ficheiro

    for parte in PARTES:
        w, nomes, linhas = Escritor(), {}, {}
        # Em cada linha, primeiro os percursos com mais viagens: é por essa ordem que o mapa desenha uma linha escolhida
        meus = sorted(((k, L) for k, L in percursos.items() if de[k[0]] == parte), key=lambda x: (x[0][0], x[0][1], -len(x[1])))
        if not meus:
            continue  # nenhuma empresa desta zona tem horário publicado
        a = b = 0
        for s in ordem[parte]:
            n, lo, la, _ = paragens[s]
            x, y = round(lo * 1e5), round(la * 1e5)
            w.u(nomes.setdefault(n, len(nomes))), w.z(x - a), w.z(y - b)
            a, b = x, y
        for (e, linha, sentido, seq), L in meus:
            destino = collections.Counter(x[5] for x in L if x[5]).most_common(1)
            n = barco_circular(seq, [paragens[i][0] for i in seq]) if EMPRESAS[e][0] == "TT" else nome_do_destino(destino[0][0], EMPRESAS[e][0]) if destino else paragens[seq[-1]][0]
            w.u(linhas.setdefault((e, linha), len(linhas))), w.u(nomes.setdefault(n, len(nomes))), w.u(sentido), w.u(len(seq))
            c = 0
            for s in seq:
                w.z(indice[s] - c)
                c = indice[s]
        pares = dict.fromkeys(ab for (_, _, _, seq), _ in meus for ab in zip(seq, seq[1:]) if ab[0] != ab[1])
        for i, j in pares:
            fino, q = trocos[i, j]
            w.u(indice[i]), w.z(indice[j] - indice[i])
            pontos = desenhar(fino, q)
            w.u(len(pontos) * 2 + fino)
            k = 10 if fino else 1
            a, b = round(paragens[i][1] * 1e5) * k, round(paragens[i][2] * 1e5) * k
            for x, y in pontos:
                w.z(x - a), w.z(y - b)
                a, b = x, y
        cab = {"v": 3, "parte": parte, "base": soma_base, "nb": 0 if parte == "base" else nb, "ns": len(ordem[parte]), "np": len(meus), "ng": len(pares), "nomes": list(nomes), "linhas": [[e, x] for e, x in linhas]}
        if parte == "lx":
            cab["rotas"] = dict(sorted(ROTAS_CARRIS.items()))
        rede = grava(f"{parte}-rede", w.fecha(cab))
        soma_base = soma_base or rede
        # Os transbordos a pé só fazem falta aos itinerários
        w, c = Escritor(), 0
        w.u(len(liga[parte]))
        for i, L in sorted(liga[parte].items()):
            w.u(i - c), w.u(len(L))
            c = i
            for j, d in L:
                w.z(j - i), w.u(d)
        a_pe = grava(f"{parte}-pe", w.fecha({"v": 3, "parte": parte, "rede": rede}))
        por_dia = {}
        for i in range(1, len(dias)):
            w, codigos = Escritor(), bytearray()
            for (e, _, _, seq), L in meus:
                vs = sorted(viagens_do_dia(L, i), key=lambda k: (k[0], k[1][-1], k[1], k[2], k[3]))
                w.u(len(vs))
                if not vs:
                    continue
                perfis = {}
                for t, ch, pa, _ in vs:
                    perfis.setdefault((ch, pa), len(perfis))
                w.u(len(perfis))
                for ch, pa in perfis:
                    for k in range(1, len(seq)):
                        w.u(ch[k] - pa[k - 1]), w.u(pa[k] - ch[k])
                c = 0
                for t, ch, pa, cod in vs:
                    w.z(t - c), w.u(perfis[ch, pa])
                    c = t
                    # o código da viagem só serve para as posições em direto: hoje e amanhã chegam
                    if i < 3 and EMPRESAS[e][0] in COM_CODIGO:
                        codigos += cod.to_bytes(3, "little")
            d = dias[i].isoformat()
            por_dia[d] = grava(f"{parte}-{d}", w.fecha({"v": 3, "parte": parte, "rede": rede, "dia": d, "codigo": sorted(INDICE[e] for e in COM_CODIGO & set(PARTES[parte])) if i < 3 else []}, bytes(codigos)))
        lon, lat = [paragens[s][1] for s in ordem[parte]], [paragens[s][2] for s in ordem[parte]]
        saida[parte] = {"rede": rede, "pe": a_pe, "dias": por_dia, "area": [round(min(lon), 3), round(min(lat), 3), round(max(lon), 3), round(max(lat), 3)], "linhas": [[e, x] for e, x in linhas]}
    ind = {"v": 3, "gerado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), "de": dias[1].isoformat(), "dias": len(dias) - 1, "emp": [e for e, _ in EMPRESAS], "conta": {e: n[1:] for e, n in conta.items()}, "greves": [g for g in greves or [] if g["b"] > agora.timestamp()], "partes": saida}
    (pasta / "indice.json").write_text(json.dumps(ind, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return tamanhos


NOME_DA_PARTE = re.compile(r"(base|lx|po|ma|at)-(rede|pe|\d{4}-\d{2}-\d{2})-[0-9a-f]{10}\.bin")


def partes_do_indice(ind: dict) -> set[str]:
    nomes = {f for p in ind["partes"].values() for f in (p["rede"], p["pe"], *p["dias"].values())}
    if estranhos := [f for f in nomes if not NOME_DA_PARTE.fullmatch(f)]:
        raise ValueError(f"nomes inesperados no índice: {estranhos}")
    return nomes


def manter_anteriores(pasta: Path, publicado: Path) -> int:
    """Junta às partes novas as da publicação anterior: quem tem a página aberta, ou o índice ainda guardado, continua a encontrá-las."""
    ind = ler_indice(publicado / "indice.json")
    n = 0
    for f in sorted(partes_do_indice(ind)) if ind else []:
        if not (pasta / f).exists() and (publicado / f).is_file():
            shutil.copyfile(publicado / f, pasta / f)
            n += 1
    return n


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("--saida", type=Path, required=True, help="pasta para o índice e as partes")
    a.add_argument("--pasta", type=Path, default=Path("/tmp/viagens"), help="onde ficam os ficheiros recolhidos")
    a.add_argument("--dia", type=dt.date.fromisoformat, help="primeiro dia (por omissão, hoje em Lisboa)")
    a.add_argument("--anterior", type=Path, help="a pasta com o que está publicado, para distinguir uma recolha incompleta de um calendário que acabou")
    x = a.parse_args()
    agora = dt.datetime.now(dt.timezone.utc)
    from zoneinfo import ZoneInfo

    from .greves_transportes import juntar, recolher as recolher_greves

    hoje, anterior = x.dia or agora.astimezone(ZoneInfo("Europe/Lisbon")).date(), ler_indice(x.anterior / "indice.json") if x.anterior else None
    greves = juntar(ler_greves(TRANSPORTES / "greves.json"), recolher_greves(hoje, (anterior or {}).get("greves")))
    for g in greves:
        print(f"Greve ({g['o']}): {g['t']}{', sem horário' if g['fora'] else ''}", flush=True)
    dados = preparar(x.pasta, hoje, greves)
    print(json.dumps(escrever(x.saida, *dados, agora, anterior, greves), ensure_ascii=False))
    if x.anterior:
        print(f"Partes da publicação anterior que continuam disponíveis: {manter_anteriores(x.saida, x.anterior)}")


if __name__ == "__main__":
    main()
