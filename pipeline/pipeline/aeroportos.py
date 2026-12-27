"""Passageiros, voos e carga de cada aeroporto (página /transportes): Eurostat, com os dados da ANAC.

- avia_paoa: passageiros transportados (chegadas e partidas) e voos comerciais de passageiros, por aeroporto, por ano e por mês;
- avia_gooa: carga e correio carregados e descarregados, por ano.

A lista tem todos os aeroportos e aeródromos portugueses que o Eurostat publica. As coordenadas são as de data/aeroportos.json
(OurAirports, domínio público) e, nos aeródromos que não estão nesse ficheiro, as das Redes de Transporte da Direção-Geral do Território.
Saída: data/transportes/aeroportos.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .comercio_mundo import linhas
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "transportes" / "aeroportos.json"
EUROSTAT = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{}"
INTERVALO = timedelta(days=3)
INICIO = 2015
# código ICAO: (lugar, nome oficial quando o tem, código IATA, longitude, latitude, é aeródromo)
AEROPORTOS = {
    "LPPT": ("Lisboa", "Aeroporto Humberto Delgado", "LIS", -9.136, 38.781, False),
    "LPPR": ("Porto", "Aeroporto Francisco Sá Carneiro", "OPO", -8.681, 41.248, False),
    "LPFR": ("Faro", "Aeroporto Gago Coutinho", "FAO", -7.971, 37.016, False),
    "LPBJ": ("Beja", None, "BYJ", -7.932, 38.079, False),
    "LPMA": ("Funchal", "Aeroporto da Madeira – Cristiano Ronaldo", "FNC", -16.775, 32.698, False),
    "LPPS": ("Porto Santo", None, "PXO", -16.35, 33.073, False),
    "LPPD": ("Ponta Delgada", "Aeroporto João Paulo II", "PDL", -25.698, 37.741, False),
    "LPLA": ("Terceira", "Aerogare Civil das Lajes", "TER", -27.091, 38.762, False),
    "LPAZ": ("Santa Maria", None, "SMA", -25.171, 36.971, False),
    "LPHR": ("Horta", None, "HOR", -28.716, 38.52, False),
    "LPPI": ("Pico", None, "PIX", -28.441, 38.554, False),
    "LPSJ": ("São Jorge", None, "SJZ", -28.176, 38.666, False),
    "LPGR": ("Graciosa", None, "GRW", -28.03, 39.092, False),
    "LPFL": ("Flores", None, "FLW", -31.131, 39.455, False),
    "LPCR": ("Corvo", None, "CVU", -31.115, 39.671, False),
    "LPBG": ("Bragança", None, "BGC", -6.707, 41.857, True),
    "LPVR": ("Vila Real", None, "VRL", -7.72, 41.276, True),
    "LPVZ": ("Viseu", None, "VSE", -7.889, 40.723, True),
    "LPCS": ("Cascais", None, "CAT", -9.355, 38.725, True),
    "LPPM": ("Portimão", None, "PRM", -8.582, 37.148, True),
}
# Os códigos antigos do mesmo aeroporto em alguns anos
MESMO = {"LPFU": "LPMA", "LPPO": "LPAZ"}


def valores(http: Cliente, tabela: str, **q) -> dict[str, dict[str, float]]:
    """{aeroporto: {período: valor}}"""
    pares = [("rep_airp", f"PT_{c}") for c in [*AEROPORTOS, *MESMO]] + [("lang", "EN"), ("tra_cov", "TOTAL"), ("schedule", "TOTAL"), *q.items()]
    d = json.loads(http.obter(EUROSTAT.format(tabela), params=pares, tamanho_maximo=20_000_000).texto)
    if "value" not in d:
        raise ValueError(f"Eurostat, {tabela}: {str(d)[:200]}")
    saida: dict[str, dict[str, float]] = {}
    for x, v in linhas(d):
        c = x["rep_airp"].removeprefix("PT_")
        r = saida.setdefault(MESMO.get(c, c), {})
        r[x["time"]] = r.get(x["time"], 0) + v
    return saida


def montar(anual: dict, voos: dict, carga: dict, mensal: dict) -> dict:
    # Um ano só conta se os três maiores aeroportos o tiverem (o último pode ainda estar a chegar)
    grandes = ("LPPT", "LPPR", "LPFR")
    anos = sorted({int(a) for g in grandes for a, v in anual.get(g, {}).items() if v} & set.intersection(*({int(a) for a, v in anual.get(g, {}).items() if v} for g in grandes)))
    if len(anos) < 5 or anual["LPPT"][str(anos[-1])] < 5_000_000:
        raise ValueError(f"passageiros por aeroporto incompletos: {anos}")
    meses = sorted(m for m, v in mensal.get("LPPT", {}).items() if v and all(mensal.get(g, {}).get(m) for g in grandes))
    lista = []
    for c, (lugar, oficial, iata, lon, lat, aerodromo) in AEROPORTOS.items():
        p = [round(anual.get(c, {}).get(str(a), 0)) for a in anos]
        if not any(p[-3:]):
            continue
        u = str(anos[-1])
        lista.append({"icao": c, "iata": iata, "nome": lugar, **({"oficial": oficial} if oficial else {}), "lon": lon, "lat": lat, **({"aerodromo": True} if aerodromo else {}),
                      "anos": p, "meses": [round(mensal.get(c, {}).get(m, 0)) for m in meses],
                      "voos": round(voos[c][u]) if voos.get(c, {}).get(u) else None, "carga": round(carga[c][u]) if carga.get(c, {}).get(u) else None})
    lista.sort(key=lambda a: -a["anos"][-1])
    return {"anos": anos, "meses": meses, "aeroportos": lista}


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    from .parlamento import _gravar

    agora = agora or datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("verificado") and agora - datetime.fromisoformat(antigo["verificado"].replace("Z", "+00:00")) < INTERVALO:
        print("Aeroportos: verificado há pouco; nada a fazer.")
        return False
    http = cliente or Cliente(tempo_limite=120)
    dados = montar(
        valores(http, "avia_paoa", freq="A", unit="PAS", tra_meas="PAS_CRD", sinceTimePeriod=str(INICIO)),
        valores(http, "avia_paoa", freq="A", unit="FLIGHT", tra_meas="CAF_PAS", sinceTimePeriod=str(agora.year - 3)),
        valores(http, "avia_gooa", freq="A", unit="T", tra_meas="FRM_LD_NLD", sinceTimePeriod=str(agora.year - 3)),
        valores(http, "avia_paoa", freq="M", unit="PAS", tra_meas="PAS_CRD", sinceTimePeriod=f"{agora.year - 2}-01"),
    )
    mudou = {k: antigo.get(k) for k in dados} != dados
    tempo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(SAIDA, {**dados, "fonte": "Eurostat, avia_paoa e avia_gooa", "atualizado": tempo if mudou or not antigo.get("atualizado") else antigo["atualizado"], "verificado": tempo})
    print(f"Aeroportos: {len(dados['aeroportos'])}, anos até {dados['anos'][-1]}, meses até {dados['meses'][-1]}{' (mudou)' if mudou else ''}.")
    return mudou
