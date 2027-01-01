"""As alterações aos contratos públicos depois de assinados: trabalhos a mais, prorrogações, revisões de preços e outras, como as
entidades as registam no Portal BASE.

Cada registo do ficheiro do IMPIC traz o fundamento, o tipo de ato, a data e o preço e o prazo com que o contrato fica (o preço é o
novo total do contrato, e não a diferença). Não traz quem contratou nem o objeto: isso vem do ficheiro dos contratos, pelo número.
Os contratos dos três últimos anos leem-se na mesma passagem de contratos_lupa.py; os mais antigos, só quando aparece uma alteração
nova a um contrato que ainda não esteja nos ficheiros do site.

As pessoas singulares nunca aparecem pelo nome (ver contratos_recentes.py).

Saída: data/contratos/alteracoes.json (resumo) e data/contratos/alteracoes-AAAA-tN.json, um por trimestre de publicação desde 2024.
Cada linha é [contrato, publicação, data do ato, entidade, empresa, objeto, preço inicial, preço antes, preço novo, prazo inicial,
prazo novo, n.º de ordem da alteração, fundamento, tipo de ato, locais, CPV, tipo de contrato, 1 se o preço está por confirmar].
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

from .contratos import _lista, _num, conjunto, nome_certo

API = "https://dados.gov.pt/api/1/datasets/contratos-publicos-portal-base-impic-modificacoes-contratuais-de-2012-a-2026/"
PAGINA = "https://dados.gov.pt/pt/datasets/contratos-publicos-portal-base-impic-modificacoes-contratuais-de-2012-a-2026/"
DESDE = 2024
# Um preço novo dez vezes acima (ou abaixo) do que o contrato tinha é, quase sempre, um engano de registo (vírgulas trocadas): fica
# na lista, assinalado, e não entra nas somas nem nas ordenações por aumento.
VEZES = 10

GRUPOS = (
    ("complementares", re.compile(r"complementares|a mais\b", re.I)),
    ("menos", re.compile(r"a menos|redu[çc][ãa]o do pre[çc]o", re.I)),
    ("prazo", re.compile(r"prorroga[çc][ãa]o", re.I)),
    ("precos", re.compile(r"revis[ãa]o (?:ordin[áa]ria |de pre|extraordin)|atualiza[çc][ãa]o extraordin[áa]ria|revis[ãa]o de pre[çc]os", re.I)),
    ("cessao", re.compile(r"cess[ãa]o da posi", re.I)),
    ("previsto", re.compile(r"cl[áa]usulas contratuais", re.I)),
    ("imprevisto", re.compile(r"imprevis[íi]vel|n[ãa]o poderia ter previsto", re.I)),
    ("interesse", re.compile(r"interesse p[úu]blico", re.I)),
    ("equilibrio", re.compile(r"equil[íi]brio financeiro", re.I)),
    ("pequena", re.compile(r"n[ãa]o substancial|inferior aos limiares", re.I)),
    ("objetiva", re.compile(r"modifica[çc][õo]es objetivas", re.I)),
)


def grupo(fundamento: str) -> str:
    for chave, regra in GRUPOS:
        if regra.search(fundamento):
            return chave
    return "outros"


def _dia(v: str | None) -> str:
    m = re.match(r"(\d{2})/(\d{2})/(\d{4})", v or "")
    return f"{m[3]}-{m[2]}-{m[1]}" if m else ""


def _preco(v) -> float:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return 0.0
    return round(x, 2) if x == x else 0.0


def trimestre(dia: str) -> str:
    return f"{dia[:4]}-t{(int(dia[5:7]) + 2) // 3}"


def tipo(c: dict) -> str:
    """O tipo do contrato: obras, serviços, bens, concessão ou outro."""
    t = " ".join(str(x) for x in _lista(c.get("tipoContrato"))).lower()
    return "o" if "empreitada" in t else "c" if "concess" in t else "s" if "serviços" in t else "b" if "bens" in t else "x"


def quem_e_o_que(c: dict) -> tuple[tuple[str, str], object, str, str] | None:
    """Quem contratou, a quem, o quê e o código CPV, com a regra das pessoas singulares (sem nome, com a descrição do CPV)."""
    from .contratos_lupa import _coletiva, _nome, chave, nif_valido

    adj, venc = _lista(c.get("adjudicante")), _lista(c.get("adjudicatarios"))
    if not adj:
        return None
    cpv = (_lista(c.get("CPV")) or [{}])[0]
    semnome = [x for x in venc if not _coletiva(x.get("nifEntContrato") if nif_valido(x.get("nifEntContrato")) else "", x.get("descEntContrato") or "")]
    empresa = (-1 if any((x.get("codPaisEntContrato") or "PRT") == "PRT" for x in semnome) else -3) if semnome else -2 if len(venc) != 1 else (chave(venc[0]), _nome(venc[0].get("descEntContrato")))
    objeto = _nome(cpv.get("cpvdescricao")) if semnome else _nome(c.get("objectoContrato")) or _nome(cpv.get("cpvdescricao"))
    return (chave(adj[0]), _nome(adj[0].get("descEntContrato"))), empresa, objeto if len(objeto) <= 140 else objeto[:139].rstrip() + "…", (cpv.get("cpvID") or "")[:2]


def ficha(c: dict) -> dict | None:
    from .contratos_recentes import MAX_LOCAIS, locais

    q = quem_e_o_que(c)
    if not q:
        return None
    onde = locais(c)
    prazo = c.get("prazoExecucao")
    return {"ent": q[0], "emp": q[1], "obj": q[2], "cpv": q[3], "v": round(_num(c.get("precoContratual")), 2), "cel": (c.get("dataCelebracaoContrato") or "")[:10],
            "pz": int(prazo) if str(prazo or "").isdigit() else None, "onde": onde if len(onde) <= MAX_LOCAIS else [], "t": tipo(c)}


def recursos(cliente) -> dict[int, str]:
    d = conjunto(cliente, API)
    res = {}
    for r in d.get("resources") or []:
        m = re.fullmatch(r"modcontrats?a?(\d{4})\.json", (r.get("title") or "").strip().lower())
        if m and (r.get("url") or "").startswith("https://dados.gov.pt/"):
            res[int(m.group(1))] = r["url"]
    return res


class Alteracoes:
    """Lê os registos, guarda os contratos à medida que passam e, no fim, escreve o resumo e os trimestres."""

    def __init__(self, registos: list[dict]) -> None:
        self.por_contrato: dict[str, list[dict]] = defaultdict(list)
        self.ano: dict[str, int] = {}
        vistos = set()
        for r in registos:
            i, pub = str(r.get("idcontrato") or ""), _dia(r.get("modifDataPublicacao"))
            m = {"f": re.sub(r"\s+", " ", r.get("modifContratoFundamento") or "").strip(), "a": (r.get("modifContratoTipoAto") or "").strip(),
                 "d": _dia(r.get("modifContratoData")), "p": pub, "v": _preco(r.get("modifContratoPrecoAlterado")),
                 "z": int(r["modifPrazoExecucao"]) if str(r.get("modifPrazoExecucao") or "").isdigit() else None}
            # O mesmo registo, repetido no ficheiro, conta uma vez
            marca = (i, *m.values())
            if not i or not pub or marca in vistos:
                continue
            vistos.add(marca)
            self.por_contrato[i].append(m)
            self.ano[i] = int(r.get("Ano") or 0)
        for v in self.por_contrato.values():
            v.sort(key=lambda m: (m["d"] or m["p"], m["p"]))
        self.precisos = {i for i, v in self.por_contrato.items() if any(m["p"] >= f"{DESDE}-01-01" for m in v)}
        self.fichas: dict[str, dict] = {}

    def juntar(self, c: dict) -> None:
        i = str(c.get("idcontrato") or "")
        if i in self.precisos and (f := ficha(c)):
            self.fichas[i] = f

    def conhecidos(self, pasta: Path) -> None:
        """Os contratos que já estão nos trimestres do site, para não voltar a ler os ficheiros dos anos antigos."""
        for f in sorted(pasta.glob("alteracoes-*-t*.json")):
            d = json.loads(f.read_text(encoding="utf-8"))
            quem = lambda k: (d["nomes"][k][0] or "", nome_certo(*d["nomes"][k]) or "") if k >= 0 else k  # noqa: E731
            for r in d["linhas"]:
                self.fichas.setdefault(r[0], {"ent": quem(r[3]), "emp": quem(r[4]), "obj": r[5], "cpv": r[15], "v": r[6], "cel": d["celebrados"].get(r[0], ""),
                                              "pz": r[9], "onde": [d["locais"][x] for x in r[14]], "t": r[16]})

    def em_falta(self) -> dict[int, int]:
        return dict(Counter(self.ano[i] for i in self.precisos if i not in self.fichas))

    def linhas(self) -> list[dict]:
        """Uma linha por alteração, com o preço que o contrato tinha antes dela."""
        fora = []
        for i, ms in self.por_contrato.items():
            f = self.fichas.get(i)
            if not f:
                continue
            antes = f["v"]
            for k, m in enumerate(ms, 1):
                duvida = m["v"] <= 0 or antes <= 0 or not 1 / VEZES < m["v"] / antes < VEZES
                fora.append({"i": i, "k": k, "de": len(ms), "antes": antes, "duvida": duvida, "ficha": f, **m, "g": grupo(m["f"])})
                if not duvida:
                    antes = m["v"]
        return sorted(fora, key=lambda x: (x["p"], int(x["i"])), reverse=True)

    def anos(self, ate: str = "9999") -> list[dict]:
        """Quantas alterações se publicaram em cada ano, desde 2012 (contagem direta dos registos)."""
        n, contratos = Counter(), defaultdict(set)
        for i, ms in self.por_contrato.items():
            for m in ms:
                if m["p"] > ate:
                    continue
                n[int(m["p"][:4])] += 1
                contratos[int(m["p"][:4])].add(i)
        return [{"ano": a, "n": n[a], "contratos": len(contratos[a])} for a in sorted(n)]


def _nomes() -> tuple[list, object]:
    indice: dict[str, int] = {}
    lista: list[list] = []

    def quem(x) -> int:
        if isinstance(x, int):
            return x
        k, nome = x
        chave = k or nome
        if chave not in indice:
            indice[chave] = len(lista)
            lista.append([k if k.isdigit() else None, nome])
        return indice[chave]

    return lista, quem


def trimestres(linhas: list[dict]) -> dict[str, dict]:
    fora: dict[str, dict] = {}
    por: dict[str, list] = defaultdict(list)
    for x in linhas:
        if x["p"] >= f"{DESDE}-01-01":
            por[trimestre(x["p"])].append(x)
    for t, ls in por.items():
        nomes, quem = _nomes()
        sitios: dict[str, int] = {}
        fund: dict[str, int] = {}
        atos: dict[str, int] = {}
        fora[t] = {
            "nomes": nomes, "linhas": [[x["i"], x["p"], x["d"], quem(x["ficha"]["ent"]), quem(x["ficha"]["emp"]), x["ficha"]["obj"], x["ficha"]["v"], x["antes"], x["v"],
                                        x["ficha"]["pz"], x["z"], x["k"], fund.setdefault(x["f"], len(fund)), atos.setdefault(x["a"], len(atos)),
                                        [sitios.setdefault(s, len(sitios)) for s in x["ficha"]["onde"]], x["ficha"]["cpv"], x["ficha"]["t"], int(x["duvida"])] for x in ls],
            "celebrados": {x["i"]: x["ficha"]["cel"] for x in ls if x["ficha"]["cel"]},
        }
        fora[t].update(locais=list(sitios), fundamentos=[[f, grupo(f)] for f in fund], atos=list(atos))
    return fora


def _curta(x: dict, quem) -> list:
    f = x["ficha"]
    return [x["i"], quem(f["ent"]), quem(f["emp"]), f["obj"], f["t"], f["cel"], f["v"], f["pz"]]


def resumo(alt: Alteracoes, linhas: list[dict]) -> dict:
    """Os números da página: doze meses até ao último registo, e os contratos que mais mudaram."""
    ate = linhas[0]["p"]
    d = date.fromisoformat(ate)
    desde = (date(d.year - 1, d.month, min(d.day, 28)) + timedelta(days=1)).isoformat()
    doze = [x for x in linhas if desde <= x["p"]]
    certas = [x for x in doze if not x["duvida"]]
    nomes, quem = _nomes()
    meses: dict[str, list] = defaultdict(lambda: [0, 0.0, 0.0])
    for x in linhas:
        if x["p"] >= f"{DESDE}-01-01":
            m = meses[x["p"][:7]]
            m[0] += 1
            if not x["duvida"]:
                m[1 if x["v"] > x["antes"] else 2] += x["v"] - x["antes"]
    grupos: dict[str, list] = defaultdict(lambda: [0, 0, 0.0, 0.0, 0])
    for x in doze:
        g = grupos[x["g"]]
        g[0] += 1
        if x["duvida"]:
            continue
        dif = x["v"] - x["antes"]
        g[1] += dif > 0
        g[2 if dif > 0 else 3] += dif
        g[4] += dif == 0 and x["z"] is not None and x["ficha"]["pz"] is not None and x["z"] != x["ficha"]["pz"]
    # Cada contrato alterado nos doze meses, do preço com que foi assinado ao último
    por: dict[str, list[dict]] = defaultdict(list)
    for x in linhas:
        por[x["i"]].append(x)
    finais = []
    for i in {x["i"] for x in certas}:
        v = sorted((x for x in por[i] if not x["duvida"]), key=lambda x: x["k"])
        f = v[-1]["ficha"]
        finais.append({"x": v[-1], "ini": f["v"], "fim": v[-1]["v"], "n": len(por[i]), "passos": [[f["cel"] or v[0]["d"], f["v"], f["pz"]]] + [[x["d"] or x["p"], x["v"], x["z"]] for x in v]})
    com = [c for c in finais if c["ini"] > 0]
    # Quantos contratos há em cada quadrado de preço inicial (décimas de potência de dez) e variação (de 5 em 5 %)
    from math import floor, log10
    grelha: Counter = Counter()
    for c in com:
        if c["ini"] >= 100 and c["fim"] != c["ini"]:
            grelha[(floor(log10(c["ini"]) * 5), max(-12, min(24, floor((c["fim"] / c["ini"] - 1) * 20))))] += 1
    # Pelo NIF: a mesma entidade pode ter dois nomes («E.P.E.» e «EPE»)
    por_ent: dict[str, list] = defaultdict(lambda: [0, 0, 0.0])
    chamadas = {x["ficha"]["ent"][0] or x["ficha"]["ent"][1]: x["ficha"]["ent"] for x in reversed(doze)}
    for c in sorted(finais, key=lambda c: c["x"]["i"]):
        e = por_ent[c["x"]["ficha"]["ent"][0] or c["x"]["ficha"]["ent"][1]]
        e[0] += 1
    for x in certas:
        e = por_ent[x["ficha"]["ent"][0] or x["ficha"]["ent"][1]]
        e[1] += 1
        e[2] += max(x["v"] - x["antes"], 0)
    linha_c = lambda c: [*_curta(c["x"], quem), c["fim"], c["n"], c["passos"]]  # noqa: E731
    aumentos = sorted((c for c in com if c["fim"] > c["ini"]), key=lambda c: (c["ini"] - c["fim"], c["x"]["i"]))
    vezes = sorted((c for c in com if c["ini"] >= 20000 and c["fim"] / c["ini"] > 1.5), key=lambda c: (-c["fim"] / c["ini"], c["x"]["i"]))
    return {
        "ate": ate, "desde": desde, "anos": alt.anos(ate), "meses": [[m, v[0], round(v[1]), round(v[2])] for m, v in sorted(meses.items())],
        "doze": {
            "n": len(doze), "contratos": len({x["i"] for x in doze}), "duvida": len(doze) - len(certas),
            "sobe": sum(x["v"] > x["antes"] for x in certas), "desce": sum(x["v"] < x["antes"] for x in certas), "igual": sum(x["v"] == x["antes"] for x in certas),
            "mais": round(sum(max(x["v"] - x["antes"], 0) for x in certas)), "menos": round(sum(min(x["v"] - x["antes"], 0) for x in certas)),
            "acima50": sum(c["fim"] / c["ini"] > 1.5 for c in com), "comprecos": len(com),
        },
        "grupos": {k: [v[0], v[1], round(v[2]), round(v[3]), v[4]] for k, v in sorted(grupos.items())},
        "grelha": [[a, b, q] for (a, b), q in sorted(grelha.items())],
        "maiores": [linha_c(c) for c in aumentos[:40]],
        "vezes": [linha_c(c) for c in vezes[:40]],
        "seguidas": [linha_c(c) for c in sorted(finais, key=lambda c: (-c["n"], -c["fim"], c["x"]["i"]))[:30]],
        "entidades": [[quem(chamadas[k]), v[0], v[1], round(v[2])] for k, v in sorted(por_ent.items(), key=lambda kv: (-kv[1][2], -kv[1][0], kv[0]))[:60]],
        "nomes": nomes,
    }


def ler(cliente, pasta: Path | None = None) -> list[dict]:
    if pasta:
        return [r for f in sorted(pasta.glob("modcontrats*.json")) for r in json.loads(f.read_text(encoding="utf-8"))]
    todos = []
    for _ano, url in sorted(recursos(cliente).items()):
        todos += json.loads(cliente.obter(url, tamanho_maximo=64 * 1024 * 1024).texto)
    if len(todos) < 50000:
        raise ValueError(f"alterações a contratos: só {len(todos)} registos")
    return todos


def gravar(alt: Alteracoes, pasta: Path, base: dict, ate: str = "9999") -> None:
    """`ate`: o último dia do ficheiro do IMPIC. A lista tem também as que se leram depois no portal, mas as contas não: o portal só mostra as
    que mudaram o preço (contratos_alteracoes_base.py)."""
    from .parlamento import _gravar

    linhas = alt.linhas()
    por = trimestres(linhas)
    for t, d in por.items():
        f = pasta / f"alteracoes-{t}.json"
        # Um trimestre sem registos novos fica como estava
        if not f.exists() or json.loads(f.read_text(encoding="utf-8")) != d:
            _gravar(f, d)
    faltam = sum(alt.em_falta().values())
    _gravar(pasta / "alteracoes.json", {**base, "url": PAGINA, "trimestres": [[t, len(por[t]["linhas"])] for t in sorted(por)], "sem_contrato": faltam, **resumo(alt, [x for x in linhas if x["p"] <= ate])})
    print(f"Alterações a contratos: {len(linhas)} em {len(por)} trimestres{f', {faltam} contratos por encontrar' if faltam else ''}.")
