"""O preço da eletricidade no mercado diário e a produção de cada quarto de hora (página /eletricidade).

REN, Data Hub: a API pública (https://datahub.ren.pt/pt/instrucoes-api/). Os preços são os do mercado diário do MIBEL, em €/MWh, sem redes,
impostos nem a margem do comercializador; os do dia seguinte saem a meio do dia. A produção, o consumo e as trocas com Espanha são a potência
média de cada quarto de hora, em MW, e saem no dia seguinte.
Até 30 de setembro de 2025 o mercado fazia um preço por hora e a API devolve o dia de mercado, que começa à meia-noite de Espanha (23h em
Portugal), com os valores repetidos; desde então há um preço por quarto de hora e o dia é o de Portugal. Aqui fica tudo na hora de Portugal.
Saída: data/temas/eletricidade-mercado.json (os últimos dias, a produção e os preços mensais) e
data/temas/eletricidade-horas.json (o preço médio de cada hora desde 2024).
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "eletricidade-mercado.json"
HORAS = RAIZ / "data" / "temas" / "eletricidade-horas.json"
API = "https://servicebus.ren.pt/datahubapi/electricity/"
LISBOA, MADRID = ZoneInfo("Europe/Lisbon"), ZoneInfo("Europe/Madrid")
QUARTOS_DESDE = date(2025, 10, 1)
INICIO = date(2024, 1, 1)
PRIMEIRO_MES = (2010, 1)
MESES = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
FONTES = {
    "Hídrica": "hidrica", "Eólica": "eolica", "Solar": "solar", "Biomassa": "biomassa", "Gás Natural": "gas", "Outra Térmica": "outra", "Carvão": "carvao", "Ondas": "ondas",
    "Injeção de Baterias": "baterias", "Importação": "importacao", "Exportação": "exportacao", "Consumo": "consumo", "Bombagem": "bombagem", "Consumo Baterias": "cargaBaterias",
}


def pedir(http: Cliente, servico: str, **q: str) -> dict | None:
    """Um pedido à API; None quando o dia ainda não tem dados (a API responde 404)."""
    try:
        d = json.loads(http.obter(API + servico, params={"culture": "pt-PT", **q}).texto)
    except Exception as e:  # noqa: BLE001 — «No data available» vem como erro 404
        if "404" in str(e):
            return None
        raise
    return None if "message" in d else d


def serie(d: dict, nome: str) -> list[float | None]:
    return next(s["data"] for s in d["series"] if s["name"] == nome)


def instantes(dia: date, valores: list[float | None]) -> list[tuple[datetime, float | None]]:
    """O começo de cada período, em UTC. Antes de outubro de 2025 os valores são horas do dia de Espanha e vêm repetidos."""
    if dia < QUARTOS_DESDE:
        v = valores[: len(valores) // 2] if len(valores) >= 46 else valores
        zero, passo = datetime(dia.year, dia.month, dia.day, tzinfo=MADRID).astimezone(timezone.utc), timedelta(hours=1)
    else:
        v, passo = valores, timedelta(minutes=15)
        zero = datetime(dia.year, dia.month, dia.day, tzinfo=LISBOA).astimezone(timezone.utc)
    return [(zero + i * passo, x) for i, x in enumerate(v)]


def juntar(horas: dict[str, list[list[float]]], dia: date, valores: list[float | None]) -> None:
    """Soma os preços de um dia às horas de Portugal a que pertencem (na mudança de hora, a hora repetida junta as duas)."""
    for t, x in instantes(dia, valores):
        if x is None:
            continue
        local = t.astimezone(LISBOA)
        horas.setdefault(local.date().isoformat(), [[] for _ in range(24)])[local.hour].append(x)


def media(v: list[float]) -> float | None:
    return round(sum(v) / len(v), 1) if v else None


def conferir(d: dict) -> None:
    for x in d["dias"]:
        v = x["precos"]
        if not 84 <= len(v) <= 100 or not all(-600 <= y <= 5000 for y in v):
            raise ValueError(f"REN: preços fora do normal a {x['dia']}")
    p = d["producao"]
    if len(p["consumo"]) not in (92, 96, 100) or not 2000 < max(p["consumo"]) < 15000:
        raise ValueError(f"REN: produção fora do normal a {p['dia']}")
    if not d["mensal"]["valores"] or any(v is not None and not -50 < v < 700 for v in d["mensal"]["valores"]):
        raise ValueError("REN: preços mensais fora do normal")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    http = http or Cliente(tempo_limite=40)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(hours=2):
        return False
    hoje = agora.astimezone(LISBOA).date()

    # Os preços de hora a hora: os dias que ainda não estão guardados, mais os três últimos (podem estar a meio)
    guardado = json.loads(HORAS.read_text(encoding="utf-8")) if HORAS.exists() else {"desde": INICIO.isoformat(), "precos": []}
    feitos = len(guardado["precos"]) // 24
    de = max(INICIO, INICIO + timedelta(days=feitos - 4))
    novos: dict[str, list[list[float]]] = {}
    dias: dict[str, list[float | None]] = {}
    d = de
    while d <= hoje + timedelta(days=1):
        r = pedir(http, "ElectricityMarketPricesDaily", date=d.isoformat())
        if r:
            v = serie(r, "PT")
            juntar(novos, d, v)
            # Do dia seguinte falta a última hora, que só sai com o mercado de amanhã
            while v and v[-1] is None:
                v = v[:-1]
            if None not in v:
                dias[d.isoformat()] = v
        d += timedelta(days=1)
    precos = guardado["precos"][: (de - INICIO).days * 24]
    ultimo = max(date.fromisoformat(x) for x in novos)
    while (INICIO + timedelta(days=len(precos) // 24)) <= ultimo:
        k = INICIO + timedelta(days=len(precos) // 24)
        v = novos.get(k.isoformat(), [[] for _ in range(24)])
        # O primeiro dia pedido não traz a sua última hora se o mercado ainda era por hora: fica o que já se sabia
        antigos = guardado["precos"][len(precos): len(precos) + 24] or [None] * 24
        precos += [media(x) if x else antigos[h] for h, x in enumerate(v)]

    # O último dia com a produção completa
    producao = antes.get("producao")
    for atras in range(0, 6):
        k = hoje - timedelta(days=atras)
        if producao and producao["dia"] >= k.isoformat() and not forcar:
            break
        r = pedir(http, "ElectricityProductionBreakdownDaily", date=k.isoformat())
        if r and len(serie(r, "Consumo")) >= 92 and all(x is not None for x in serie(r, "Consumo")):
            producao = {"dia": k.isoformat(), **{FONTES[s["name"]]: [round(x or 0) for x in s["data"]] for s in r["series"] if s["name"] in FONTES}}
            break

    # O preço médio de cada mês
    mensal = antes.get("mensal", {"desde": f"{PRIMEIRO_MES[0]}-{PRIMEIRO_MES[1]:02d}", "valores": []})["valores"]
    # (o mês em curso e o anterior leem-se sempre de novo)
    mensal = mensal[: max(0, (hoje.year - PRIMEIRO_MES[0]) * 12 + hoje.month - PRIMEIRO_MES[1] - 1)]
    a, m = PRIMEIRO_MES[0] + (PRIMEIRO_MES[1] - 1 + len(mensal)) // 12, (PRIMEIRO_MES[1] - 1 + len(mensal)) % 12 + 1
    while (a, m) <= (hoje.year, hoje.month):
        r = pedir(http, "ElectricityMarketPricesMonthly", year=str(a), month=f"{m:02d}")
        mensal.append(r[MESES[m - 1]]["PT"]["Preço Médio"] if r else None)
        a, m = (a + 1, 1) if m == 12 else (a, m + 1)
    while mensal and mensal[-1] is None:
        mensal.pop()

    novo = {
        "lido": agora.strftime("%Y-%m-%dT%H:%MZ"), "fonte": "REN, Data Hub", "url": "https://datahub.ren.pt/pt/eletricidade/",
        "dias": [{"dia": k, "precos": v} for k, v in sorted(dias.items()) if date.fromisoformat(k) >= hoje - timedelta(days=2)],
        "producao": producao, "mensal": {"desde": f"{PRIMEIRO_MES[0]}-{PRIMEIRO_MES[1]:02d}", "valores": mensal},
    }
    conferir(novo)
    mudou = {k: v for k, v in novo.items() if k != "lido"} != {k: v for k, v in antes.items() if k != "lido"} or precos != guardado["precos"]
    SAIDA.write_text(json.dumps(novo, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    HORAS.write_text(json.dumps({"desde": INICIO.isoformat(), "precos": precos}, separators=(",", ":")) + "\n", encoding="utf-8")
    return mudou
