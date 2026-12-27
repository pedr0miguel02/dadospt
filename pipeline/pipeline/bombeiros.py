"""Os bombeiros (página /bombeiros). INE, Inquérito às entidades detentoras de corpos de bombeiros:

- bombeiros (0013371) e corpos de bombeiros (0013372) em cada concelho, desde 1998;
- bombeiros por sexo, idade e vínculo (0013367) e por escolaridade (0013368), desde 2011;
- serviços prestados por tipo, desde 1998 (0013370);
- investimentos, gastos e rendimentos das entidades que têm corpos de bombeiros, desde 1998 (0013369).
Saída: data/temas/bombeiros.json.
"""

from __future__ import annotations

from pathlib import Path

from .ine_dados import INE, guardar, quadro, recente
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "bombeiros.json"
SERVICOS = {"T": "total", "1": "florestais", "2": "incendios", "31": "prehospitalar", "32": "saude", "33": "naufragos", "41": "acidentes", "42": "infraestruturas", "43": "conflitos", "44": "industriais", "45": "outros", "46": "outros2", "3": "cuidados", "4": "outrosServicos"}
CONTAS = {"1": "investimentos", "2": "gastos", "21": "mercadorias", "22": "fornecimentos", "23": "pessoal", "24": "outrosGastos", "25": "financiamento", "3": "rendimentos", "31": "vendas", "32": "servicos", "33": "propria", "34": "subsidios", "35": "outrosRendimentos", "36": "naoEspecificados"}


def _sub_regiao(g: str) -> bool:
    return len(g) == 3


def montar(ine: INE) -> dict:
    b, c = quadro(ine, "0013371"), quadro(ine, "0013372")
    p, e = quadro(ine, "0013367"), quadro(ine, "0013368")
    s, r = quadro(ine, "0013370"), quadro(ine, "0013369")
    anos = sorted(b)
    u = anos[-1]
    ap = sorted(p)
    terras = sorted(k[0] for k in b[u] if len(k[0]) == 4 and k[0].isdigit())
    regioes = sorted(k[0] for k in b[u] if _sub_regiao(k[0]))
    x = lambda q, *k: q.get(("PT", *k))  # noqa: E731
    return {
        "fonte": "INE, inquérito às entidades detentoras de corpos de bombeiros", "anos": [int(a) for a in anos], "bombeiros": [x(b[a]) for a in anos], "corpos": [x(c[a]) for a in anos],
        "perfil": {"anos": [int(a) for a in ap], "homens": [x(p[a], "1", "T", "T") for a in ap], "mulheres": [x(p[a], "2", "T", "T") for a in ap], "profissionais": [x(p[a], "T", "T", "1") for a in ap], "voluntarios": [x(p[a], "T", "T", "2") for a in ap],
                   "idades": {n: [x(p[a], "T", k, "T") for a in ap] for n, k in (("ate25", "1"), ("26a50", "2"), ("51mais", "3"))}, "escola": {n: [x(e[a], "T", k) for a in ap] for n, k in (("nenhum", "1"), ("basico", "2"), ("secundario", "3"), ("superior", "4"))}},
        "servicos": {n: [x(s[a], k) for a in anos] for k, n in SERVICOS.items()},
        "contas": {n: [x(r[a], k) for a in anos] for k, n in CONTAS.items()},
        "regioes": {g: {"n": b[u][(g,)], "corpos": c[u].get((g,)), "prof": p[u].get((g, "T", "T", "1")), "servicos": s[u].get((g, "T")), "florestais": s[u].get((g, "1"))} for g in regioes},
        "concelhos": {g: [b[u].get((g,)), c[u].get((g,)), b[anos[-11]].get((g,)), b[anos[0]].get((g,))] for g in terras},
    }


def conferir(d: dict) -> None:
    n = d["bombeiros"][-1]
    if not 15_000 < n < 60_000 or len(d["concelhos"]) != 308 or len(d["anos"]) < 28:
        raise ValueError(f"Bombeiros: {n} bombeiros, {len(d['concelhos'])} concelhos")
    if sum(v[0] or 0 for v in d["concelhos"].values()) != n or sum(v["n"] or 0 for v in d["regioes"].values()) != n:
        raise ValueError("Bombeiros: os concelhos não somam o país")
    p = d["perfil"]
    if p["homens"][-1] + p["mulheres"][-1] != n or p["profissionais"][-1] + p["voluntarios"][-1] != n:
        raise ValueError("Bombeiros: o perfil não soma o total")


def recolher(forcar: bool = False, http: Cliente | None = None, ine: INE | None = None) -> bool:
    if not forcar and recente(SAIDA, 30):
        return False
    return guardar(SAIDA, montar(ine or INE(http or Cliente(tempo_limite=180))), conferir)
