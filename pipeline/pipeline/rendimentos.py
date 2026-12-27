"""O rendimento declarado e o IRS em cada concelho e freguesia (página /rendimentos-e-irs).

INE, Estatísticas do Rendimento ao nível local, com os dados do IRS da Autoridade Tributária. Por sujeito passivo (cada pessoa que declara, sozinha ou em casal):
- valor mediano do rendimento bruto declarado (0012749) e do mesmo rendimento depois de tirado o IRS (0012757);
- IRS liquidado por sujeito passivo (0012750) e em percentagem do rendimento bruto (0012669);
- coeficiente de Gini (0012753) e relação entre os percentis 80 e 20 (0012754);
- número de pessoas em cada escalão de rendimento (0012751) e valores que separam cada quinto dos contribuintes (0012752).
De 2015 a 2017 usam-se as séries anteriores (0009934, 0009954, 0009935, 0009766, 0009950, 0009951), com a mesma definição. Os concelhos não mudaram com a nova divisão regional.
Os anos já guardados não se voltam a pedir, exceto o último. Saída: data/temas/rendimentos.json.
"""

from __future__ import annotations

from pathlib import Path

from .ine_dados import INE, guardar, quadro, recente
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "rendimentos.json"
MEDIDAS = {"med": ("0012749", "0009934"), "liq": ("0012757", "0009954"), "irs": ("0012750", "0009935"), "pct": ("0012669", "0009766"), "gini": ("0012753", "0009950"), "p8020": ("0012754", "0009951")}
ESCALOES, QUINTIS = "0012751", "0012752"
FREGUESIAS = ("med", "liq", "pct")


def _concelho(g: str) -> bool:
    return len(g) == 4 and g.isdigit()


def montar(ine: INE, antes: dict | None = None) -> dict:
    antes = antes or {}
    anos_ine = sorted(ine.periodos(MEDIDAS["med"][0]).values())
    anos = sorted({*antes.get("anos", []), *map(int, anos_ine), 2015, 2016, 2017})
    ultimo = anos[-1]
    pais: dict[str, list] = {}
    concelhos: dict[str, dict[str, list]] = {}
    freguesias: dict[str, dict[str, list]] = {}
    for m, (novo, velho) in MEDIDAS.items():
        por: dict[int, dict[tuple, float | None]] = {}
        guardados = {a: i for i, a in enumerate(antes.get("anos", []))}
        for a in anos:
            if a in guardados and a != ultimo:
                i = guardados[a]
                por[a] = {("PT",): antes["pais"][m][i], **{(c,): v[m][i] for c, v in antes["concelhos"].items()}}
            elif a >= 2018:
                por[a] = quadro(ine, novo, {"Dim1": f"S7A{a}"})[str(a)]
        if any(a not in por for a in anos):
            for p, q in quadro(ine, velho).items():
                if int(p) < 2018:
                    por.setdefault(int(p), q)
        pais[m] = [por[a].get(("PT",)) for a in anos]
        for a in anos:
            for (g,), v in por[a].items():
                if _concelho(g):
                    concelhos.setdefault(g, {k: [None] * len(anos) for k in MEDIDAS})[m][anos.index(a)] = v
        if m in FREGUESIAS:
            for r in ine.ler(novo, dims={"Dim1": f"S7A{ultimo}"})[str(ultimo)]:
                g = str(r["geocod"])
                if len(g) == 9 and r.get("valor") not in (None, ""):
                    freguesias.setdefault(g[-6:], {"nome": r["geodsg"]})[m] = float(r["valor"])
    esc = quadro(ine, ESCALOES, {"Dim1": f"S7A{ultimo}"})[str(ultimo)]
    qui = quadro(ine, QUINTIS, {"Dim1": f"S7A{ultimo}"})[str(ultimo)]
    onde = ["PT", *sorted(concelhos)]
    por_concelho: dict[str, list] = {}
    for f, v in sorted(freguesias.items()):
        if "med" in v:
            por_concelho.setdefault(f[:4], []).append([v["nome"], round(v["med"]), None if v.get("liq") is None else round(v["liq"]), v.get("pct")])
    return {
        "fonte": "INE, com dados da Autoridade Tributária", "anos": anos, "pais": pais, "concelhos": dict(sorted(concelhos.items())),
        "escaloes": {g: [None if (v := esc.get((g, f"T{i}"))) is None else round(v) for i in range(1, 7)] for g in onde}, "quintis": {g: [qui.get((g, str(i))) for i in range(1, 5)] for g in onde},
        "freguesias": {c: sorted(l, key=lambda x: -x[1]) for c, l in por_concelho.items()},
    }


def conferir(d: dict) -> None:
    u = len(d["anos"]) - 1
    com = [c for c, v in d["concelhos"].items() if v["med"][u]]
    if len(d["concelhos"]) != 308 or len(com) < 290 or not 9000 < d["pais"]["med"][u] < 40000 or not 3 < d["pais"]["pct"][u] < 30:
        raise ValueError(f"Rendimentos: {len(d['concelhos'])} concelhos, {len(com)} com valor, {d['pais']['med'][u]} €")
    for c, v in [("PT", d["pais"]), *d["concelhos"].items()]:
        if v["med"][u] and v["liq"][u] and v["liq"][u] > v["med"][u]:
            raise ValueError(f"Rendimentos: no território {c} o rendimento sem IRS é maior do que o bruto")
    if any(a and b and a > b for q in d["quintis"].values() for a, b in zip(q, q[1:], strict=False)):
        raise ValueError("Rendimentos: quintis fora de ordem")


def recolher(forcar: bool = False, http: Cliente | None = None, ine: INE | None = None) -> bool:
    if not forcar and recente(SAIDA, 30):
        return False
    return guardar(SAIDA, montar(ine or INE(http or Cliente(tempo_limite=180)), recente(SAIDA, 36500)), conferir)
