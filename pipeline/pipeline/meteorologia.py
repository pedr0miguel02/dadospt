"""Meteorologia: dados abertos do IPMA (api.ipma.pt). O aviso legal do IPMA permite usar a informação
sem fins lucrativos, indicando sempre a fonte.

- Avisos meteorológicos (amarelo, laranja e vermelho) por área de aviso: os 18 distritos do continente,
  quatro áreas da Madeira e três grupos de ilhas dos Açores. Guardam-se os avisos em vigor e os já
  anunciados, com o início e o fim em hora UTC.
- Perigo de incêndio rural (RCM) por concelho do continente, para hoje e amanhã: 1 (reduzido) a
  5 (máximo).
- Precipitação diária por concelho do continente: o valor médio da precipitação acumulada das 0 às 24
  horas na área do concelho, que o IPMA obtém por interpolação dos dados das estações automáticas. O
  IPMA publica só os últimos 20 dias; o site guarda os últimos 60 (DIAS_GUARDADOS), para o ficheiro
  não crescer: cada dia novo entra e o mais antigo sai.

- Temperatura diária por concelho do continente: a média, na área do concelho, da máxima e da mínima de cada dia
  (o mesmo método e os mesmos 20 dias da precipitação); o site guarda os últimos 60.
- Previsão diária a cinco dias para cada capital de distrito e cada ilha, índice ultravioleta, estado do mar
  na costa (três dias) e os sismos localizados pelo IPMA nos últimos dias. Estes substituem-se a cada leitura.

O clima desde 1980 (os graus-dia do Eurostat por sub-região) é lido em pipeline/clima.py, também a partir daqui.
A Lua (fases e disco iluminado) vem do USNO e é lida em pipeline/lua.py, a partir daqui.

Saída: data/meteorologia/meteorologia.json (avisos e perigo de incêndio),
data/meteorologia/precipitacao.json e temperatura.json (as séries diárias dos últimos 60 dias) e data/meteorologia/tempo.json
(previsão, UV, mar e sismos).
"""

from __future__ import annotations

import csv
import io
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "meteorologia"
API = "https://api.ipma.pt/open-data/"
AVISOS = API + "forecast/warnings/warnings_www.json"
RCM = API + "forecast/meteorology/rcm/rcm-d{}.json"
PRECIPITACAO = API + "observation/climate/precipitation/prec-p1d-continental-obssup-idw-concelhos-20d.csv"
TEMPERATURA = API + "observation/climate/temperature/t2m-p1d-continental-obssup-idw-concelhos-20d.csv"
LISBOA = ZoneInfo("Europe/Lisbon")
DIAS_GUARDADOS = 60

# Áreas de aviso do IPMA → (código do distrito ou região no mapa do site, nome)
AREAS = {
    "AVR": ("01", "Aveiro"), "BJA": ("02", "Beja"), "BRG": ("03", "Braga"), "BGC": ("04", "Bragança"),
    "CBO": ("05", "Castelo Branco"), "CBR": ("06", "Coimbra"), "EVR": ("07", "Évora"), "FAR": ("08", "Faro"),
    "GDA": ("09", "Guarda"), "LRA": ("10", "Leiria"), "LSB": ("11", "Lisboa"), "PTG": ("12", "Portalegre"),
    "PTO": ("13", "Porto"), "STM": ("14", "Santarém"), "STB": ("15", "Setúbal"), "VCT": ("16", "Viana do Castelo"),
    "VRL": ("17", "Vila Real"), "VIS": ("18", "Viseu"),
    "MCN": ("30", "Madeira, costa norte"), "MCS": ("30", "Madeira, costa sul"),
    "MRM": ("30", "Madeira, regiões montanhosas"), "MPS": ("30", "Porto Santo"),
    "AOR": ("20", "Açores, grupo oriental"), "ACE": ("20", "Açores, grupo central"), "AOC": ("20", "Açores, grupo ocidental"),
}
NIVEIS = {"yellow": "amarelo", "orange": "laranja", "red": "vermelho"}


def _utc(t: str | None) -> str | None:
    """Hora local de Lisboa do IPMA ("2026-12-12T02:03:00") → UTC ("2026-12-12T02:03:00Z")."""
    if not t:
        return None
    try:
        d = datetime.fromisoformat(t)
    except ValueError:
        return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=LISBOA)
    return d.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def avisos(lista: list[dict]) -> list[dict]:
    """Os avisos amarelos, laranja e vermelhos (o verde é a ausência de aviso)."""
    res = []
    for a in lista:
        nivel = NIVEIS.get((a.get("awarenessLevelID") or "").lower())
        area = AREAS.get(a.get("idAreaAviso") or "")
        if not nivel or not area:
            continue
        inicio, fim = _utc(a.get("startTime")), _utc(a.get("endTime"))
        if not inicio or not fim:
            continue
        res.append({
            "area": a["idAreaAviso"],
            "regiao": area[0],
            "nome": area[1],
            "tipo": (a.get("awarenessTypeName") or "").strip(),
            "nivel": nivel,
            "inicio": inicio,
            "fim": fim,
            "texto": re.sub(r"\s+", " ", a.get("text") or "").strip(),
        })
    return sorted(res, key=lambda x: (x["inicio"], x["regiao"], x["area"], x["tipo"]))


def perigo_incendio(d: dict) -> dict:
    """{data, valores: {DICO: 1..5}} de um ficheiro rcm-d0 ou rcm-d1."""
    valores = {}
    for k, v in (d.get("local") or {}).items():
        n = (v.get("data") or {}).get("rcm")
        if re.fullmatch(r"\d{4}", str(v.get("dico") or k)) and isinstance(n, int) and 1 <= n <= 5:
            valores[str(v.get("dico") or k)] = n
    if len(valores) < 200:
        raise ValueError(f"perigo de incêndio: só {len(valores)} concelhos")
    return {"data": d.get("dataPrev"), "valores": dict(sorted(valores.items()))}


def precipitacao(texto: str) -> dict[str, dict[str, float]]:
    """{data: {DICO: mm}} do ficheiro dos últimos 20 dias."""
    res: dict[str, dict[str, float]] = {}
    for r in csv.DictReader(io.StringIO(texto)):
        dia = (r.get("time") or "")[:10]
        dico = (r.get("zid") or "").strip()
        try:
            mm = float(r.get("mean_tp") or "")
        except ValueError:
            continue
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", dia) and re.fullmatch(r"\d{4}", dico) and 0 <= mm < 1000:
            res.setdefault(dia, {})[dico] = round(mm, 1)
    return res


def temperatura(texto: str) -> dict[str, dict[str, list[float]]]:
    """{data: {DICO: [mínima, máxima]}} do ficheiro dos últimos 20 dias, em graus Celsius."""
    res: dict[str, dict[str, list[float]]] = {}
    for r in csv.DictReader(io.StringIO(texto)):
        dia = (r.get("time") or "")[:10]
        dico = (r.get("zid") or "").strip()
        try:
            minima, maxima = float(r.get("mean_mint2m") or ""), float(r.get("mean_maxt2m") or "")
        except ValueError:
            continue
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", dia) and re.fullmatch(r"\d{4}", dico) and -30 < minima <= maxima < 55:
            res.setdefault(dia, {})[dico] = [round(minima, 1), round(maxima, 1)]
    return res


def juntar_precipitacao(antigo: dict, novo: dict[str, dict], dias_guardados: int = DIAS_GUARDADOS) -> dict:
    """(Serve também para as temperaturas.) Os últimos `dias_guardados` dias: os dias novos entram, os que o IPMA voltou a publicar substituem os
    antigos e os mais antigos saem."""
    dias: dict[str, dict[str, float]] = {}
    for k, dia in enumerate(antigo.get("datas") or []):
        for dico, vs in (antigo.get("concelhos") or {}).items():
            if k < len(vs) and vs[k] is not None:
                dias.setdefault(dia, {})[dico] = vs[k]
    for dia, vs in novo.items():
        dias[dia] = vs
    datas = sorted(dias)[-dias_guardados:]
    concelhos = sorted({c for d in datas for c in dias[d]})
    return {"datas": datas, "concelhos": {c: [dias[d].get(c) for d in datas] for c in concelhos}}


# ---------------------------------------------------------------- previsão, UV, mar e sismos

LOCAIS = API + "distrits-islands.json"
TIPOS_TEMPO = API + "weather-type-classe.json"
PREVISAO = API + "forecast/meteorology/cities/daily/{}.json"
UV = API + "forecast/meteorology/uv/uv.json"
LOCAIS_MAR = API + "sea-locations.json"
MAR = API + "forecast/oceanography/daily/hp-daily-sea-forecast-day{}.json"
SISMOS = API + "observation/seismic/{}.json"
AREAS_SISMOS = {7: "Continente e Madeira", 3: "Açores"}


def regiao_do_local(global_id: int | str) -> str:
    """Código do distrito ("01" a "18") ou da região autónoma ("20" Açores, "30" Madeira) de um local do IPMA."""
    g = str(global_id)
    return g[1:3] if g[0] == "1" else "30" if g[0] == "2" else "20"


def _num(x) -> float | None:
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    return None if v <= -99 else v


def previsao(locais: list[dict], por_local: dict[str, list[dict]]) -> dict:
    """A previsão diária de cada capital de distrito e de cada ilha: por local, para cada dia,
    [mínima, máxima, probabilidade de precipitação, tipo de tempo, classe do vento, direção do vento]."""
    lista = sorted(({"id": str(l["globalIdLocal"]), "nome": l["local"], "regiao": regiao_do_local(l["globalIdLocal"]), "lat": float(l["latitude"]), "lon": float(l["longitude"])} for l in locais), key=lambda l: l["id"])
    datas = sorted({x["forecastDate"] for dias in por_local.values() for x in dias})
    valores: dict[str, list] = {}
    for l in lista:
        dias = {x["forecastDate"]: x for x in por_local.get(l["id"], [])}
        linha = [[_num(x.get("tMin")), _num(x.get("tMax")), _num(x.get("precipitaProb")), int(x.get("idWeatherType") or 0), int(x.get("classWindSpeed") or 0), x.get("predWindDir") or ""] if (x := dias.get(d)) else None for d in datas]
        if any(linha):
            valores[l["id"]] = linha
    return {"datas": datas, "locais": [l for l in lista if l["id"] in valores], "valores": valores}


def indice_uv(lista: list[dict]) -> dict:
    """O índice ultravioleta máximo previsto para cada local, por dia: {data: {local: valor}}."""
    res: dict[str, dict[str, float]] = {}
    for x in lista:
        v = _num(x.get("iUv"))
        if v is not None:
            res.setdefault(x["data"], {})[str(x["globalIdLocal"])] = v
    return dict(sorted(res.items()))


def estado_do_mar(locais: list[dict], dias: list[dict]) -> dict:
    """A previsão do mar em cada ponto da costa: por dia, [ondas mín., ondas máx., período mín., período máx.,
    direção da ondulação, temperatura da água mín., máx.]."""
    nomes = {str(l["globalIdLocal"]): {"nome": l["local"], "regiao": regiao_do_local(l["globalIdLocal"]), "lat": float(l["latitude"]), "lon": float(l["longitude"])} for l in locais}
    datas = [d["forecastDate"] for d in dias]
    valores: dict[str, list] = {i: [None] * len(dias) for i in nomes}
    for k, d in enumerate(dias):
        for x in d["data"]:
            i = str(x["globalIdLocal"])
            if i in valores:
                valores[i][k] = [_num(x.get("waveHighMin")), _num(x.get("waveHighMax")), _num(x.get("wavePeriodMin")), _num(x.get("wavePeriodMax")), x.get("predWaveDir") or "", _num(x.get("sstMin")), _num(x.get("sstMax"))]
    return {"datas": datas, "locais": [{"id": i, **n} for i, n in sorted(nomes.items()) if any(valores[i])], "valores": {i: v for i, v in valores.items() if any(v)}}


def sismos(por_area: dict[int, list[dict]]) -> list[dict]:
    """Os sismos dos últimos dias que o IPMA localizou, do mais recente para o mais antigo."""
    res = []
    for area, lista in por_area.items():
        for x in lista:
            m = _num(x.get("magnitud"))
            if m is None or not x.get("time"):
                continue
            res.append({
                "hora": x["time"][:19], "area": AREAS_SISMOS[area], "regiao": (x.get("obsRegion") or "").strip(), "local": x.get("local") or None,
                "lat": _num(x.get("lat")), "lon": _num(x.get("lon")), "magnitude": m, "tipo": x.get("magType") or "",
                "profundidade": _num(x.get("depth")), "sentido": bool(x.get("sensed")), "intensidade": x.get("degree") or None,
            })
    return sorted(res, key=lambda s: s["hora"], reverse=True)


def recolher_tempo(cliente: Cliente) -> dict:
    tempo: dict = {}
    try:
        tipos = json.loads(cliente.obter(TIPOS_TEMPO).texto)["data"]
        tempo["tipos"] = {str(t["idWeatherType"]): t["descWeatherTypePT"] for t in tipos if t["idWeatherType"] > 0}
        locais = json.loads(cliente.obter(LOCAIS).texto)["data"]
        tempo["previsao"] = previsao(locais, {str(l["globalIdLocal"]): json.loads(cliente.obter(PREVISAO.format(l["globalIdLocal"])).texto)["data"] for l in locais})
        tempo["uv"] = {"dias": indice_uv(json.loads(cliente.obter(UV).texto)), "locais": {str(l["globalIdLocal"]): {"nome": l["local"], "regiao": regiao_do_local(l["globalIdLocal"])} for l in locais}}
    except Exception as e:  # noqa: BLE001 - o resto continua
        print(f"Meteorologia (previsão e UV): não foi possível atualizar ({str(e)[:200]}).")
    try:
        locais_mar = json.loads(cliente.obter(LOCAIS_MAR).texto)
        tempo["mar"] = estado_do_mar(locais_mar, [json.loads(cliente.obter(MAR.format(k)).texto) for k in range(3)])
    except Exception as e:  # noqa: BLE001
        print(f"Meteorologia (estado do mar): não foi possível atualizar ({str(e)[:200]}).")
    try:
        tempo["sismos"] = sismos({a: json.loads(cliente.obter(SISMOS.format(a)).texto)["data"] for a in AREAS_SISMOS})
    except Exception as e:  # noqa: BLE001
        print(f"Meteorologia (sismos): não foi possível atualizar ({str(e)[:200]}).")
    return tempo


def recolher(cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente()
    PASTA.mkdir(parents=True, exist_ok=True)
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    mudou = False

    saida = PASTA / "meteorologia.json"
    antigo = json.loads(saida.read_text(encoding="utf-8")) if saida.exists() else {}
    novo = dict(antigo)
    try:
        novo["avisos"] = avisos(json.loads(cliente.obter(AVISOS).texto))
        novo["avisos_lidos"] = agora
    except Exception as e:  # noqa: BLE001 - o resto continua
        print(f"Meteorologia (avisos): não foi possível atualizar ({str(e)[:200]}); fica a versão anterior.")
    try:
        novo["incendio"] = [perigo_incendio(json.loads(cliente.obter(RCM.format(k)).texto)) for k in (0, 1)]
    except Exception as e:  # noqa: BLE001
        print(f"Meteorologia (perigo de incêndio): não foi possível atualizar ({str(e)[:200]}); fica a versão anterior.")
    if {k: v for k, v in novo.items() if k != "avisos_lidos" and k != "atualizado"} != {k: v for k, v in antigo.items() if k != "avisos_lidos" and k != "atualizado"} or not antigo:
        _gravar(saida, {**novo, "fonte": "IPMA", "url": "https://api.ipma.pt/", "atualizado": agora})
        mudou = True

    saida_p = PASTA / "precipitacao.json"
    antigo_p = json.loads(saida_p.read_text(encoding="utf-8")) if saida_p.exists() else {}
    try:
        dias = precipitacao(cliente.obter(PRECIPITACAO).texto)
        if len(dias) < 5:
            raise ValueError(f"só {len(dias)} dias")
        serie = juntar_precipitacao(antigo_p, dias)
        if serie["datas"] != antigo_p.get("datas") or serie["concelhos"] != antigo_p.get("concelhos"):
            _gravar(saida_p, {**serie, "fonte": "IPMA", "url": PRECIPITACAO, "atualizado": agora})
            mudou = True
    except Exception as e:  # noqa: BLE001
        print(f"Meteorologia (precipitação): não foi possível atualizar ({str(e)[:200]}); fica a versão anterior.")
    saida_g = PASTA / "temperatura.json"
    antigo_g = json.loads(saida_g.read_text(encoding="utf-8")) if saida_g.exists() else {}
    try:
        graus = temperatura(cliente.obter(TEMPERATURA).texto)
        if len(graus) < 5:
            raise ValueError(f"só {len(graus)} dias")
        serie = juntar_precipitacao(antigo_g, graus)
        if serie["datas"] != antigo_g.get("datas") or serie["concelhos"] != antigo_g.get("concelhos"):
            _gravar(saida_g, {**serie, "fonte": "IPMA", "url": TEMPERATURA, "atualizado": agora})
            mudou = True
    except Exception as e:  # noqa: BLE001
        print(f"Meteorologia (temperatura): não foi possível atualizar ({str(e)[:200]}); fica a versão anterior.")
    # Previsão, índice UV, estado do mar e sismos: substituem-se a cada leitura (não se acumulam)
    saida_t = PASTA / "tempo.json"
    antigo_t = json.loads(saida_t.read_text(encoding="utf-8")) if saida_t.exists() else {}
    tempo = {**{k: v for k, v in antigo_t.items() if k in ("tipos", "previsao", "uv", "mar", "sismos")}, **recolher_tempo(cliente)}
    if {k: tempo.get(k) for k in ("previsao", "uv", "mar", "sismos")} != {k: antigo_t.get(k) for k in ("previsao", "uv", "mar", "sismos")}:
        _gravar(saida_t, {**tempo, "fonte": "IPMA", "url": "https://api.ipma.pt/", "atualizado": agora})
        mudou = True
    # A Lua (USNO): uma vez por dia, num ficheiro à parte
    try:
        from .lua import recolher as recolher_lua
        if recolher_lua(cliente):
            mudou = True
    except Exception as e:  # noqa: BLE001
        print(f"Lua (USNO): não foi possível atualizar ({str(e)[:200]}); fica a versão anterior.")
    # Os graus-dia do Eurostat desde 1980: uma vez por semana
    try:
        from .clima import recolher as recolher_clima
        if recolher_clima(cliente):
            mudou = True
    except Exception as e:  # noqa: BLE001
        print(f"Clima (Eurostat): não foi possível atualizar ({str(e)[:200]}); fica a versão anterior.")
    print("Meteorologia: atualizado." if mudou else "Meteorologia: sem alterações.")
    return mudou
