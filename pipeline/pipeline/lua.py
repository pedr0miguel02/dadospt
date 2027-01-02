"""A Lua: fases e disco iluminado de cada dia, do Observatório Naval dos Estados Unidos (USNO).

O IPMA não publica dados da Lua. A API do Departamento de Aplicações Astronómicas do USNO
(aa.usno.navy.mil/data/api) publica, sem chave, as fases principais (lua nova, quarto crescente, lua
cheia e quarto minguante, em tempo universal) e, para cada dia e lugar, a fase, a percentagem do disco
iluminado e as horas a que a Lua nasce e se põe. O aviso do sítio diz que toda a informação é pública e
pode ser distribuída ou copiada, pedindo apenas que se indique a fonte.

O site guarda:
- as fases principais desde pouco mais de um mês antes de hoje até cerca de dois meses depois;
- para hoje e os 29 dias seguintes, a fase, a percentagem iluminada e as horas de nascer e de pôr da Lua
  em Lisboa (os instantes ficam em UTC; o site mostra-os na hora legal de Portugal continental);
- para os mesmos dias, as horas de nascer e de pôr do Sol e o início e o fim do crepúsculo civil em Lisboa,
  que vêm na mesma resposta do USNO.

Lê-se uma vez por dia (a data de Lisboa fica no ficheiro); as outras execuções do dia não fazem pedidos.
O ficheiro substitui-se por inteiro, não cresce.

Saída: data/meteorologia/lua.json.
"""

from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "meteorologia" / "lua.json"
API = "https://aa.usno.navy.mil/api/"
FASES = API + "moon/phases/date"
UM_DIA = API + "rstt/oneday"
# O USNO pede que os programas se identifiquem com um ID de até 8 caracteres (opcional)
ID = "Lusometr"
LISBOA = ZoneInfo("Europe/Lisbon")
COORDENADAS = "38.7167, -9.1333"  # Lisboa
DIAS = 30

FASE_PRINCIPAL = {"New Moon": "nova", "First Quarter": "quarto-crescente", "Full Moon": "cheia", "Last Quarter": "quarto-minguante"}
FASE_DO_DIA = {
    "New Moon": "nova", "Waxing Crescent": "crescente", "First Quarter": "quarto-crescente", "Waxing Gibbous": "crescente-gibosa",
    "Full Moon": "cheia", "Waning Gibbous": "minguante-gibosa", "Last Quarter": "quarto-minguante", "Third Quarter": "quarto-minguante", "Waning Crescent": "minguante",
}
# Os acontecimentos do Sol que o site guarda (crepúsculo civil: o Sol a menos de 6 graus abaixo do horizonte)
SOL = {"Begin Civil Twilight": "crepusculo_inicio", "Rise": "sol_nasce", "Set": "sol_poe", "End Civil Twilight": "crepusculo_fim"}
CRESCENTE = {"crescente", "quarto-crescente", "crescente-gibosa"}
MINGUANTE = {"minguante-gibosa", "quarto-minguante", "minguante"}


def _instante(ano: int, mes: int, dia: int, hora: str) -> datetime:
    h, m = (int(x) for x in hora.split(":")[:2])
    return datetime(int(ano), int(mes), int(dia), h, m, tzinfo=timezone.utc)


def _iso(t: datetime) -> str:
    return t.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:00Z")


def fases(resposta: dict) -> list[dict]:
    """As fases principais, por ordem: [{"fase": "cheia", "instante": "2026-12-24T01:28:00Z"}, ...]."""
    saida = []
    for f in resposta.get("phasedata") or []:
        fase = FASE_PRINCIPAL.get(f.get("phase", ""))
        if fase and f.get("time"):
            saida.append({"fase": fase, "instante": _iso(_instante(f["year"], f["month"], f["day"], f["time"]))})
    return sorted(saida, key=lambda f: f["instante"])


def um_dia(resposta: dict) -> dict:
    """Um dia (pedido com tz=0): a data UTC, a fase, a percentagem iluminada, os instantes (UTC) em que a
    Lua nasce e se põe nesse dia UTC e os do Sol (nascer, pôr e crepúsculo civil)."""
    d = resposta["properties"]["data"]
    fase = FASE_DO_DIA.get(d.get("curphase", ""))
    if fase is None:
        raise ValueError(f"fase desconhecida: {d.get('curphase')!r}")
    texto = str(d.get("fracillum", "")).strip()
    m = re.fullmatch(r"(\d+(?:\.\d+)?)\s*%?", texto)
    if not m:
        raise ValueError(f"percentagem iluminada inválida: {texto!r}")
    eventos = []
    for e in d.get("moondata") or []:
        if e.get("phen") in ("Rise", "Set") and e.get("time"):
            eventos.append(("nasce" if e["phen"] == "Rise" else "poe", _iso(_instante(d["year"], d["month"], d["day"], e["time"]))))
    sol = [
        (SOL[e["phen"]], _iso(_instante(d["year"], d["month"], d["day"], e["time"])))
        for e in d.get("sundata") or []
        if e.get("phen") in SOL and e.get("time")
    ]
    return {"data": f"{int(d['year']):04d}-{int(d['month']):02d}-{int(d['day']):02d}", "fase": fase, "iluminada": round(float(m.group(1))), "eventos": eventos, "sol": sol}


def juntar_dias(lidos: list[dict], de: date, n: int = DIAS) -> list[dict]:
    """Os dias de Lisboa de `de` a `de + n - 1`: a fase e a percentagem vêm do dia com a mesma data; as horas
    de nascer e de pôr vêm de todos os dias lidos, pela data de Lisboa de cada instante (no verão, um nascer
    às 23:30 UTC já é no dia seguinte)."""
    por_data = {d["data"]: d for d in lidos}
    eventos: dict[str, dict[str, str]] = {}
    for d in lidos:
        for tipo, instante in [*d["eventos"], *d.get("sol", [])]:
            local = datetime.fromisoformat(instante.replace("Z", "+00:00")).astimezone(LISBOA).date().isoformat()
            eventos.setdefault(local, {}).setdefault(tipo, instante)
    saida = []
    for k in range(n):
        dia = (de + timedelta(days=k)).isoformat()
        if dia not in por_data:
            raise ValueError(f"falta o dia {dia}")
        d = por_data[dia]
        linha = {"data": dia, "fase": d["fase"], "iluminada": d["iluminada"]}
        linha.update(eventos.get(dia, {}))
        saida.append(linha)
    return saida


def recolher(cliente: Cliente | None = None, hoje: date | None = None) -> bool:
    """Lê as fases e os 30 dias a partir de hoje (uma vez por dia). Devolve True se o ficheiro mudou."""
    from .parlamento import _gravar

    hoje = hoje or datetime.now(LISBOA).date()
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antigo.get("gerado_para") == hoje.isoformat():
        return False
    cliente = cliente or Cliente()
    inicio = hoje - timedelta(days=35)
    lista = fases(json.loads(cliente.obter(FASES, params={"date": inicio.isoformat(), "nump": 16, "ID": ID}).texto))
    if len(lista) < 8:
        raise ValueError(f"só {len(lista)} fases")
    # Um dia antes de hoje, para os instantes da madrugada de hoje (hora de verão) que caem no dia UTC anterior
    lidos = [
        um_dia(json.loads(cliente.obter(UM_DIA, params={"date": (hoje + timedelta(days=k)).isoformat(), "coords": COORDENADAS, "tz": 0, "ID": ID}).texto))
        for k in range(-1, DIAS)
    ]
    novo = {"local": "Lisboa", "gerado_para": hoje.isoformat(), "fases": lista, "dias": juntar_dias(lidos, hoje)}
    _gravar(SAIDA, {**novo, "fonte": "U.S. Naval Observatory", "url": "https://aa.usno.navy.mil/data/api", "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")})
    return True
