"""Quanto custam as mesmas coisas em cada país da Europa (Eurostat).

Índices do nível de preços com a média da União igual a 100 (prc_ppp_ind_1, categorias COICOP 2018): um valor de 90 quer dizer que
o mesmo cabaz custa menos 10 % do que na média. Produto a produto, a tabela nova só tem os anos recentes; o conjunto do consumo das
famílias vem desde 1995. Valores tal como publicados. Saída: data/temas/precos-europa.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from .contas_estado import _ler
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "precos-europa.json"
TABELA = "prc_ppp_ind_1"
CONJUNTO = "E011"
PRODUTOS = (
    "A0101", "A01010101", "A01010102", "A01010103", "A01010104", "A01010105", "A01010106", "A01010107", "A01010108", "A01010109", "A010102", "A010201", "A010203",
    "A0104", "A010405", "A010501", "A010503", "A010301", "A010302", "A010701", "A010702", "A010703", "A0111", "A0109", "A0108", "A010801", "A0106", "A0110", "A0112",
)
PAISES = ("EU27_2020", "BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU", "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE", "IS", "NO", "CH", "UK")


def montar(valores: dict[tuple, float], conjunto: dict[tuple, float]) -> dict:
    anos = sorted({a for _, _, a in valores})
    longos = sorted({a for _, a in conjunto})
    sem = lambda g: "EU" if g == "EU27_2020" else g  # noqa: E731
    produtos = {}
    for c in PRODUTOS:
        linhas = {sem(g): [valores.get((c, g, a)) for a in anos] for g in PAISES}
        produtos[c] = {g: v for g, v in linhas.items() if any(x is not None for x in v)}
    return {
        "anos": anos, "produtos": {c: v for c, v in produtos.items() if v},
        "conjunto": {"anos": longos, "valores": {sem(g): [conjunto.get((g, a)) for a in longos] for g in PAISES}},
        "fonte": "Eurostat", "url": f"https://ec.europa.eu/eurostat/databrowser/view/{TABELA}/default/table?lang=en",
    }


def conferir(d: dict) -> None:
    if len(d["produtos"]) < 25 or any("PT" not in v for v in d["produtos"].values()):
        raise ValueError(f"tabela incompleta: {len(d['produtos'])} produtos")
    for c, v in d["produtos"].items():
        if v["EU"][-1] is None or abs(v["EU"][-1] - 100) > 0.05:
            raise ValueError(f"{c}: a média da União devia ser 100 e é {v['EU'][-1]}")


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=120)
    base = {"indic_ppp": "PLI_EU27_2020", "geo": list(PAISES)}
    valores = _ler(http, TABELA, ppp_cat18=list(PRODUTOS), **base)
    conjunto = {(g, a): v for (g, a), v in _ler(http, TABELA, ppp_cat18=CONJUNTO, **base).items()}
    dados = montar(valores, conjunto)
    conferir(dados)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if {k: v for k, v in antes.items() if k != "atualizado"} == json.loads(json.dumps(dados)):
        print("Preços na Europa: sem alterações.")
        return False
    dados["atualizado"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Preços na Europa: {len(dados['produtos'])} produtos, {dados['anos'][0]}-{dados['anos'][-1]}.")
    return True
