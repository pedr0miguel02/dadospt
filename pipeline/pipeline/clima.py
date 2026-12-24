"""O calor e o frio em Portugal desde 1980: os graus-dia que o Eurostat publica por mês, para o país e para cada
sub-região NUTS III do continente (conjunto nrg_chddr2_m, com dados do Centro Comum de Investigação da Comissão Europeia).

Os graus-dia medem quanto calor (ou frio) fez e durante quanto tempo. Graus-dia de arrefecimento (CDD): em cada dia com a
temperatura média igual ou acima de 24 °C, a diferença entre essa média e 21 °C. Graus-dia de aquecimento (HDD): em cada dia
com a temperatura média igual ou abaixo de 15 °C, a diferença entre 18 °C e essa média. O valor do mês é a soma dos dias.
O Eurostat não publica valores para os Açores e a Madeira.

Corre com a meteorologia (python -m pipeline meteorologia), uma vez por semana. Só entram os valores tal como o Eurostat os
publica; um mês em falta fica vazio.

Saída: data/meteorologia/clima.json: {anos, regioes: {codigo: {"CDD": [12 meses × anos], "HDD": [...]}}}.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone

from .meteorologia import PASTA
from .rede import Cliente

API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nrg_chddr2_m"
PAGINA = "https://ec.europa.eu/eurostat/databrowser/product/view/nrg_chddr2_m"
SAIDA = PASTA / "clima.json"
SUB_REGIOES = ("111", "112", "119", "11A", "11B", "11C", "11D", "11E", "150", "191", "192", "193", "194", "195", "196", "1A0", "1B0", "1C1",
               "1C2", "1C3", "1C4", "1D1", "1D2", "1D3")
DIAS_ENTRE_LEITURAS = 7


def ler(d: dict) -> dict:
    """{anos, regioes} da resposta JSON-stat do Eurostat."""
    dims, tam = d["id"], d["size"]
    indice = {n: d["dimension"][n]["category"]["index"] for n in dims}
    passo, passos = 1, {}
    for n, t in zip(reversed(dims), reversed(tam)):
        passos[n] = passo
        passo *= t
    meses = list(indice["time"])
    anos = sorted({m[:4] for m in meses})
    regioes: dict[str, dict[str, list]] = {}
    for geo, ig in indice["geo"].items():
        codigo = "PT" if geo == "PT" else geo[2:]
        for medida, im in indice["indic_nrg"].items():
            serie: list[float | None] = [None] * (12 * len(anos))
            for m in meses:
                v = d["value"].get(str(passos["geo"] * ig + passos["indic_nrg"] * im + passos["time"] * indice["time"][m]))
                if v is not None:
                    serie[12 * anos.index(m[:4]) + int(m[5:7]) - 1] = round(float(v), 1)
            if any(x is not None for x in serie):
                regioes.setdefault(codigo, {})[medida] = serie
    if "PT" not in regioes or len(anos) < 40 or len(regioes) < 20:
        raise ValueError(f"{len(regioes)} regiões e {len(anos)} anos")
    return {"anos": anos, "regioes": dict(sorted(regioes.items()))}


def recolher(cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    from .parlamento import _gravar

    agora = agora or datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    lido = antigo.get("lido")
    if lido and (agora - datetime.fromisoformat(lido.replace("Z", "+00:00"))).days < DIAS_ENTRE_LEITURAS:
        return False
    cliente = cliente or Cliente()
    geos = "&".join(f"geo=PT{c}" for c in ("", *SUB_REGIOES))
    d = json.loads(cliente.obter(f"{API}?lang=en&{geos}").texto)
    _gravar(SAIDA, {**ler(d), "fonte": "Eurostat", "url": PAGINA, "atualizado": d.get("updated"), "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ")})
    return True
