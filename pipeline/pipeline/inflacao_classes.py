"""A inflação de cada uma das 13 classes de despesa e o seu peso no cabaz, para o simulador
"A minha inflação".

Do Eurostat, para Portugal, com a classificação COICOP 2018 (ECOICOP versão 2):
- prc_hicp_minr: a taxa de variação homóloga do Índice Harmonizado de Preços no Consumidor (IHPC)
  do total e de cada classe, nos últimos meses;
- prc_hicp_iw: o peso de cada classe na despesa das famílias (em permilagem), de cada ano.

Entra o mês mais recente com as 13 classes publicadas (a estimativa rápida, que só tem o total,
fica de fora). Os valores entram tal como publicados. Licença: reutilização livre com indicação da
fonte (CC BY 4.0, aviso de direitos de autor do Eurostat).

Saída: data/imi/ihpc-classes.json (com os outros dados dos simuladores).
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "imi" / "ihpc-classes.json"
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
MESES = 13

CLASSES = [
    ("CP01", "Alimentação e bebidas não alcoólicas"),
    ("CP02", "Bebidas alcoólicas e tabaco"),
    ("CP03", "Vestuário e calçado"),
    ("CP04", "Habitação, água, eletricidade e gás"),
    ("CP05", "Mobiliário e equipamento da casa"),
    ("CP06", "Saúde"),
    ("CP07", "Transportes"),
    ("CP08", "Informação e comunicação"),
    ("CP09", "Lazer, desporto e cultura"),
    ("CP10", "Educação"),
    ("CP11", "Restaurantes e alojamento"),
    ("CP12", "Seguros e serviços financeiros"),
    ("CP13", "Cuidados pessoais e outros bens e serviços"),
]
CODIGOS = ["TOTAL"] + [c for c, _ in CLASSES]


class DadosIncompletos(ValueError):
    pass


def _tabela(d: dict, eixo: str) -> dict[str, dict[str, float]]:
    """{código: {período: valor}} de uma resposta JSON-stat com as dimensões (…, coicop18, …, time)."""
    ids, tamanhos = d["id"], d["size"]
    indices = {k: d["dimension"][k]["category"]["index"] for k in ids}
    inversos = {k: {v: c for c, v in idx.items()} for k, idx in indices.items()}
    out: dict[str, dict[str, float]] = {}
    for chave, valor in d.get("value", {}).items():
        resto = int(chave)
        pos = {}
        for k, n in zip(reversed(ids), reversed(tamanhos)):
            pos[k] = inversos[k][resto % n]
            resto //= n
        out.setdefault(pos[eixo], {})[pos["time"]] = float(valor)
    return out


def ler(taxas: dict, pesos: dict) -> dict:
    t = _tabela(taxas, "coicop18")
    p = _tabela(pesos, "coicop18")
    meses = sorted({m for c in CODIGOS for m in t.get(c, {})})
    completos = [m for m in meses if all(m in t.get(c, {}) for c in CODIGOS)]
    if not completos:
        raise DadosIncompletos("nenhum mês com as 13 classes")
    mes = completos[-1]
    ano = mes[:4]
    if not all(ano in p.get(c, {}) for c, _ in CLASSES):
        anos = sorted({a for c, _ in CLASSES for a in p.get(c, {})})
        ano = next((a for a in reversed(anos) if a <= mes[:4] and all(a in p.get(c, {}) for c, _ in CLASSES)), None)
        if ano is None:
            raise DadosIncompletos("sem os pesos das classes")
    soma = sum(p[c][ano] for c, _ in CLASSES)
    if not 990 <= soma <= 1010:
        raise DadosIncompletos(f"os pesos somam {soma}, não 1000")
    ultimos = [m for m in completos if m <= mes][-12:]
    return {
        "mes": mes,
        "ano_pesos": ano,
        "total": t["TOTAL"][mes],
        "total_serie": {m: t["TOTAL"][m] for m in ultimos},
        "classes": [
            {"codigo": c, "nome": n, "taxa": t[c][mes], "peso": p[c][ano], "serie": {m: t[c][m] for m in ultimos}}
            for c, n in CLASSES
        ],
    }


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=60)
    codigos = [("coicop18", c) for c in CODIGOS]
    taxas = json.loads(cliente.obter(f"{API}/prc_hicp_minr", params=[("geo", "PT"), ("unit", "RCH_A"), ("lastTimePeriod", str(MESES)), *codigos, ("format", "JSON"), ("lang", "EN")]).texto)
    pesos = json.loads(cliente.obter(f"{API}/prc_hicp_iw", params=[("geo", "PT"), ("lastTimePeriod", "3"), *codigos, ("format", "JSON"), ("lang", "EN")]).texto)
    novo = ler(taxas, pesos)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    mudou = {k: antigo.get(k) for k in novo} != novo
    _gravar(SAIDA, {
        **novo,
        "fonte": "Eurostat, Índice Harmonizado de Preços no Consumidor (COICOP 2018)",
        "urls": {
            "taxas": "https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_minr/default/table",
            "pesos": "https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_iw/default/table",
        },
        "atualizado": agora if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "lido": agora,
    })
    print(f"Inflação por classe: {novo['mes']}, total {novo['total']} %{' (mudou)' if mudou else ''}.")
    return mudou
