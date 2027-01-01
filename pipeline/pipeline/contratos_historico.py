"""Os contratos de cada entidade e de cada empresa em cada ano, desde 2012, para os gráficos das fichas (contratos_lupa.py).

A análise lê três anos de contratos; os anteriores já não mudam e ficam aqui somados, uma vez, em historico-e.json (as entidades) e em
historico-m-0.json a historico-m-3.json (as empresas, pelo último algarismo do NIF). Quando um ano sai dos três da análise, `fechar`
junta-o. Cada linha é [ano menos 2000, contratos, valor, valor por ajuste direto]. As regras são as das fichas: o ano é o da assinatura
(ou o da publicação, quando falta), e numa empresa só contam os contratos em que foi a única vencedora.
"""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

from . import contratos_estado

PARTES = 4


def _ficheiros(pasta: Path) -> dict[str, Path]:
    return {"e": pasta / "historico-e.json"} | {f"m{i}": pasta / f"historico-m-{i}.json" for i in range(PARTES)}


def parte(k: str) -> str:
    return f"m{int(k[-1]) % PARTES if k[-1:].isdigit() else 0}"


def ler(pasta: Path) -> tuple[int | None, dict[str, dict[str, list]]]:
    """(o último ano, {"e": entidades, "m": empresas})."""
    res, ate = {"e": {}, "m": {}}, None
    for p, f in _ficheiros(pasta).items():
        if f.exists():
            d = json.loads(f.read_text(encoding="utf-8"))
            res[p[0]] |= d["contratos"]
            ate = d["ate"]
    return ate, res


def gravar(pasta: Path, ate: int, d: dict[str, dict[str, list]]) -> None:
    from .parlamento import _gravar

    for p, f in _ficheiros(pasta).items():
        _gravar(f, {"ate": ate, "contratos": {k: v for k, v in sorted(d[p[0]].items()) if p == "e" or parte(k) == p}})


def somar(ano: int, contratos) -> dict[str, dict[str, list]]:
    """As linhas de um ano, a partir dos contratos dele."""
    from .contratos_lupa import DIA, EMP, ENT, GRU, VAL, linha

    res: dict[str, dict[str, list]] = {"e": defaultdict(lambda: [0, 0.0, 0.0]), "m": defaultdict(lambda: [0, 0.0, 0.0])}
    for c in contratos:
        r = linha(c)
        if not r or r[DIA][:4] != str(ano):
            continue
        for lado, k in (("e", r[ENT]), ("m", r[EMP])):
            if k:
                x = res[lado][k]
                x[0] += 1
                x[1] += r[VAL]
                x[2] += r[VAL] if r[GRU] == "a" else 0
    return {lado: {k: [ano - 2000, x[0], round(x[1]), round(x[2])] for k, x in v.items()} for lado, v in res.items()}


def fechar(pasta: Path, primeiro: int) -> bool:
    """Junta os anos anteriores a `primeiro` que ainda não estão no histórico e cujos contratos ainda se têm."""
    ate, d = ler(pasta)
    guardados, mudou = contratos_estado.anos_guardados(pasta), False
    while ate is not None and ate + 1 < primeiro and ate + 1 in guardados:
        ate += 1
        for lado, v in somar(ate, (c for _, _, c in contratos_estado.ler(pasta, [ate]))).items():
            for k, x in v.items():
                d[lado].setdefault(k, []).append(x)
        mudou = True
    if mudou:
        gravar(pasta, ate, d)
    return mudou
