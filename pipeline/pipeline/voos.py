"""De onde se voa para Portugal (página /voos): as rotas de cada aeroporto e os passageiros por país, mês a mês.

Eurostat: avia_par_pt (passageiros e voos de cada rota, por ano), a tabela irmã de cada país europeu, para as rotas que faltam na portuguesa (só vêm as de
maior movimento, vistas de cada lado), e avia_paocc (passageiros por país, por mês e por ano). Contam os
passageiros transportados nos dois sentidos. Os códigos ICAO dos aeroportos leem‑se com data/aeroportos.json: cidade em português, país e
coordenadas (OurAirports, domínio público).
Saída: data/temas/voos.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .comercio_mundo import linhas
from .rede import Cliente

# Antes de 2015, até um quinto das rotas de cada ano vem com códigos que não são de aeroportos (centros de controlo e de meteorologia)
INICIO = 2015
RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "voos.json"
AEROPORTOS = RAIZ / "data" / "aeroportos.json"
EUROSTAT = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{}"
NOSSOS = {"LPPT", "LPPR", "LPFR", "LPMA", "LPPD", "LPLA", "LPHR", "LPPI", "LPPS", "LPAZ", "LPSJ", "LPFL", "LPGR", "LPCR"}
# Alguns anos vêm com o código do centro de controlo aéreo em vez do do aeroporto da mesma cidade
MESMO = {"SBRE": "SBRF", "SBWR": "SBBR", "SBWZ": "SBFZ", "SBXS": "SBSV", "SBWJ": "SBGL", "SBXP": "SBGR", "GVPR": "GVNP", "GVSC": "GVAC", "KZMA": "KMIA", "GOOO": "GOBD", "FNAN": "FNLU", "LTBB": "LTBA", "LKAA": "LKPR", "LPPO": "LPAZ", "LPFU": "LPMA", "EDDT": "EDDB", "ETBS": "EDDB",
         # Aeroportos que nesses anos já não recebiam estes voos: Mirabel fechou aos passageiros em 2004, o antigo de Doha em 2014, e o de Benguela é um aeródromo
         "CYMX": "CYUL", "OTBD": "OTHH", "FNBG": "FNLU"}
# «New York (FAA Eastern Regional Office)»: não se sabe se é Newark ou JFK, e são poucos passageiros
IGNORADOS = {"KRNY"}
EUROPA = "es fr de it nl be lu ch ie at dk se no fi pl hu ro bg hr el mt lt lv ee cy si sk is".split()
ISO = {"EL": "GR", "UK": "GB"}


def pedir(http: Cliente, tabela: str, **q) -> dict:
    d = json.loads(http.obter(EUROSTAT.format(tabela), params=[(k, x) for k, v in q.items() for x in (v if isinstance(v, list) else [v])], tamanho_maximo=40_000_000).texto)
    if "value" not in d:
        raise ValueError(f"Eurostat, {tabela}: {str(d)[:200]}")
    return d


def rotas(d: dict) -> dict[tuple[str, str], dict[int, float]]:
    """(aeroporto português, outro aeroporto) → ano → valor. Uma rota entre dois aeroportos portugueses vem contada nos dois: aqui também."""
    saida: dict[tuple[str, str], dict[int, float]] = {}
    for x, v in linhas(d):
        _, de, _, para = x["airp_pr"].split("_")
        chave, ano = (MESMO.get(de, de), MESMO.get(para, para)), int(x["time"])
        if chave[0] == chave[1] or chave[1] in IGNORADOS:
            continue
        r = saida.setdefault(chave, {})
        r[ano] = r.get(ano, 0) + v
    return saida


def do_outro_lado(http: Cliente, unidade: str, medida: str, **q) -> dict[tuple[str, str], dict[int, float]]:
    """As mesmas rotas vistas de cada país europeu: (aeroporto português, outro aeroporto) → ano → valor."""
    saida: dict[tuple[str, str], dict[int, float]] = {}
    for pais in EUROPA:
        for x, v in linhas(pedir(http, f"avia_par_{pais}", freq="A", unit=unidade, tra_meas=medida, **q)):
            _, para, c, de = x["airp_pr"].split("_")
            if c == "PT" and MESMO.get(de, de) in NOSSOS:
                r = saida.setdefault((MESMO.get(de, de), MESMO.get(para, para)), {})
                r[int(x["time"])] = r.get(int(x["time"]), 0) + v
    return saida


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.strptime(antes["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=7):
        return False
    http = http or Cliente(tempo_limite=120)
    pas = rotas(pedir(http, "avia_par_pt", freq="A", unit="PAS", tra_meas="PAS_CRD"))
    anos = list(range(INICIO, max(a for r in pas.values() for a in r) + 1))
    u = anos[-1]
    voos = rotas(pedir(http, "avia_par_pt", freq="A", unit="FLIGHT", tra_meas="CAF_PAS", time=str(u)))
    # Onde a tabela portuguesa não tem a rota num ano, vale o que o outro país publica
    for (a, b), r in do_outro_lado(http, "PAS", "PAS_CRD", sinceTimePeriod=str(INICIO)).items():
        for ano, v in r.items():
            if ano <= u and not pas.setdefault((a, b), {}).get(ano):
                pas[a, b][ano] = v
    for (a, b), r in do_outro_lado(http, "FLIGHT", "CAF_PAS", time=str(u)).items():
        if not voos.get((a, b), {}).get(u):
            voos.setdefault((a, b), {})[u] = r.get(u, 0)
    # Entre dois aeroportos portugueses, a rota vem de um lado, do outro ou dos dois
    for a, b in [k for k in pas if k[1] in NOSSOS]:
        for t in (pas, voos):
            for ano, v in t.get((b, a), {}).items():
                if a in {x for x, _ in pas} and not t.setdefault((a, b), {}).get(ano):
                    t[a, b][ano] = v
    conhecidos = {c: x for c, x in json.loads(AEROPORTOS.read_text(encoding="utf-8")).items() if c != "_"}
    faltam = {p for (de, p), r in pas.items() if p not in conhecidos and any(r.get(a, 0) >= 1000 for a in anos)} | {de for de, _ in pas if de not in conhecidos}
    lista = [[de, para, [round(r.get(a, 0)) for a in anos], round(voos.get((de, para), {}).get(u, 0))] for (de, para), r in sorted(pas.items()) if para in conhecidos and de in conhecidos and any(r.get(a) for a in anos)]
    base = {"geo": "PT", "unit": "PAS", "tra_meas": "PAS_CRD", "schedule": "TOTAL"}
    paises: dict[str, dict] = {}
    for freq in ("A", "M"):
        for x, v in linhas(pedir(http, "avia_paocc", freq=freq, **base)):
            c = ISO.get(x["partner"], x["partner"])
            if len(c) == 2 and v > 0:
                paises.setdefault(c, {"anos": {}, "meses": {}})["anos" if freq == "A" else "meses"][x["time"]] = round(v)
    meses = sorted({m for p in paises.values() for m in p["meses"]})
    anos_p = sorted({a for p in paises.values() for a in p["anos"]})
    d = {
        "fonte": "Eurostat, avia_par_pt e avia_paocc", "atualizado": agora.strftime("%Y-%m-%dT%H:%MZ"), "anos": anos,
        "aeroportos": {c: conhecidos[c] for c in sorted({x for r in lista for x in r[:2]})}, "rotas": lista, "semLugar": sorted(faltam),
        "anosPaises": anos_p, "meses": meses, "paises": {c: {"anos": [p["anos"].get(a, 0) for a in anos_p]} for c, p in sorted(paises.items())},
        # Só os meses completos: num mês em que faltam aeroportos, o total cairia sem razão
        "porMes": [sum(p["meses"].get(m, 0) for p in paises.values()) for m in meses],
        "paisesMes": {c: [p["meses"].get(m, 0) for m in meses[-24:]] for c, p in sorted(paises.items()) if sum(p["meses"].get(m, 0) for m in meses[-12:]) >= 50_000},
    }
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True


def conferir(d: dict) -> None:
    u = len(d["anos"]) - 1
    lx = [r for r in d["rotas"] if r[0] == "LPPT" and r[2][u]]
    if len(lx) < 80 or len({r[0] for r in d["rotas"]}) < 8:
        raise ValueError(f"Voos: Lisboa só tem {len(lx)} rotas em {d['anos'][u]}")
    if d["semLugar"]:
        raise ValueError(f"Voos: aeroportos por situar (juntar a data/aeroportos.json): {', '.join(d['semLugar'])}")
    if any(not {r[0], r[1]} <= set(d["aeroportos"]) or r[0] not in NOSSOS for r in d["rotas"]):
        raise ValueError("Voos: uma rota sem aeroporto")
    if not {"ES", "FR", "BR", "PT", "GB"} <= set(d["paises"]) or len(d["porMes"]) != len(d["meses"]):
        raise ValueError("Voos: faltam países ou meses")
