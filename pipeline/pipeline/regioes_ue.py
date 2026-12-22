"""
As regiões de Portugal na Europa: alguns indicadores do Eurostat para todas as regiões NUTS 2 da União
Europeia, no ano mais recente com valores para a maior parte delas (data/paises/regioes.json).

Corre com a ficha dos países (python -m pipeline paises), uma vez por semana. Só entram os valores tal como
o Eurostat os publica: os estimados (sinal «e») ficam de fora; os provisórios («p») e os de baixa
fiabilidade («u») ficam, com o sinal. O valor da UE e o de Portugal são os que o Eurostat publica para o
mesmo ano. O site não calcula nada a partir destes valores, só os ordena.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone

from .rede import Cliente

API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
UE = frozenset("AT BE BG CY CZ DE DK EE EL ES FI FR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split())
MIN_REGIOES = 150
MIN_PORTUGAL = 5

# chave: (conjunto, filtros, descrição para o site)
INDICADORES: dict[str, tuple[str, dict[str, str], dict]] = {
    "pib": ("nama_10r_2gdp", {"unit": "PPS_HAB_EU27_2020"}, {
        "nome": "PIB por habitante", "unidade": "% da média da UE", "casas": 0, "polaridade": "mais_melhor", "tema": "economia",
        "explicacao": "Produto interno bruto por habitante, em paridades de poder de compra, em percentagem da média da União Europeia (100 = média).",
    }),
    "emprego": ("lfst_r_lfe2emprt", {"sex": "T", "age": "Y20-64", "unit": "PC"}, {
        "nome": "Taxa de emprego", "unidade": "% das pessoas dos 20 aos 64 anos", "casas": 1, "polaridade": "mais_melhor", "tema": "emprego-e-rendimentos",
        "explicacao": "Percentagem das pessoas dos 20 aos 64 anos que têm trabalho.",
    }),
    "desemprego": ("lfst_r_lfu3rt", {"sex": "T", "age": "Y15-74", "unit": "PC", "isced11": "TOTAL"}, {
        "nome": "Taxa de desemprego", "unidade": "% da população ativa", "casas": 1, "polaridade": "menos_melhor", "tema": "emprego-e-rendimentos",
        "explicacao": "Percentagem das pessoas dos 15 aos 74 anos que querem trabalhar e procuram emprego, entre as que trabalham ou procuram trabalho.",
    }),
    "neet": ("edat_lfse_22", {"sex": "T", "age": "Y15-29", "unit": "PC", "wstatus": "NEMP", "training": "NO_FE_NO_NFE"}, {
        "nome": "Jovens que não estudam nem trabalham", "unidade": "% dos jovens dos 15 aos 29 anos", "casas": 1, "polaridade": "menos_melhor", "tema": "educacao",
        "explicacao": "Percentagem dos jovens dos 15 aos 29 anos que não têm emprego e não estão a estudar nem em formação.",
    }),
    "superior": ("edat_lfse_04", {"sex": "T", "age": "Y25-64", "unit": "PC", "isced11": "ED5-8"}, {
        "nome": "Pessoas com ensino superior", "unidade": "% das pessoas dos 25 aos 64 anos", "casas": 1, "polaridade": "mais_melhor", "tema": "educacao",
        "explicacao": "Percentagem das pessoas dos 25 aos 64 anos que concluíram o ensino superior.",
    }),
    "abandono": ("edat_lfse_16", {"sex": "T", "unit": "PC"}, {
        "nome": "Abandono escolar precoce", "unidade": "% dos jovens dos 18 aos 24 anos", "casas": 1, "polaridade": "menos_melhor", "tema": "educacao",
        "explicacao": "Percentagem dos jovens dos 18 aos 24 anos que não acabaram o ensino secundário e não estão a estudar nem em formação.",
    }),
    "vida": ("demo_r_mlifexp", {"sex": "T", "age": "Y_LT1", "unit": "YR"}, {
        "nome": "Esperança de vida à nascença", "unidade": "anos", "casas": 1, "polaridade": "mais_melhor", "tema": "saude",
        "explicacao": "Número de anos que se espera que viva uma pessoa que nasce hoje, se as condições de mortalidade se mantiverem.",
    }),
    "medicos": ("hlth_rs_physreg", {"unit": "P_HTHAB"}, {
        "nome": "Médicos", "unidade": "por 100 mil habitantes", "casas": 0, "polaridade": "mais_melhor", "tema": "saude",
        "explicacao": "Número de médicos por cada 100 mil habitantes da região. A definição de médico não é igual em todos os países.",
    }),
    "pobreza": ("ilc_peps11n", {"unit": "PC"}, {
        "nome": "Risco de pobreza ou exclusão social", "unidade": "% da população", "casas": 1, "polaridade": "menos_melhor", "tema": "protecao-social",
        "explicacao": "Percentagem das pessoas em risco de pobreza, em privação material e social severa ou em agregados com muito pouco trabalho.",
    }),
    "id": ("rd_e_gerdreg", {"sectperf": "TOTAL", "unit": "PC_GDP"}, {
        "nome": "Despesa em investigação e desenvolvimento", "unidade": "% do PIB", "casas": 2, "polaridade": "mais_melhor", "tema": "ciencia-e-digital",
        "explicacao": "Despesa de empresas, Estado, universidades e instituições sem fins lucrativos em investigação e desenvolvimento, em percentagem do PIB da região.",
    }),
    "internet": ("isoc_r_iacc_h", {"unit": "PC_HH"}, {
        "nome": "Famílias com internet em casa", "unidade": "% das famílias", "casas": 0, "polaridade": "mais_melhor", "tema": "ciencia-e-digital",
        "explicacao": "Percentagem das famílias com pelo menos uma pessoa dos 16 aos 74 anos que têm acesso à internet em casa.",
    }),
    "rendimento": ("nama_10r_2hhinc", {"unit": "PPS_EU27_2020_HAB", "na_item": "B6N", "direct": "BAL"}, {
        "nome": "Rendimento disponível das famílias", "unidade": "€ PPC por habitante", "casas": 0, "polaridade": "mais_melhor", "tema": "emprego-e-rendimentos",
        "explicacao": "O que as famílias têm para gastar ou poupar depois dos impostos e das prestações sociais, por habitante, em paridades de poder de compra, que corrigem as diferenças de preços entre países.",
    }),
    "camas": ("hlth_rs_bdsrg2", {"unit": "P_HTHAB"}, {
        "nome": "Camas de hospital", "unidade": "por 100 mil habitantes", "casas": 0, "polaridade": "mais_melhor", "tema": "saude",
        "explicacao": "Número de camas dos hospitais, públicos e privados, por cada 100 mil habitantes da região.",
    }),
    "longa": ("lfst_r_lfu2ltu", {"sex": "T", "age": "Y20-64", "unit": "PC_ACT", "isced11": "TOTAL"}, {
        "nome": "Desemprego de longa duração", "unidade": "% da população ativa", "casas": 1, "polaridade": "menos_melhor", "tema": "emprego-e-rendimentos",
        "explicacao": "Percentagem das pessoas dos 20 aos 64 anos que procuram trabalho há um ano ou mais, entre as que trabalham ou procuram trabalho.",
    }),
    "formacao": ("trng_lfse_04", {"sex": "T", "age": "Y25-64", "unit": "PC"}, {
        "nome": "Adultos em formação", "unidade": "% das pessoas dos 25 aos 64 anos", "casas": 1, "polaridade": "mais_melhor", "tema": "educacao",
        "explicacao": "Percentagem das pessoas dos 25 aos 64 anos que estudaram ou fizeram formação nas quatro semanas anteriores ao inquérito.",
    }),
    "infantil": ("demo_r_minfind", {"unit": "RT"}, {
        "nome": "Mortalidade infantil", "unidade": "por 1000 nados-vivos", "casas": 1, "polaridade": "menos_melhor", "tema": "saude",
        "explicacao": "Crianças que morrem antes de fazer um ano, por cada 1000 nascidas vivas. Nas regiões com poucos nascimentos, o valor muda muito de um ano para o outro.",
    }),
    "estrada": ("tran_r_acci", {"unit": "P_MHAB", "victim": "KIL"}, {
        "nome": "Mortos na estrada", "unidade": "por milhão de habitantes", "casas": 0, "polaridade": "menos_melhor", "tema": "transportes",
        "explicacao": "Pessoas que morreram em acidentes de viação, por cada milhão de habitantes da região.",
    }),
}


def _passos(doc: dict) -> dict[str, int]:
    ids, tam = doc["id"], doc["size"]
    passo = {d: 1 for d in ids}
    for i in range(len(ids) - 2, -1, -1):
        passo[ids[i]] = passo[ids[i + 1]] * tam[i + 1]
    return passo


def _valores(doc: dict) -> dict[str, dict[str, tuple[float, str]]]:
    """{ano: {região: (valor, sinal)}}, sem os valores estimados. As outras dimensões têm um só valor."""
    for d, n in zip(doc["id"], doc["size"]):
        if d not in ("geo", "time") and n != 1:
            raise RuntimeError(f"regiões da UE: a dimensão {d} tem {n} valores (filtros incompletos)")
    passo = _passos(doc)
    geos = doc["dimension"]["geo"]["category"]["index"]
    anos = doc["dimension"]["time"]["category"]["index"]
    valores, sinais = doc.get("value") or {}, doc.get("status") or {}
    saida: dict[str, dict[str, tuple[float, str]]] = {}
    for ano, j in anos.items():
        do_ano: dict[str, tuple[float, str]] = {}
        for geo, i in geos.items():
            k = str(i * passo["geo"] + j * passo["time"])
            v = valores.get(k)
            if v is None:
                continue
            sinal = str(sinais.get(k) or "")
            if "e" in sinal:
                continue
            do_ano[geo] = (float(v), "".join(c for c in sinal if c in "pu"))
        saida[ano] = do_ano
    return saida


def _regional(geo: str) -> bool:
    return len(geo) == 4 and geo[:2] in UE and not geo.endswith("ZZ")


def indicador(cliente: Cliente, chave: str, desde: int) -> dict:
    conjunto, filtros, meta = INDICADORES[chave]
    comum = {"format": "JSON", "lang": "EN", "sinceTimePeriod": str(desde), **filtros}
    r = cliente.obter(f"{API}/{conjunto}", params={**comum, "geoLevel": "nuts2"})
    doc = json.loads(r.texto)
    por_ano = _valores(doc)
    nomes = doc["dimension"]["geo"]["category"].get("label", {})
    ano = None
    for a in sorted(por_ano, reverse=True):
        regioes = {g: x for g, x in por_ano[a].items() if _regional(g)}
        if len(regioes) >= MIN_REGIOES and sum(g.startswith("PT") for g in regioes) >= MIN_PORTUGAL:
            ano = a
            break
    if ano is None:
        raise RuntimeError(f"regiões da UE: {conjunto} sem um ano com {MIN_REGIOES} regiões")
    regioes = {g: x for g, x in por_ano[ano].items() if _regional(g)}
    # O valor da UE e o de Portugal publicados para o mesmo ano
    r2 = cliente.obter(f"{API}/{conjunto}", params=[*comum.items(), ("geo", "EU27_2020"), ("geo", "PT")])
    nacional = _valores(json.loads(r2.texto)).get(ano, {})
    return {
        "chave": chave,
        **meta,
        "conjunto": conjunto,
        "url": f"https://ec.europa.eu/eurostat/databrowser/view/{conjunto}/default/table?lang=pt",
        "ano": ano,
        "ue": nacional["EU27_2020"][0] if "EU27_2020" in nacional else None,
        "portugal": nacional["PT"][0] if "PT" in nacional else None,
        "regioes": [[g, v, s] if s else [g, v] for g, (v, s) in sorted(regioes.items())],
        "nomes": {g: nomes.get(g, g) for g in regioes},
    }


def recolher(cliente: Cliente) -> dict:
    """Todos os indicadores; um que falhe fica de fora (o site mostra os outros)."""
    desde = datetime.now(timezone.utc).year - 7
    indicadores, nomes, falhas = [], {}, []
    for chave in INDICADORES:
        try:
            x = indicador(cliente, chave, desde)
        except Exception as e:  # noqa: BLE001
            falhas.append(f"{chave}: {str(e)[:140]}")
            continue
        nomes.update(x.pop("nomes"))
        indicadores.append(x)
    for f in falhas:
        print(f"  regiões da UE: {f}")
    if len(indicadores) < len(INDICADORES) // 2:
        raise RuntimeError("regiões da UE: falharam mais de metade dos indicadores")
    return {
        "fonte": "Eurostat (regiões NUTS 2)",
        "indicadores": indicadores,
        "nomes": dict(sorted(nomes.items())),
    }
