"""Os hábitos de saúde (página /habitos-de-saude). INE, Inquérito Nacional de Saúde: 2014, 2019 e 2025 (de seis em seis anos).

De cada hábito guarda-se a percentagem da população em cada resposta, por sexo e por escolaridade. O INE publica o número de pessoas; a percentagem calcula-se sobre o
total desse grupo, e o que falta para 100 são as pessoas que não responderam. As respostas com poucas pessoas na amostra não são publicadas pelo INE e ficam sem valor.
- tabaco (0008915), álcool (0008917), peso (0008906), fruta (0010142), legumes (0010155), sopa (0014945), refrigerantes (0010144), carne vermelha (0014947), aves (0014949), carne
  processada (0014951), peixe (0014953), ovos (0010147), leite e derivados (0010148), exercício físico (0008992), andar a pé (0008988), bicicleta (0008990) e tempo sentado (0010141);
- por idade: pessoas que fumam (0009681); por região: pessoas que fumam (0014943) e consumo diário de refrigerantes (0014936).
Saída: data/temas/habitos-saude.json.
"""

from __future__ import annotations

from pathlib import Path

from .ine_dados import INE, guardar, quadro, recente
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "habitos-saude.json"
VEZES = ("1", "2", "3", "4", "5")
HABITOS: dict[str, tuple[str, tuple[str, ...]]] = {
    "tabaco": ("0008915", ("22", "21", "12", "11")), "alcool": ("0008917", ("11", "12", "13", "14", "2", "3")), "peso": ("0008906", ("1", "2", "3", "4", "5")),
    "fruta": ("0010142", VEZES), "legumes": ("0010155", VEZES), "sopa": ("0014945", VEZES), "refrigerantes": ("0010144", VEZES), "carne": ("0014947", VEZES), "aves": ("0014949", VEZES), "processada": ("0014951", VEZES),
    "peixe": ("0014953", VEZES), "ovos": ("0010147", VEZES), "leite": ("0010148", VEZES), "exercicio": ("0008992", VEZES), "pe": ("0008988", VEZES), "bicicleta": ("0008990", VEZES), "sentado": ("0010141", ("1", "2", "3", "4", "5", "6")),
}
REGIOES = ("11", "19", "1D", "1A", "1B", "1C", "15", "2", "3")


def montar(ine: INE) -> dict:
    habitos = []
    for id, (codigo, respostas) in HABITOS.items():
        q = quadro(ine, codigo)
        anos = sorted(q)
        v: dict[str, dict[str, list]] = {}
        for s in ("T", "1", "2"):
            for e in ("T", "2", "3", "4"):
                linhas = []
                for a in anos:
                    total = q[a].get(("PT", s, e, "T"))
                    linhas.append([None if not total or (x := q[a].get(("PT", s, e, r))) is None else round(x / total * 100, 1) for r in respostas])
                v.setdefault(s, {})[e] = linhas
        habitos.append({"id": id, "anos": [int(a) for a in anos], "pessoas": [q[a].get(("PT", "T", "T", "T")) for a in anos], "v": v})
    q = quadro(ine, "0009681")
    idade = {"anos": [int(a) for a in sorted(q)], "v": {s: [[q[a].get(("PT", s, str(i))) for i in range(1, 7)] for a in sorted(q)] for s in ("T", "1", "2")}}
    fuma = quadro(ine, "0014943")
    refri = quadro(ine, "0014936")
    u, r = max(fuma), max(refri)
    regioes = {"fuma": {g: fuma[u].get((g, "T")) for g in REGIOES}, "refrigerantes": {g: round(x / t * 100, 1) if (x := refri[r].get((g, "T", "T", "1"))) and (t := refri[r].get((g, "T", "T", "T"))) else None for g in REGIOES}}
    return {"fonte": "INE, Inquérito Nacional de Saúde", "ano": int(u), "habitos": habitos, "idade": idade, "regioes": regioes}


def conferir(d: dict) -> None:
    if len(d["habitos"]) != len(HABITOS):
        raise ValueError("Hábitos de saúde: faltam hábitos")
    for h in d["habitos"]:
        for x in h["v"]["T"]["T"]:
            if None in x or not 93 < sum(x) < 100.6:
                raise ValueError(f"Hábitos de saúde: as respostas de «{h['id']}» somam {sum(y or 0 for y in x):.1f} %")
    # A percentagem que o INE publica para as pessoas que fumam tem de ser igual à que se calcula
    t = next(h for h in d["habitos"] if h["id"] == "tabaco")["v"]["T"]["T"][-1]
    if not 5 < t[0] + t[1] < 40 or None in d["regioes"]["fuma"].values():
        raise ValueError("Hábitos de saúde: percentagem de fumadores fora do normal")


def recolher(forcar: bool = False, http: Cliente | None = None, ine: INE | None = None) -> bool:
    if not forcar and recente(SAIDA, 90):
        return False
    return guardar(SAIDA, montar(ine or INE(http or Cliente(tempo_limite=180))), conferir)
