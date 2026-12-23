"""Os medicamentos: quanto custam ao SNS e aos utentes em cada mês, para que servem, os genéricos, os preços e as reações adversas.

Portal da Transparência do SNS (Infarmed), só o Continente:
- despesa nas farmácias (parte do SNS e parte dos utentes) e nos hospitais do SNS, mês a mês, desde 2011;
- despesa do SNS nas farmácias por grupo farmacoterapêutico. **2019 fica de fora**: a partir de junho desse ano, cada grupo traz cerca de um
  oitavo do que o próprio portal dá no total;
- unidades de genéricos e preço médio por embalagem.

As reações adversas vêm dos relatórios anuais do Sistema Nacional de Farmacovigilância (Infarmed), que só existem em PDF com desenhos: os
números de cada ano copiaram-se à mão (`REACOES`) e as somas confirmam-se em `conferir`. Quando sair um relatório novo, junta-se a linha.

Saída: data/temas/medicamentos.json.
"""

from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

from . import sns
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "medicamentos.json"
FARMACIAS, HOSPITAIS, GRUPOS = "despesa-com-medicamentos-no-ambulatorio-sns", "despesa-com-medicamentos-nos-hospitais-do-sns", "dispensa-de-medicamentos-por-grupo-farmacoterapeutico"
GENERICOS, PRECOS = "genericos", "preco-medio-por-embalagem"
REGIOES = ["Norte", "Centro", "Lisboa e Vale do Tejo", "Alentejo", "Algarve"]
RELATORIOS = "https://www.infarmed.pt/web/infarmed/entidades/medicamentos-uso-humano/farmacovigilancia/notificacao-de-ram/relatorios_analise_periodica_dados"
# Ano: total de notificações, profissionais de saúde, utentes, indústria farmacêutica
REACOES = {
    2016: (5698, 2457, 329, 2912), 2017: (6105, 2373, 277, 3455), 2018: (10819, 3031, 458, 7330), 2019: (11585, 3141, 436, 8008), 2020: (8801, 2756, 307, 5738),
    2021: (39267, 21746, 4980, 12541), 2022: (26932, 4140, 1762, 21030), 2023: (11153, 3884, 535, 6734), 2024: (11218, 3987, 555, 6676), 2025: (12349, 4585, 464, 7300),
}


def regiao(nome: str) -> str:
    return "Lisboa e Vale do Tejo" if nome.startswith("Lisboa") else nome


def montar(farmacias: list[dict], hospitais: list[dict], grupos: list[dict], genericos: list[dict], precos: list[dict]) -> dict:
    meses = sorted({x["tempo"][:7] for x in farmacias})
    i = {m: k for k, m in enumerate(meses)}
    n = len(meses)
    sns_, utentes, hosp = [0.0] * n, [0.0] * n, [0.0] * n
    tem = [0] * n
    por_regiao: dict[tuple[str, str], float] = defaultdict(float)
    for x in farmacias:
        k = i[x["tempo"][:7]]
        sns_[k] += x["encargos_sns_ambulatorio"] or 0
        utentes[k] += x["encargos_utentes_ambulatorio"] or 0
        por_regiao[x["tempo"][:7], regiao(x["regiao"])] += x["encargos_sns_ambulatorio"] or 0
    for x in hospitais:
        if x["tempo"][:7] in i:
            hosp[i[x["tempo"][:7]]] += x["encargos_sns_hospitalar"] or 0
            tem[i[x["tempo"][:7]]] += 1
    g: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    mg: dict[str, set] = defaultdict(set)
    somas: dict[str, float] = defaultdict(float)
    for x in grupos:
        a = x["tempo"][:4]
        g[x["grupo_terapeutico"].strip()][a] += x["encargos_sns_ambulatorio"] or 0
        somas[x["tempo"][:7]] += x["encargos_sns_ambulatorio"] or 0
        mg[a].add(x["tempo"][:7])
    # Um ano em que os grupos não somam o total da despesa não se mostra
    maus = {m[:4] for m, v in somas.items() if m in i and abs(v - sns_[i[m]]) > 0.03 * sns_[i[m]]}
    anos_g = sorted(a for a in mg if a not in maus)
    ug: dict[tuple[str, str], list[float]] = defaultdict(lambda: [0.0, 0.0])
    for x in genericos:
        for r in (regiao(x["regiao"]), "Continente"):
            u = ug[x["tempo"][:4], r]
            u[0] += x["unidades_dispensadas_ambulatorio"] or 0
            u[1] += x["unidades_dispensadas_genericos"] or 0
    anos = sorted({a for a, _ in ug})
    p: dict[str, list[float]] = defaultdict(lambda: [0.0] * 4)
    for x in precos:
        for k, c in enumerate(("valor_pvp_ambulatorio", "n_o_de_embalagens_ambulatorio", "valor_pvp_genericos", "n_o_de_embalagens_genericos")):
            p[x["tempo"][:4]][k] += x[c] or 0
    return {
        "meses": meses, "farmaciasSns": [round(v) for v in sns_], "farmaciasUtentes": [round(v) for v in utentes], "hospitais": [round(v) if tem[k] == 5 else None for k, v in enumerate(hosp)],
        "grupos": {"anos": anos_g, "meses": [len(mg[a]) for a in anos_g], "fora": sorted(maus), "valores": {k: [round(v.get(a, 0)) for a in anos_g] for k, v in sorted(g.items(), key=lambda z: -z[1].get(anos_g[-1], 0))}},
        "genericos": {"anos": anos, "quota": {r: [round(ug[a, r][1] / ug[a, r][0] * 100, 1) for a in anos] for r in ["Continente", *REGIOES]}},
        "precos": {"anos": sorted(p), "medio": [round(p[a][0] / p[a][1], 2) for a in sorted(p)], "generico": [round(p[a][2] / p[a][3], 2) for a in sorted(p)], "embalagens": [round(p[a][1]) for a in sorted(p)]},
        "reacoes": {str(a): list(v) for a, v in REACOES.items()},
    }


def conferir(d: dict) -> None:
    n = len(d["meses"])
    if d["meses"][0] != "2011-01" or n < 189 or n != (int(d["meses"][-1][:4]) - 2011) * 12 + int(d["meses"][-1][5:]):
        raise ValueError(f"meses: {n}, até {d['meses'][-1]}")
    for c in ("farmaciasSns", "farmaciasUtentes", "hospitais"):
        maus = [d["meses"][k] for k, v in enumerate(d[c]) if v is not None and not 30e6 < v < 900e6]
        if maus:
            raise ValueError(f"{c}: valores estranhos em {maus[:5]}")
    if len(d["grupos"]["valores"]) < 15 or len(d["grupos"]["anos"]) < 14:
        raise ValueError(f"grupos: {d['grupos']['anos']}")
    if not all(20 < q < 80 for l in d["genericos"]["quota"].values() for q in l):
        raise ValueError("genéricos")
    for a, (t, *partes) in d["reacoes"].items():
        if sum(partes) != t:
            raise ValueError(f"reações adversas de {a}: {partes} não somam {t}")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    http = http or Cliente(tempo_limite=90)
    bases = (FARMACIAS, HOSPITAIS, GRUPOS, GENERICOS, PRECOS)
    marcas = [sns.alterada(http, b) for b in bases]
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes.get("alteradas") == marcas and antes.get("reacoes") == {str(a): list(v) for a, v in REACOES.items()} and not forcar:
        return False
    d = montar(*(sns.exportar(http, b) for b in bases))
    conferir(d)
    d = {"alteradas": marcas, "fonte": "Portal da Transparência do SNS e Infarmed", "url": sns.PAGINA.format(FARMACIAS), "urlReacoes": RELATORIOS, "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), **d}
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
