"""Os meios de pagamento em Portugal, mês a mês (página /meios-de-pagamento).

Banco de Portugal, BPstat, domínio «Sistemas e instrumentos de pagamento»: as operações de retalho processadas no SICOI, o sistema de compensação
interbancária. Quantidade e valor de cada mês: compras e levantamentos com cartão, transferências, transferências imediatas e débitos diretos; as
compras e os levantamentos com cartões emitidos no estrangeiro e em Portugal; e, uma vez por ano, os cartões ativos.
As operações entre contas do mesmo banco e as compras feitas fora da rede do SICOI não estão incluídas.
Saída: data/temas/pagamentos.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "pagamentos.json"
BASE = "https://bpstat.bportugal.pt/data/v1/domains/8/datasets/"
# quadro → {número da série: nome}. «q» é a quantidade e «v» o valor.
QUADROS = {
    "561baccbc4f3ea9c300d706f30e98fed": {12500727: "compras.q", 12500728: "compras.v", 12500719: "levantamentos.q", 12500720: "levantamentos.v"},
    "4b3f09fa9a32fe920622db20d6b673a5": {
        12500693: "transferencias.q", 12500694: "transferencias.v", 12699120: "imediatas.q", 12699121: "imediatas.v", 12500787: "debitos.q", 12500788: "debitos.v",
    },
    "7c204b15014887c6f0321f7553e5dcd6": {
        12500733: "comprasNacionais.q", 12500734: "comprasNacionais.v", 12500736: "comprasEstrangeiros.q", 12500737: "comprasEstrangeiros.v", 12500738: "comprasLaFora.q", 12500739: "comprasLaFora.v",
        12500745: "levantamentosEstrangeiros.q", 12500746: "levantamentosEstrangeiros.v",
    },
    "2d8f1e2983223b37ab0ec0130fdc49d8": {12500423: "cartoes.total", 12500424: "cartoes.debito", 12500425: "cartoes.credito"},
}


def ler(j: dict, series: dict[int, str]) -> dict[str, dict[str, float]]:
    """nome → {período: valor}, de uma resposta JSON-stat do BPstat (a última dimensão é a data)."""
    datas = j["dimension"]["reference_date"]["category"]["index"]
    tamanhos, nomes = j["size"], j["id"]
    valores = j["value"]
    saida: dict[str, dict[str, float]] = {}
    for s in j["extension"]["series"]:
        nome = series.get(int(s["id"]))
        if not nome:
            continue
        posicao = {d["dimension_id"]: d["category_id"] for d in s["dimension_category"]}
        base = 0
        for i, dim in enumerate(nomes):
            passo = 1
            for t in tamanhos[i + 1:]:
                passo *= t
            if dim == "reference_date":
                passo_data = passo
                continue
            cat = str(posicao[int(dim)])
            indice = j["dimension"][dim]["category"]["index"]
            base += (indice.index(cat) if isinstance(indice, list) else indice[cat]) * passo
        obs = {}
        for k, d in enumerate(datas):
            v = valores.get(str(base + k * passo_data)) if isinstance(valores, dict) else valores[base + k * passo_data]
            if v is not None:
                obs[d[:7]] = v
        saida[nome] = obs
    return saida


def alinhar(tudo: dict[str, dict[str, float]]) -> dict:
    """Uma lista de meses e, para cada operação, a quantidade (milhares de operações) e o valor (milhões de euros) de cada um."""
    meses = sorted({m for n, o in tudo.items() if not n.startswith("cartoes") for m in o})
    primeiro, ultimo = meses[0], meses[-1]
    a, m, todos = int(primeiro[:4]), int(primeiro[5:]), []
    while f"{a}-{m:02d}" <= ultimo:
        todos.append(f"{a}-{m:02d}")
        a, m = (a + 1, 1) if m == 12 else (a, m + 1)
    operacoes: dict[str, dict[str, list]] = {}
    for nome, o in tudo.items():
        op, medida = nome.split(".")
        if op != "cartoes":
            operacoes.setdefault(op, {})[medida] = [None if o.get(k) is None else round(o[k], 0 if medida == "q" else 1) for k in todos]
    anos = sorted({k[:4] for n, o in tudo.items() if n.startswith("cartoes") for k in o})
    cartoes = {n.split(".")[1]: [tudo[n].get(f"{y}-12") for y in anos] for n in tudo if n.startswith("cartoes")}
    return {"meses": todos, "operacoes": operacoes, "cartoes": {"anos": [int(y) for y in anos], **cartoes}}


def conferir(d: dict) -> None:
    o = d["operacoes"]
    if len(d["meses"]) < 300 or set(o) != {"compras", "levantamentos", "transferencias", "imediatas", "debitos", "comprasNacionais", "comprasEstrangeiros", "comprasLaFora", "levantamentosEstrangeiros"}:
        raise ValueError(f"BPstat: faltam séries de pagamentos ({len(d['meses'])} meses)")
    u = len(d["meses"]) - 1
    # Por mês: centenas de milhões de compras (em milhares) e um valor médio por compra entre 15 e 80 euros
    if not 100_000 < o["compras"]["q"][u] < 1_000_000 or not 15 < o["compras"]["v"][u] * 1000 / o["compras"]["q"][u] < 80:
        raise ValueError("BPstat: compras com cartão fora do normal")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(days=2):
        return False
    http = http or Cliente(tempo_limite=90)
    tudo: dict[str, dict[str, float]] = {}
    for quadro, series in QUADROS.items():
        ids = list(series)
        for i in range(0, len(ids), 4):
            r = http.obter(f"{BASE}{quadro}/", params={"lang": "PT", "series_ids": ",".join(map(str, ids[i:i + 4]))}, tamanho_maximo=30_000_000)
            tudo.update(ler(json.loads(r.texto), series))
    d = {"lido": agora.strftime("%Y-%m-%dT%H:%MZ"), "fonte": "Banco de Portugal, BPstat", "url": "https://bpstat.bportugal.pt/dominios/8", **alinhar(tudo)}
    conferir(d)
    mudou = {k: v for k, v in d.items() if k != "lido"} != {k: v for k, v in antes.items() if k != "lido"}
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return mudou
