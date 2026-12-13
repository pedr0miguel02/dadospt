"""Migrações em Portugal, com os dados do Eurostat (que vêm do INE e da AIMA).

- Estrangeiros a viver em Portugal a 1 de janeiro, por nacionalidade (migr_pop1ctz).
- Autorizações de residência válidas a 31 de dezembro, por motivo e nacionalidade (migr_resvalid).
- Primeiras autorizações de residência do ano, por motivo e nacionalidade (migr_resfirst).
- Aquisições da nacionalidade portuguesa, pela nacionalidade anterior (migr_acq).
- Pedidos de asilo pela primeira vez, por nacionalidade (migr_asyappctza).
- Imigrantes e emigrantes de cada ano (migr_imm1ctz e migr_emi1ctz).

Os valores entram como o Eurostat os publica; os marcados como estimativa ("e") ficam de fora. Os
códigos de país são os do Eurostat (EL é a Grécia, UK o Reino Unido). Lê-se no máximo uma vez por dia;
só se grava quando algum valor muda.

Saída: data/paises/migracoes.json.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "paises" / "migracoes.json"
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
DESDE = 2008
INTERVALO = timedelta(hours=20)

MOTIVOS_VALIDAS = ("FAM", "EDUC", "EMP", "RFG", "SPROT", "OTH")
MOTIVOS_PRIMEIRAS = ("FAM", "EDUC", "EMP", "OTH")


def _passos(doc: dict) -> dict[str, int]:
    ids, tam = doc["id"], doc["size"]
    passo = {d: 1 for d in ids}
    for i in range(len(ids) - 2, -1, -1):
        passo[ids[i]] = passo[ids[i + 1]] * tam[i + 1]
    return passo


def celulas(doc: dict) -> list[tuple[dict[str, str], float]]:
    """Todas as células com valor, sem as estimativas: [({dimensão: categoria}, valor)]."""
    ids = doc["id"]
    passo = _passos(doc)
    cats = {d: list(doc["dimension"][d]["category"]["index"].items()) for d in ids}
    pos = {d: {i: c for c, i in cats[d]} for d in ids}
    valores, sinais = doc.get("value") or {}, doc.get("status") or {}
    res = []
    for k, v in (valores.items() if isinstance(valores, dict) else enumerate(valores)):
        if v is None:
            continue
        if "e" in str(sinais.get(str(k)) or ""):
            continue
        k = int(k)
        chave = {}
        for d in ids:
            i, k = divmod(k, passo[d])
            chave[d] = pos[d][i]
        res.append((chave, float(v)))
    return res


def _pais(c: str) -> bool:
    """Um país estrangeiro (código de duas letras), e não Portugal nem um grupo (EU27_2020_FOR, TOTAL, UNK…)."""
    return bool(re.fullmatch(r"[A-Z]{2}", c)) and c != "PT"


def _pedir(cliente: Cliente, conjunto: str, **filtros) -> list[tuple[dict[str, str], float]]:
    r = cliente.obter(f"{API}/{conjunto}", params={"format": "JSON", "lang": "EN", "geo": "PT", "sinceTimePeriod": str(DESDE), **filtros})
    return celulas(json.loads(r.texto))


def _por_pais(cels, ano: str, extra=lambda c: True) -> dict[str, int]:
    res = {c["citizen"]: int(round(v)) for c, v in cels if c["time"] == ano and _pais(c["citizen"]) and extra(c)}
    return dict(sorted(res.items(), key=lambda x: -x[1]))


def _serie(cels, codigo: str, extra=lambda c: True) -> dict[str, int]:
    return {c["time"]: int(round(v)) for c, v in sorted(cels, key=lambda x: x[0]["time"]) if c["citizen"] == codigo and extra(c)}


def _ultimo_ano(serie: dict[str, int]) -> str | None:
    return max(serie) if serie else None


def populacao(cels) -> dict:
    tot = _serie(cels, "TOTAL")
    estr = _serie(cels, "FOR_STLS")
    ano = _ultimo_ano(estr)
    if not ano:
        raise ValueError("migr_pop1ctz sem estrangeiros")
    um = lambda cod: next((int(round(v)) for c, v in cels if c["citizen"] == cod and c["time"] == ano), None)  # noqa: E731
    return {
        "ano": ano,
        "total": tot.get(ano),
        "estrangeiros": estr[ano],
        "ue": um("EU27_2020_FOR"),
        "fora_ue": um("NEU27_2020_FOR"),
        "apatridas": um("STLS"),
        "serie": estr,
        "paises": _por_pais(cels, ano),
    }


def autorizacoes(cels, motivos: tuple[str, ...]) -> dict:
    so_total = lambda c: c.get("duration", "TOTAL") == "TOTAL"  # noqa: E731
    serie = _serie(cels, "TOTAL", lambda c: so_total(c) and c["reason"] == "TOTAL")
    ano = _ultimo_ano(serie)
    if not ano:
        raise ValueError("autorizações de residência sem total")
    tot_motivo = {c["reason"]: int(round(v)) for c, v in cels if c["time"] == ano and c["citizen"] == "TOTAL" and so_total(c) and c["reason"] in motivos}
    paises: dict[str, dict[str, int]] = {}
    for c, v in cels:
        if c["time"] != ano or not so_total(c) or not _pais(c["citizen"]) or (c["reason"] not in motivos and c["reason"] != "TOTAL"):
            continue
        paises.setdefault(c["citizen"], {})[c["reason"]] = int(round(v))
    paises = {k: v for k, v in sorted(paises.items(), key=lambda x: -x[1].get("TOTAL", 0)) if v.get("TOTAL")}
    return {"ano": ano, "total": serie[ano], "motivos": tot_motivo, "serie": serie, "paises": paises}


def simples(cels, filtro=lambda c: True) -> dict:
    serie = _serie(cels, "TOTAL", filtro)
    ano = _ultimo_ano(serie)
    if not ano:
        raise ValueError("sem total")
    return {"ano": ano, "total": serie[ano], "serie": serie, "paises": _por_pais(cels, ano, filtro)}


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    """Atualiza data/paises/migracoes.json (uma vez por dia). Devolve True se algum valor mudou."""
    from .parlamento import _gravar

    agora = datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    lido = antigo.get("verificado")
    if not forcar and lido and agora - datetime.fromisoformat(lido.replace("Z", "+00:00")) < INTERVALO:
        print("Migrações: verificado há menos de 20 horas.")
        return False
    cliente = cliente or Cliente(tempo_limite=300)
    pop = _pedir(cliente, "migr_pop1ctz", age="TOTAL", sex="T", unit="NR")
    validas = _pedir(cliente, "migr_resvalid", duration="TOTAL", unit="PER")
    primeiras = _pedir(cliente, "migr_resfirst", duration="TOTAL", unit="PER")
    acq = _pedir(cliente, "migr_acq", age="TOTAL", sex="T", unit="NR", agedef="COMPLET")
    asilo = _pedir(cliente, "migr_asyappctza", applicant="FRST", sex="T", age="TOTAL", unit="PER")
    imi = _pedir(cliente, "migr_imm1ctz", age="TOTAL", sex="T", unit="NR", agedef="COMPLET", citizen="TOTAL")
    emi = _pedir(cliente, "migr_emi1ctz", age="TOTAL", sex="T", unit="NR", agedef="COMPLET", citizen="TOTAL")
    dados = {
        "populacao": populacao(pop),
        "autorizacoes": autorizacoes(validas, MOTIVOS_VALIDAS),
        "primeiras": autorizacoes(primeiras, MOTIVOS_PRIMEIRAS),
        "nacionalidade": simples(acq),
        "asilo": simples(asilo),
        "fluxos": {"imigrantes": _serie(imi, "TOTAL"), "emigrantes": _serie(emi, "TOTAL")},
    }
    if dados["populacao"]["estrangeiros"] < 100_000 or len(dados["populacao"]["paises"]) < 50:
        raise ValueError("migrações: valores inesperados")
    mudou = {k: antigo.get(k) for k in dados} != dados
    _gravar(SAIDA, {
        **dados,
        "fonte": "Eurostat (dados do INE e da AIMA)",
        "url": "https://ec.europa.eu/eurostat/web/migration-asylum/international-migration-citizenship/database",
        "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ") if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "verificado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    print(f"Migrações: {dados['populacao']['estrangeiros']} estrangeiros em {dados['populacao']['ano']}{'' if mudou else ' (sem alterações)'}.")
    return mudou
