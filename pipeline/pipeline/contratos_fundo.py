"""A análise a fundo dos três últimos anos: o que só se sabe lendo cada contrato (quem concorreu, quem foi convidado, o preço-base, os
prazos), por entidade, os contratos que fazem cada sinal de contratos_sinais.py e, por empresa, com quem concorre.

Recebe as linhas de contratos_lupa.py e escreve:
- fundo.json: as contagens de cada entidade e com quem cada empresa concorre;
- provas.json: os contratos por trás dos sinais assinalados, no máximo PROVAS por sinal, sem o nome da empresa (está no contrato).

Regras:
- contam-se procedimentos, e não contratos: um concurso com vários lotes tem um contrato por lote e a mesma lista de concorrentes;
- só entram empresas com NIF português válido; as pessoas singulares contam para o número de concorrentes, mas nunca aparecem;
- o prazo de publicação é de 20 dias úteis depois da celebração (Portaria n.º 318-B/2023, artigo 8.º, n.º 1, alínea j)), com os
  feriados nacionais; «depois de terminar» compara a publicação com a celebração mais o prazo de execução, só nos ajustes diretos e nas
  consultas prévias, em que a lei não permite pagamentos antes da publicação (artigo 127.º do CCP);
- «as mesmas convidadas» são consultas prévias da mesma entidade, dirigidas exatamente às mesmas três ou mais empresas.
"""

from __future__ import annotations

import heapq
import json
from collections import Counter, defaultdict
from datetime import date
from itertools import combinations
from pathlib import Path

from .contratos_lupa import (BASE, CEL, CONC, CONCS, CONVS, DIA, EFE, EMP, ENT, GRU, ID, NCON, NCONV, OBJ, PROC, PRZ, PUB, PV, RAZ, VAL, VENCS, fim_do_prazo, limite)

IGUAL_A_BASE = 0.98
VEZES_CONVIDADAS = 3
VEZES_SEM_RESPOSTA = 5
CONCORRENTES_MAXIMO = 25  # num concurso com mais do que isto, os pares dizem pouco e são muitos
PARES = 10
PROVAS = 8
TEXTO = 110


def curto(t: str) -> str:
    return t if len(t) <= TEXTO else t[:TEXTO - 1].rstrip(" ,;.-") + "…"


def atrasado(r: tuple) -> int | None:
    """Os dias entre a celebração e a publicação quando passam do prazo; 0 quando não passam; None quando não se sabe."""
    if not r[CEL] or not r[PUB] or r[PUB] < r[CEL]:
        return None
    return (date.fromisoformat(r[PUB]) - date.fromisoformat(r[CEL])).days if r[PUB] > fim_do_prazo(r[CEL]) else 0


def depois_do_fim(r: tuple) -> int | None:
    """Os dias entre o fim do prazo de execução e a publicação (0 se foi publicado antes), nos ajustes diretos e consultas prévias."""
    if r[GRU] not in ("a", "c") or not r[PRZ] or not r[CEL] or not r[PUB] or r[PUB] < r[CEL]:
        return None
    return max((date.fromisoformat(r[PUB]) - date.fromisoformat(r[CEL])).days - r[PRZ], 0)


class Processos:
    """Os concursos públicos e as consultas prévias, um a um."""

    def __init__(self, linhas: list[tuple]):
        self.p: dict[tuple[str, str], dict] = {}
        for r in linhas:
            # Dos concursos, só os públicos com a lista de concorrentes registada (CONC é zero nos outros)
            g = "p" if r[GRU] == "p" and r[CONC] else "c" if r[GRU] == "c" else None
            if not g or not r[PROC]:
                continue
            x = self.p.setdefault((g, r[PROC]), {"ent": r[ENT], "n": 0, "conc": set(), "conv": set(), "nconv": 0, "venc": set(), "valor": 0.0, "base": r[BASE], "contratos": 0, "dia": "", "ids": [], "obj": r[OBJ]})
            x["n"] = max(x["n"], r[NCON])
            x["conc"].update(r[CONCS])
            x["conv"].update(r[CONVS])
            x["nconv"] = max(x["nconv"], r[NCONV])
            x["venc"].update(r[VENCS])
            x["valor"] += r[VAL]
            x["contratos"] += 1
            x["dia"] = max(x["dia"], r[DIA])
            x["ids"].append(r[ID])

    def __iter__(self):
        return iter(self.p.items())


def contagens(linhas: list[tuple]) -> tuple[dict, dict, Processos]:
    """O que cada entidade tem, com os casos já feitos (as mesmas convidadas, quem nunca respondeu), e com quem concorre cada empresa."""
    e: dict[str, dict] = defaultdict(lambda: {"ur": [0.0, 0.0], "cu": [0, 0], "pb": [0, 0], "pz": [0, 0], "dp": [0, 0], "mc": [], "nr": []})
    m: dict[str, dict] = defaultdict(lambda: {"par": []})
    for r in linhas:
        x = e[r[ENT]]
        x["ur"][1] += r[VAL]
        if r[RAZ] == "urgencia":
            x["ur"][0] += r[VAL]
        if (d := atrasado(r)) is not None:
            x["pz"][1] += 1
            x["pz"][0] += d > 0
        if (d := depois_do_fim(r)) is not None:
            x["dp"][1] += 1
            x["dp"][0] += d > 0

    processos = Processos(linhas)
    juntas: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0, 0, 0])
    grupos: dict[tuple[str, frozenset], list[dict]] = defaultdict(list)
    convites: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0, 0])
    for (g, _), p in processos:
        x = e[p["ent"]]
        todas = p["conc"] | p["venc"]
        if g == "p":
            if p["contratos"] == 1 and p["base"] > 0 and p["valor"] > 0:
                x["pb"][1] += 1
                x["pb"][0] += IGUAL_A_BASE <= p["valor"] / p["base"] <= 1.0005
        else:
            if p["n"]:
                x["cu"][1] += 1
                x["cu"][0] += p["n"] == 1
                # Só quando se conhecem todas as convidadas
                for k in p["conv"]:
                    c = convites[(p["ent"], k)]
                    c[0] += 1
                    c[1] += k in todas
            if len(p["conv"]) >= 3 and len(p["conv"]) == p["nconv"]:
                grupos[(p["ent"], frozenset(p["conv"]))].append(p)
        if 2 <= len(todas) <= CONCORRENTES_MAXIMO:
            for a, b in combinations(sorted(todas), 2):
                j = juntas[(a, b)]
                j[0] += 1
                j[1] += a in p["venc"]
                j[2] += b in p["venc"]
    for (ent, conv), ps in grupos.items():
        vencedoras = {k for p in ps for k in p["venc"]}
        if len(ps) >= VEZES_CONVIDADAS and len(vencedoras) == 1 and all(len(p["venc"]) == 1 for p in ps):
            ps.sort(key=lambda p: p["dia"])
            e[ent]["mc"].append({"conv": len(conv), "n": len(ps), "sozinha": sum(p["n"] == 1 for p in ps), "valor": round(sum(p["valor"] for p in ps)),
                                 "contratos": [[p["ids"][0], p["dia"], round(p["valor"]), curto(p["obj"])] for p in ps[-4:]]})
    for (ent, _), (vezes, respondeu) in convites.items():
        if vezes >= VEZES_SEM_RESPOSTA and not respondeu:
            e[ent]["nr"].append(vezes)
    vizinhos: dict[str, list] = defaultdict(list)
    for (a, b), (n, ga, gb) in juntas.items():
        if n >= 3:
            vizinhos[a].append([b, n, ga, gb])
            vizinhos[b].append([a, n, gb, ga])
    for k, v in vizinhos.items():
        v.sort(key=lambda x: (-x[1], x[0]))
        m[k]["par"] = v[:PARES]
    for x in e.values():
        x["mc"].sort(key=lambda c: (-c["n"], -c["valor"], c["contratos"][0][0]))
        x["nr"].sort(reverse=True)
    return e, m, processos


DOS_PROCEDIMENTOS = {"um", "cu", "pb"}


def provas(linhas: list[tuple], processos: Processos, marcados: dict[str, set[str]], maior: dict[str, str]) -> dict[str, dict[str, list]]:
    """Os contratos que mais pesam em cada sinal assinalado. `marcados`: {NIF: {sinais}}; `maior`: a empresa com mais valor em cada entidade.
    Cada um é [contrato, dia, valor, objeto, pormenor]. O nome da empresa não entra: está no contrato, a que a página liga."""
    montes: dict[tuple[str, str], list] = defaultdict(list)

    def por(k: str, sinal: str, peso: float, r: tuple, pormenor=None) -> None:
        item = (peso, r[ID], r[DIA], round(r[VAL]), curto(r[OBJ]), pormenor)
        monte = montes[(k, sinal)]
        if len(monte) < PROVAS:
            heapq.heappush(monte, item)
        elif item[:2] > monte[0][:2]:
            heapq.heapreplace(monte, item)

    dos = {chave: p for chave, p in processos}
    # Um procedimento com vários contratos (lotes) conta uma vez: mostra-se o de maior valor
    melhor: dict[tuple, tuple[float, str]] = {}
    for r in linhas:
        if r[GRU] in ("p", "c") and r[PROC] and not marcados.get(r[ENT], set()).isdisjoint(DOS_PROCEDIMENTOS):
            melhor[(r[GRU], r[PROC])] = max(melhor.get((r[GRU], r[PROC]), (-1.0, "")), (r[VAL], r[ID]))
    for r in linhas:
        k = r[ENT]
        s = marcados.get(k)
        if not s:
            continue
        if "sc" in s and r[GRU] in ("a", "c"):
            por(k, "sc", r[VAL], r)
        if "ur" in s and r[RAZ] == "urgencia":
            por(k, "ur", r[VAL], r)
        if "ma" in s and maior.get(k) == r[EMP]:
            por(k, "ma", r[VAL], r)
        if "pe" in s and r[PV] and r[PV][0] == "AD" and (lim := limite(r[PV], r[DIA])) and lim * 0.95 <= r[VAL] < lim:
            por(k, "pe", r[VAL] / lim, r, lim)
        if "cf" in s and r[EFE] > 0 and r[VAL] > 0 and 1.0005 < r[EFE] / r[VAL] <= 3:
            por(k, "cf", r[EFE] - r[VAL], r, round(r[EFE]))
        if "pz" in s and (d := atrasado(r)):
            por(k, "pz", d, r, d)
        if "dp" in s and (d := depois_do_fim(r)):
            por(k, "dp", d, r, d)
        p = dos.get((r[GRU], r[PROC])) if r[GRU] in ("p", "c") and r[PROC] else None
        if p and melhor.get((r[GRU], r[PROC])) == (r[VAL], r[ID]):
            if "um" in s and r[GRU] == "p" and p["n"] == 1:
                por(k, "um", r[VAL], r)
            if "cu" in s and r[GRU] == "c" and p["n"] == 1:
                por(k, "cu", r[VAL], r, p["nconv"] or None)
            if "pb" in s and r[GRU] == "p" and p["contratos"] == 1 and p["base"] > 0 and IGUAL_A_BASE <= p["valor"] / p["base"] <= 1.0005:
                por(k, "pb", r[VAL], r, round(p["base"]))
    res: dict[str, dict[str, list]] = defaultdict(dict)
    for (k, sinal), monte in montes.items():
        res[k][sinal] = [list(x[1:]) for x in sorted(monte, reverse=True)]
    return res


def gravar(pasta: Path, linhas: list[tuple], s: dict, nomes_conc: dict[str, str], base: dict) -> None:
    """Escreve fundo.json, sinais.json e provas.json."""
    from . import contratos_sinais
    from .parlamento import _gravar

    e, m, processos = contagens(linhas)
    nome = {**nomes_conc, **s["nomes"]}
    fundo = {"e": {k: e[k] for k in s["entidades"]}, "m": {k: m[k] for k in s["empresas"] if m[k]["par"]}}
    usados = {y[0] for x in fundo["m"].values() for y in x["par"]}
    _gravar(pasta / "fundo.json", {**base, **fundo, "nomes": {k: nome.get(k, k) for k in sorted(usados)}})
    sinais = contratos_sinais.gravar(pasta)
    marcados = {k: {x for x, v in f["s"].items() if v[4]} for k, f in sinais["e"].items()}
    valor: dict[str, Counter] = defaultdict(Counter)
    for r in linhas:
        if r[EMP]:
            valor[r[ENT]][r[EMP]] += r[VAL]
    pv = provas(linhas, processos, marcados, {k: min(c.items(), key=lambda x: (-x[1], x[0]))[0] for k, c in valor.items()})
    for r, acumulado, lim in s["repetidos"]:
        if "rp" in marcados.get(r[ENT], ()):
            pv[r[ENT]].setdefault("rp", []).append([r[ID], r[DIA], round(r[VAL]), curto(r[OBJ]), [round(acumulado), lim]])
    for c in s["seguidos"]:
        k = c["entidade"]["nif"] or ""
        if "sg" in marcados.get(k, ()):
            pv[k].setdefault("sg", []).append([c["valor"], c["limite"], [x[:3] + [curto(x[3])] for x in c["contratos"][:5]], len(c["contratos"])])
    for x in pv.values():
        if "rp" in x:
            x["rp"] = sorted(x["rp"], key=lambda y: (-y[2], y[0]))[:PROVAS]
        if "sg" in x:
            x["sg"] = sorted(x["sg"], key=lambda y: (-y[0], y[2][0][2]))[:PROVAS]
    _gravar(pasta / "provas.json", {**base, "e": dict(pv)})


def ler(pasta: Path) -> dict | None:
    f = pasta / "fundo.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None
