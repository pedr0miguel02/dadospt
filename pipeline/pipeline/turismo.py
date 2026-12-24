"""O turismo (página /turismo): as dormidas por país de residência, no país e em cada concelho; as dormidas de cada mês em cada concelho; e para onde
viajam os residentes em Portugal.

INE, inquérito à permanência de hóspedes (0009183, 0012088, 0010415), e Eurostat (tour_dem_ttw). Uma dormida é a permanência de uma pessoa durante uma
noite num estabelecimento de alojamento turístico: um casal que fique três noites são seis dormidas. O dado confidencial fica como `null`.
Saída: data/temas/turismo.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .ine_dados import INE, municipio, numero
from .lixo import ler_eurostat
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "turismo.json"
PAISES, MESES, PAIS_MES = "0009183", "0012088", "0010415"
NOMES = {"Reino Unido da Grã-Bretanha e Irlanda do Norte": "Reino Unido", "Países Baixos (Reino dos)": "Países Baixos", "Estados Unidos da América": "Estados Unidos", "Coreia (República da)": "Coreia do Sul", "Federação da Rússia": "Rússia", "Outros": "Outros países"}
MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]
GRUPOS = {"T", "E"}


def mes(p: str) -> str:
    """«Janeiro de 2022» → «2022-01»."""
    n, a = p.split(" de ")
    return f"{a}-{MES.index(n) + 1:02d}"


def _i(r: dict) -> int | None:
    v = numero(r)
    return None if v is None else int(v)


def origens(d: dict[str, list[dict]]) -> dict:
    anos = sorted(d)
    u = anos[-1]
    pt = {a: {r["dim_3"]: _i(r) for r in d[a] if r["geocod"] == "PT"} for a in anos}
    nomes = {r["dim_3"]: " ".join(r["dim_3_t"].split()) for r in d[u] if r["geocod"] == "PT"}
    ordem = sorted((c for c in nomes if c not in GRUPOS), key=lambda c: (c == "ZZ", -(pt[u].get(c) or 0)))
    ix = {c: i for i, c in enumerate(ordem)}
    concelhos: dict[str, list[int | None]] = {}
    for r in d[u]:
        m = municipio(r)
        if m and r["dim_3"] in ix:
            concelhos.setdefault(m, [0] * len(ordem))[ix[r["dim_3"]]] = None if "…" in str(r.get("ind_string")) else (_i(r) or 0)
    return {"anos": [int(a) for a in anos], "paises": [[c, NOMES.get(nomes[c], nomes[c])] for c in ordem], "nacional": [[pt[a].get(c) for a in anos] for c in ordem], "total": [pt[a].get("T") for a in anos],
            "concelhos": {c: v for c, v in sorted(concelhos.items())}}


def mensal(d: dict[str, list[dict]], n: dict[str, list[dict]]) -> dict:
    meses = sorted(mes(p) for p in d)
    por = {mes(p): l for p, l in d.items()}
    concelhos: dict[str, list[int | None]] = {}
    for i, m in enumerate(meses):
        for r in por[m]:
            c = municipio(r)
            if c and r.get("dim_3_t") == "Total":
                concelhos.setdefault(c, [None] * len(meses))[i] = _i(r)
    nac = {mes(p): {r["dim_3_t"]: _i(r) for r in l if r["geocod"] == "PT"} for p, l in n.items()}
    longos = sorted(nac)
    return {"meses": meses, "mensal": {c: v for c, v in sorted(concelhos.items())}, "mesesPais": longos, "residentes": [nac[m].get("Portugal") for m in longos], "estrangeiros": [nac[m].get("Estrangeiro") for m in longos]}


def viagens(http: Cliente) -> dict:
    v, o = ler_eurostat(http, "tour_dem_ttw", geo="PT", purpose="TOTAL", duration="N_GE1", unit="NR")
    ix = {k: i for i, k in enumerate(o)}
    por: dict[str, dict[str, float]] = {}
    for k, x in v.items():
        por.setdefault(k[ix["c_dest"]], {})[k[ix["time"]]] = x
    anos = sorted(por["FOR"])
    fora = {c: x for c, x in por.items() if len(c) == 2 and c != "PT"}
    return {"viagens": {"anos": [int(a) for a in anos], "dentro": [round(por["DOM"].get(a, 0)) for a in anos], "fora": [round(por["FOR"][a]) for a in anos],
                        "destinos": {c: [None if a not in x else round(x[a]) for a in anos] for c, x in sorted(fora.items(), key=lambda y: -(y[1].get(anos[-1]) or 0)) if anos[-1] in x}}}


def conferir(d: dict) -> None:
    if len(d["concelhos"]) < 300 or len(d["mensal"]) < 300 or len(d["paises"]) < 40:
        raise ValueError(f"turismo: {len(d['concelhos'])} concelhos, {len(d['mensal'])} com meses, {len(d['paises'])} países")
    u = len(d["anos"]) - 1
    if abs(sum(l[u] or 0 for l in d["nacional"]) / d["total"][u] - 1) > 0.002:
        raise ValueError("turismo: os países não somam o total")
    soma = sum(v or 0 for l in d["concelhos"].values() for v in l)
    if abs(soma / d["total"][u] - 1) > 0.02:
        raise ValueError(f"turismo: os concelhos somam {soma} e o país {d['total'][u]}")
    if None in d["residentes"] or None in d["estrangeiros"]:
        raise ValueError("turismo: faltam meses no país")


def recolher(forcar: bool = False, ine=None, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00")) < timedelta(days=6):
        return False
    ine = ine or INE()
    d = {**origens(ine.ler(PAISES)), **mensal(ine.ler(MESES), ine.ler(PAIS_MES)), **viagens(http or Cliente(tempo_limite=120))}
    conferir(d)
    if antes and len(d["mesesPais"]) < len(antes["mesesPais"]):
        raise ValueError("turismo: vieram menos meses do que já havia")
    SAIDA.write_text(json.dumps({"fonte": "INE, inquérito à permanência de hóspedes; Eurostat", "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Turismo: {d['total'][-1]} dormidas em {d['anos'][-1]}, meses até {d['meses'][-1]}.")
    return {k: v for k, v in antes.items() if k not in ("atualizado", "fonte")} != d


if __name__ == "__main__":
    import sys
    from .ine_dados import Pasta
    recolher(forcar=True, ine=Pasta(sys.argv[1]) if len(sys.argv) > 1 else None)
