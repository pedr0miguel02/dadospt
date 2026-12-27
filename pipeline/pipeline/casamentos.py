"""Casamentos e divórcios (página /casamentos-e-divorcios). INE, Estatísticas de casamentos e de divórcios.

- por mês desde 1995 (0004892, 0008137, 0012694 e, no ano em curso, 0012095, que é preliminar);
- por concelho: casamentos registados (0012695), percentagem de católicos entre os casais que foram viver para o concelho (0013338) e divórcios (0013271 e taxa bruta 0013262);
- idade média ao primeiro casamento (0001348) e a qualquer casamento (0001347) desde 1970, e ao divórcio (0013478, 0013479);
- idade dos noivos e forma de celebração (0012679), regime de bens (0012681) e estado civil anterior (0012683), nos casamentos entre pessoas de sexo oposto;
- entre pessoas do mesmo sexo (0008138, 0012695);
- duração dos casamentos que acabaram em divórcio (0013263), e casamentos que acabaram por morte ou por divórcio (0013274).
Os totais por ano desde 1960 vêm das séries nacionais que o site já recolhe (pt.populacao.*). Saída: data/temas/casamentos.json.
"""

from __future__ import annotations

from pathlib import Path

from .ine_dados import INE, guardar, quadro, recente
from .rede import Cliente
from .turismo import mes

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "casamentos.json"
IDADES = ["Menos de 17", "17 a 19", "20 a 24", "25 a 29", "30 a 34", "35 a 39", "40 a 44", "45 a 49", "50 a 54", "55 a 59", "60 a 64", "65 a 69", "70 a 74", "75 ou mais"]


def _i(v: float | None) -> int | None:
    return None if v is None else round(v)


def _concelhos(q: dict[tuple, float | None], *resto: str) -> dict[str, float | None]:
    return {k[0]: v for k, v in q.items() if len(k[0]) == 4 and k[0].isdigit() and k[1:] == resto}


def montar(ine: INE) -> dict:
    so_pt = {"Dim2": "PT"}
    meses: dict[str, list[int | None]] = {}
    for c in ("0004892", "0008137", "0012694"):  # a série mais nova escreve por cima
        for a, q in quadro(ine, c, so_pt).items():
            meses[a] = [_i(q.get(("PT", f"{n:02d}"))) for n in range(1, 13)]
    for p, q in quadro(ine, "0012095").items():  # o ano em curso
        a, n = mes(p).split("-")
        if a not in meses or None in meses[a]:
            meses.setdefault(a, [None] * 12)[int(n) - 1] = _i(q.get(("PT",)))
    modal = {**quadro(ine, "0008138", so_pt), **quadro(ine, "0012695")}
    div, taxa = quadro(ine, "0013271"), quadro(ine, "0013262")
    u = max(modal)
    ud = max(div)
    noivos = quadro(ine, "0012679", so_pt)
    idades = noivos[u]
    regime = quadro(ine, "0012681", so_pt)
    antes = quadro(ine, "0012683", so_pt)[u]
    dur = quadro(ine, "0013263", so_pt)[ud]
    fim = quadro(ine, "0013274", so_pt)
    prim, qualq = quadro(ine, "0001348"), quadro(ine, "0001347")
    dh, dm = quadro(ine, "0013478"), quadro(ine, "0013479")
    casar, catol, divor, tx = _concelhos(modal[u], "T"), {}, _concelhos(div[ud], "T"), _concelhos(taxa[max(taxa)])
    # Vem separado pelo tipo de área urbana: a percentagem de católicos do concelho calcula-se com a soma
    f = quadro(ine, "0013338", {"Dim1": f"S7A{u}"})[u]
    for c in casar:
        t, k = (sum(f.get((c, x, z)) or 0 for z in ("APU", "AMU", "APR")) for x in ("T", "3"))
        catol[c] = round(k / t * 100, 1) if t else None
    pt = {x: sum(f.get(("PT", x, z)) or 0 for z in ("APU", "AMU", "APR")) for x in ("T", "3")}
    return {
        "fonte": "INE, estatísticas de casamentos e de divórcios", "ano": int(u), "anoDivorcios": int(ud), "meses": dict(sorted(meses.items())),
        "idade": {"anos": sorted(map(int, prim)), "primeiro": {s: [prim[a].get(("PT", k)) for a in sorted(prim)] for s, k in (("h", "1"), ("m", "2"))}, "qualquer": {s: [qualq[a].get(("PT", k)) for a in sorted(prim)] for s, k in (("h", "1"), ("m", "2"))}, "divorcio": [dh[ud].get(("PT",)), dm[ud].get(("PT",))]},
        "idades": {"nomes": IDADES, **{s: [_i(idades.get(("PT", k, str(i), "T"))) for i in range(1, 15)] for s, k in (("h", "1"), ("m", "2"))}},
        "mesmoSexo": {"anos": sorted(map(int, modal)), "h": [_i(modal[a].get(("PT", "2"))) for a in sorted(modal)], "m": [_i(modal[a].get(("PT", "3"))) for a in sorted(modal)], "total": [_i(modal[a].get(("PT", "T"))) for a in sorted(modal)]},
        "forma": {"anos": sorted(map(int, noivos)), **{n: [_i(noivos[a].get(("PT", "1", "T", c))) for a in sorted(noivos)] for n, c in (("civil", "1"), ("catolica", "3"), ("outra", "5"))}},
        "catolicosResidentes": round(pt["3"] / pt["T"] * 100, 1),
        "regime": {k: _i(regime[u].get(("PT", "1", "T", c))) for k, c in (("adquiridos", "1"), ("geral", "2"), ("separacao", "3"), ("outra", "9"))},
        "antes": {s: {n: _i(antes.get(("PT", k, c, "T"))) for n, c in (("solteiro", "1"), ("viuvo", "2"), ("divorciado", "3"))} for s, k in (("h", "1"), ("m", "2"))},
        "duracao": [_i(dur.get(("PT", f"{i:02d}", "T"))) for i in range(1, 16)],
        "fim": {"anos": sorted(map(int, fim)), "morte": [_i(fim[a].get(("PT", "1", "T"))) for a in sorted(fim)], "divorcio": [_i(fim[a].get(("PT", "3", "T"))) for a in sorted(fim)]},
        "divorcios": {"anos": sorted(map(int, div)), "total": [_i(div[a].get(("PT", "T"))) for a in sorted(div)]},
        "concelhos": {c: [_i(casar[c]), catol.get(c), _i(divor.get(c)), tx.get(c)] for c in sorted(casar)},
    }


def conferir(d: dict) -> None:
    anual = {a: sum(v) for a, v in d["meses"].items() if None not in v}
    u = str(d["ano"])
    if len(d["concelhos"]) != 308 or not 15_000 < anual[u] < 90_000 or len(anual) < 30:
        raise ValueError(f"Casamentos: {len(d['concelhos'])} concelhos, {anual.get(u)} casamentos em {u}")
    # Os concelhos somam o país (há casamentos registados em consulados, que não têm concelho: até 5 %)
    s = sum(v[0] or 0 for v in d["concelhos"].values())
    if abs(s - anual[u]) > anual[u] * 0.05 or anual[u] != d["mesmoSexo"]["total"][-1]:
        raise ValueError(f"Casamentos: os concelhos somam {s}, os meses {anual[u]} e o total é {d['mesmoSexo']['total'][-1]}")
    if not 10_000 < d["divorcios"]["total"][-1] < 40_000 or not all(28 < d["idade"]["primeiro"][x][-1] < 45 for x in "hm"):
        raise ValueError("Casamentos: divórcios ou idades fora do normal")


def recolher(forcar: bool = False, http: Cliente | None = None, ine: INE | None = None) -> bool:
    if not forcar and recente(SAIDA, 25):
        return False
    return guardar(SAIDA, montar(ine or INE(http or Cliente(tempo_limite=180))), conferir)
