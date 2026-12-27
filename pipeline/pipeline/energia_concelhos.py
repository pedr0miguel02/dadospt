"""Eletricidade em cada concelho do continente: consumo por mês, autoconsumo, carregamento de veículos e interrupções.

Portal de Dados Abertos da E-REDES (CC BY 4.0), a empresa que explora a rede de distribuição ao abrigo das concessões públicas. Só Portugal
continental: nos Açores e na Madeira a rede é da EDA e da EEM, que não publicam estes dados.

- Consumo faturado por mês, em baixa tensão (casas, comércio, pequenas empresas, iluminação das ruas) e nas outras tensões (indústria e
  grandes edifícios). Nas outras tensões, uma parte do consumo vem sem o concelho, em «OUTROS <distrito>», por proteção de dados: em baixa
  tensão isso não acontece, e por isso só a baixa tensão se guarda por concelho. Das outras tensões guarda-se o total do continente.
- Instalações de produção para autoconsumo (UPAC) com contrato ativo no último dia de cada mês, de todas as tecnologias: entre agosto e
  novembro de 2023, um oitavo das instalações vem sem tecnologia atribuída, e contar só as solares dava uma quebra que não existiu.
- Pontos de ligação à rede para carregar veículos elétricos, por trimestre.
- Contratos ativos por mês, que servem para comparar concelhos de tamanhos diferentes.
- Duração (SAIDI BT) e número (SAIFI BT) das interrupções com mais de 3 minutos por cliente de baixa tensão, por ano. Não incluem os
  eventos que a ERSE classifica como excecionais, como o apagão de 28 de abril de 2025: ponderada pelos contratos, a média dos concelhos em
  2025 (87,9 minutos) é a do relatório da qualidade de serviço da E-REDES (87,8).
Saída: data/temas/energia-concelhos.json.
"""

from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "energia-concelhos.json"
BASE = "https://e-redes.opendatasoft.com/api/explore/v2.1/catalog/datasets"
CONSUMO, AUTOCONSUMO, POSTOS = "3-consumos-faturados-por-municipio-ultimos-10-anos", "8-total-upac-mensal", "postos_carregamento_ves"
CONTRATOS, CORTES = "potencia-contratada-contratos-ativos-municipio", "12-continuidade-de-servico-indicadores-gerais-de-continuidade-de-servico"
PEDIDOS = {
    CONSUMO: {"select": "coddistritoconcelho as c,ano,mes,nivel_de_tensao as t,sum(energia_ativa_kwh) as k", "group_by": "coddistritoconcelho,ano,mes,nivel_de_tensao"},
    AUTOCONSUMO: {"select": "codconcelho as c,ano,mes,sum(numero_de_instalacoes) as n,sum(potencia_instalada_upac_kw) as p", "group_by": "codconcelho,ano,mes"},
    CONTRATOS: {"select": "con_code as c,ano,mes,sum(numero_de_contratos) as n", "group_by": "con_code,ano,mes"},
    POSTOS: {"select": "coddistritoconcelho as c,trimestre as q,sum(num_instalacoes) as n", "group_by": "coddistritoconcelho,trimestre"},
    CORTES: {"select": "codigo_concelho as c,ano,saidi_bt_min as m,saifi_bt_num as f", "where": "zona_rqs='Concelho'"},
}
CONCELHOS = 278


def exportar(http: Cliente, conjunto: str) -> list[dict]:
    return json.loads(http.obter(f"{BASE}/{conjunto}/exports/json?{urlencode({**PEDIDOS[conjunto], 'timezone': 'UTC'})}").texto)


def seguidos(de: str, ate: str) -> list[str]:
    a, b = (int(x[:4]) * 12 + int(x[5:]) - 1 for x in (de, ate))
    return [f"{i // 12}-{i % 12 + 1:02d}" for i in range(a, b + 1)]


def tabela(linhas: list[dict], quando, campo: str) -> tuple[list[str], dict[str, dict[str, float]]]:
    t: dict[str, dict[str, float]] = defaultdict(dict)
    for r in linhas:
        t[r["c"]][quando(r)] = r[campo] or 0
    return sorted({q for v in t.values() for q in v}), t


def montar(b: dict[str, list[dict]]) -> dict:
    mes = lambda r: f"{r['ano']}-{int(r['mes']):02d}"  # noqa: E731
    baixa = [r for r in b[CONSUMO] if r["t"].startswith("Baixa")]
    alta = [r for r in b[CONSUMO] if not r["t"].startswith("Baixa")]
    mc, bt = tabela(baixa, mes, "k")
    _, at = tabela(alta, mes, "k")
    ms, n = tabela(b[AUTOCONSUMO], mes, "n")
    _, kw = tabela(b[AUTOCONSUMO], mes, "p")
    mk, contratos = tabela(b[CONTRATOS], mes, "n")
    q, postos = tabela(b[POSTOS], lambda r: r["q"], "n")
    a, minutos = tabela(b[CORTES], lambda r: r["ano"], "m")
    _, vezes = tabela(b[CORTES], lambda r: r["ano"], "f")
    cods = sorted(c for c in bt if c.isdigit())
    meses = [m for m in ms if m in mk]
    return {
        "consumo": {"desde": mc[0], "ate": mc[-1], "meses": len(mc), "outras": [round(sum(v.get(m, 0) for v in at.values()) / 1000) for m in mc]},
        "autoconsumo": {"desde": meses[0], "ate": meses[-1], "meses": len(meses), "kw": [round(sum(v.get(m, 0) for v in kw.values())) for m in meses]},
        "postos": q, "cortes": [int(x) for x in a],
        "concelhos": {c: {
            "bt": [round(bt[c][m] / 1000) if m in bt[c] else None for m in mc],
            "k": [round(contratos[c][m]) if m in contratos[c] else None for m in meses],
            "s": [round(n[c].get(m, 0)) for m in meses],
            "w": round(kw[c].get(meses[-1], 0)),
            "p": [round(postos[c].get(t, 0)) for t in q],
            "m": [round(minutos[c][x], 1) if x in minutos[c] else None for x in a],
            "f": [round(vezes[c][x], 2) if x in vezes[c] else None for x in a],
        } for c in cods},
    }


def conferir(d: dict) -> None:
    def erro(t: str) -> None:
        raise ValueError(f"energia por concelho: {t}")
    c = d["concelhos"]
    if len(c) != CONCELHOS:
        erro(f"{len(c)} concelhos")
    for k in ("consumo", "autoconsumo"):
        if len(seguidos(d[k]["desde"], d[k]["ate"])) != d[k]["meses"]:
            erro(f"faltam meses em {k}")
    if d["cortes"] != list(range(2014, 2014 + len(d["cortes"]))) or len(d["postos"]) < 15:
        erro("anos das interrupções ou trimestres dos postos em falta")
    for cod, v in c.items():
        for k in ("bt", "k", "m", "f"):
            if any(x is None or x < 0 for x in v[k]):
                erro(f"{cod} sem valor em {k}")
        if min(v["bt"]) <= 0 or min(v["k"]) <= 0 or v["s"][-1] > v["k"][-1] * 0.5:
            erro(f"{cod} com valores fora do esperado")
    nac = lambda k, i: sum(v[k][i] for v in c.values())  # noqa: E731
    for i in range(12, d["consumo"]["meses"]):
        if not 0.75 < nac("bt", i) / nac("bt", i - 12) < 1.33:
            erro(f"o consumo de {seguidos(d['consumo']['desde'], d['consumo']['ate'])[i]} muda demasiado em relação ao ano anterior")
    for i in range(1, d["autoconsumo"]["meses"]):
        if not 0.97 < nac("s", i) / nac("s", i - 1) < 1.15 or not 0.98 < nac("k", i) / nac("k", i - 1) < 1.02:
            erro("quebra na série do autoconsumo ou dos contratos")
    if not 6_000_000 < nac("k", -1) < 8_000_000:
        erro(f"{nac('k', -1)} contratos")
    for i, a in enumerate(d["cortes"]):
        media = sum(v["m"][i] * v["k"][-1] for v in c.values()) / nac("k", -1)
        if not 30 < media < 400:
            erro(f"{media:.0f} minutos de interrupção por cliente em {a}")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(days=2.8):
        return False
    http = http or Cliente(tempo_limite=240)
    d = montar({k: exportar(http, k) for k in PEDIDOS})
    conferir(d)
    if antes and any(d[k]["ate"] < antes[k]["ate"] for k in ("consumo", "autoconsumo")):
        raise ValueError("energia por concelho: vieram menos meses do que já havia")
    SAIDA.write_text(json.dumps({"fonte": "E-REDES, Portal de Dados Abertos", "url": "https://e-redes.opendatasoft.com/pages/homepage/", "licenca": "CC BY 4.0", "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Energia por concelho: consumo até {d['consumo']['ate']}, {sum(v['s'][-1] for v in d['concelhos'].values())} instalações de autoconsumo em {d['autoconsumo']['ate']}.")
    return {k: v for k, v in antes.items() if k not in ("lido", "fonte", "url", "licenca")} != d
