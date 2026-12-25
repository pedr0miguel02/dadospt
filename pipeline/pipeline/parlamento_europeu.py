"""Os eurodeputados portugueses e as votações nominais do Parlamento Europeu (dados abertos do PE).

O que se lê, da legislatura que começou em julho de 2024:

- os eurodeputados eleitos em Portugal, o partido e o grupo político de cada um, as comissões, as
  delegações e os cargos (`meps`, `corporate-bodies`);
- as sessões plenárias, com quem esteve presente e onde se realizaram (`meetings`);
- todas as votações nominais, com o voto de cada um dos portugueses, o do seu grupo e o resultado
  (`meetings/…/decisions` e `…/vote-results`);
- as intervenções em plenário, as perguntas escritas e os relatórios (`speeches`,
  `parliamentary-questions`, `plenary-documents`).

Saem dois ficheiros: data/parlamento/europeu-votos.json, com uma linha por votação (serve também de
memória: só se lêem as sessões novas), e data/parlamento/europeu.json, com as contas feitas.

Uma votação só conta para um eurodeputado quando ele votou (a favor, contra ou abstenção). A posição
de um partido, ou de um grupo, é a da maioria dos seus eurodeputados que votaram; em caso de empate
não tem posição e a votação não entra na conta. As correções de voto que o Parlamento regista à
parte não mudam o resultado e não se contam.

Fonte: Parlamento Europeu, portal de dados abertos (data.europarl.europa.eu), licença CC BY 4.0.
"""

from __future__ import annotations

import html
import json
import re
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from . import propostas_europeias
from .rede import Cliente, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "parlamento" / "europeu.json"
SAIDA_VOTOS = RAIZ / "data" / "parlamento" / "europeu-votos.json"
BASE = "https://data.europarl.europa.eu/api/v2/"
LEGISLATURA, INICIO = 10, "2024-07-16"
INTERVALO = timedelta(hours=20)
RELER = timedelta(days=30)          # as sessões destes dias voltam a ler-se: a ata ainda pode ser corrigida e a tradução ainda pode chegar
LOTE_PESSOAS, LOTE_DOCUMENTOS = 80, 50

GRUPOS = ["PPE", "S&D", "PfE", "ECR", "Renew", "Verts/ALE", "The Left", "ESN", "NI"]
# Os partidos, como o Parlamento Europeu os regista. Os eleitos registados como «Aliança Democrática»
# contam com o PSD: na lista da coligação, os do CDS estão registados com o nome do partido.
PARTIDOS = {
    "Partido Social Democrata": "PSD", "Aliança Democrática": "PSD", "Partido Socialista": "PS", "Chega": "CH",
    "Iniciativa Liberal": "IL", "Bloco de Esquerda": "BE", "Partido Comunista Português": "PCP", "LIVRE": "L", "Livre": "L",
    "Partido do Centro Democrático Social-Partido Popular": "CDS",
}
ORGAOS = {
    "COMMITTEE_PARLIAMENTARY_STANDING": "comissao", "COMMITTEE_PARLIAMENTARY_SUB": "subcomissao", "COMMITTEE_PARLIAMENTARY_TEMPORARY": "especial",
    "COMMITTEE_PARLIAMENTARY_SPECIAL": "especial", "COMMITTEE_PARLIAMENTARY_JOINT": "comissao", "DELEGATION_PARLIAMENTARY": "delegacao",
    "DELEGATION_JOINT_COMMITTEE": "delegacao", "DELEGATION_PARLIAMENTARY_ASSEMBLY": "delegacao", "EU_POLITICAL_GROUP": "grupo",
    "EU_INSTITUTION": "parlamento", "PRESIDENTS_CONFERENCE": "parlamento", "BUREAU": "parlamento", "QUAESTORS": "parlamento",
}
CARGOS = {
    "MEMBER": "membro", "MEMBER_SUBSTITUTE": "suplente", "CHAIR": "presidente", "CHAIR_VICE": "vice-presidente", "CHAIR_CO": "copresidente",
    "PRESIDENT": "presidente", "PRESIDENT_PARLIAMENT": "presidente", "PRESIDENT_VICE": "vice-presidente", "PRESIDENT_PARLIAMENT_VICE": "vice-presidente",
    "TREASURER": "tesoureiro", "MEMBER_BUREAU": "membro da mesa", "QUAESTOR": "questor", "TREASURER_CO": "cotesoureiro",
}
# Que espécie de texto se votou, pelo tipo de processo
TIPOS = {
    "COD": "lei", "CNS": "lei", "APP": "lei", "SYN": "lei", "NLE": "conselho", "BUD": "orcamento", "BUI": "orcamento", "DEC": "contas",
    "INI": "resolucao", "INL": "resolucao", "RSP": "resolucao", "DEA": "delegado", "RPS": "delegado", "IMM": "imunidade",
}
_FINAL = re.compile(r"as a whole|^motion for a resolution$|provisional agreement|^commission proposal|^draft council|^council draft|^joint text|"
                    r"^proposal for a (council )?(decision|regulation)|^council position|^draft recommendation|^draft agreement|^agreement$", re.I)
_CENSURA = re.compile(r"moção de censura|motion of censure", re.I)
_ABSOLUTA, MAIORIA_ABSOLUTA = re.compile(r"que compõem o Parlamento|component members", re.I), 361    # metade dos 720 lugares mais um
_NAO_FINAL = re.compile(r"reject|referral|urgent", re.I)
# Os passos de um texto que também se mostram um a um, além da votação do texto inteiro (T): abrir as negociações com o
# Conselho (M), rejeitar o texto (R), tratá-lo com urgência (U) e adiá-lo ou devolvê-lo à comissão (D)
_PASSOS = [("M", re.compile(r"negocia[çc][õo]es interinstitucionais|encetar negocia|interinstitutional negotiations", re.I)), ("U", re.compile(r"urgente|urg[êe]ncia|urgent", re.I)),
           ("D", re.compile(r"adiamento|devolu[çc][ãa]o|postpone|referral", re.I)), ("R", re.compile(r"^(proposta de )?rejei|^reje(c|i)t|motion to reject|proposal to reject", re.I))]
_DOC = re.compile(r"\b(RC-)?([ABC])10-(\d{4})/(\d{4})")


def _cod(uri: str | None) -> str:
    return (uri or "").rstrip("/").split("/")[-1]


def _lista(x) -> list:
    return x if isinstance(x, list) else [x] if x else []


def _pt(rotulos: dict | None) -> str:
    """O texto em português; se o Parlamento não o traduziu, o inglês ou, à falta dele, o que houver."""
    r = rotulos or {}
    return re.sub(r"\s+", " ", (r.get("pt") or r.get("en") or r.get("fr") or next((v for v in r.values() if v), "")) or "").strip()


def _pt_linhas(rotulos: dict | None) -> str:
    """Quem apresentou a proposta: o rótulo traz um grupo por linha."""
    r = rotulos or {}
    return (r.get("pt") or r.get("en") or "").strip()


class Fonte:
    def __init__(self, cliente: Cliente):
        self._c = cliente

    def ler(self, caminho: str, **params) -> list[dict]:
        """As linhas de um recurso, ou nenhuma quando a API responde 204 ou 404 sem texto (sessão sem votações, por exemplo)."""
        try:
            r = self._c.obter(BASE + caminho, params={**params, "format": "application/ld+json"}, cabecalhos={"Accept": "application/ld+json"})
        except PedidoInvalido as erro:
            if str(erro).startswith("HTTP 404"):
                return []
            raise
        return json.loads(r.texto).get("data", []) if r.estado != 204 and r.texto.strip() else []

    def todas(self, caminho: str, passo: int = 1000, **params) -> list[dict]:
        saida: list[dict] = []
        while True:
            pagina = self.ler(caminho, **params, limit=passo, offset=len(saida))
            saida += pagina
            if len(pagina) < passo:
                return saida

    def varios(self, recurso: str, ids: list[str], lote: int) -> list[dict]:
        return [x for i in range(0, len(ids), lote) for x in self.ler(f"{recurso}/{','.join(ids[i:i + lote])}")]


# ---------- Pessoas ----------

def _vigente(m: dict, dia: str) -> bool:
    t = m.get("memberDuring") or {}
    return (t.get("startDate") or "") <= dia <= (t.get("endDate") or "9999")


def _nome(p: dict) -> str:
    """«João», «Cotrim De Figueiredo» → «João Cotrim de Figueiredo»."""
    return re.sub(r"(?<= )(De|Do|Da|Dos|Das|E)(?= )", lambda m: m[0].lower(), f"{p.get('givenName', '')} {p.get('familyName', '')}".strip())


def grupo_em(p: dict, dia: str, siglas: dict[str, str]) -> str | None:
    for m in p.get("hasMembership") or []:
        if _cod(m.get("membershipClassification")) == "EU_POLITICAL_GROUP" and _vigente(m, dia):
            return siglas.get(m.get("organization", ""))
    return None


def ficha(p: dict, orgaos: dict[str, dict], dia: str) -> dict:
    """Quem é, por que partido, em que grupo e em que comissões está hoje (ou estava no fim do mandato)."""
    mandatos = [m["memberDuring"] for m in p["hasMembership"] if m.get("role", "").endswith("MEMBER_PARLIAMENT") and "memberDuring" in m]
    desta = sorted((m for m in mandatos if (m.get("endDate") or "9999") >= INICIO), key=lambda m: m["startDate"])
    fim = desta[-1].get("endDate")
    ref = min(fim, dia) if fim else dia
    partido, cargos = None, []
    for m in sorted(p["hasMembership"], key=lambda m: (m.get("memberDuring") or {}).get("startDate", "")):
        o, tipo = orgaos.get(m.get("organization", ""), {}), _cod(m.get("membershipClassification"))
        nome = _pt(o.get("prefLabel")) or _pt(o.get("altLabel"))
        if tipo == "NATIONAL_POLITICAL_GROUP" and nome in PARTIDOS and _vigente(m, ref):
            partido = PARTIDOS[nome]
        if not _vigente(m, ref) or tipo not in ORGAOS:
            continue
        papel = CARGOS.get(_cod(m.get("role")))
        if not papel or (ORGAOS[tipo] in ("grupo", "parlamento") and papel == "membro"):
            continue
        cargos.append({"orgao": o.get("label") or "", "nome": nome, "curto": _pt(o.get("altLabel")) or nome, "tipo": ORGAOS[tipo], "papel": papel})
    ordem = ["parlamento", "grupo", "comissao", "subcomissao", "especial", "delegacao"]
    cargos.sort(key=lambda c: (ordem.index(c["tipo"]), c["papel"] in ("membro", "suplente"), c["papel"] == "suplente", c["nome"]))
    return {
        "id": p["identifier"], "nome": _nome(p), "partido": partido, "grupo": None, "desde": desta[0]["startDate"], **({"ate": fim} if fim else {}),
        "sexo": "F" if _cod(p.get("hasGender")) == "FEMALE" else "M", "nascimento": p.get("bday"),
        "mandatos": len({m.get("organization") for m in p["hasMembership"] if m.get("role", "").endswith("MEMBER_PARLIAMENT")}),
        # Quem preside ou é vice-presidente vem também como membro do mesmo órgão: fica só o cargo mais alto
        "cargos": [c for i, c in enumerate(cargos) if not any(d["nome"] == c["nome"] for d in cargos[:i])],
    }


# ---------- Votações ----------

def _posicoes(d: dict) -> dict[str, str]:
    return {_cod(p): letra for campo, letra in (("had_voter_favor", "F"), ("had_voter_against", "C"), ("had_voter_abstention", "A")) for p in _lista(d.get(campo))}


def maioria(c: Counter) -> str:
    """A posição mais votada, ou «=» em caso de empate no primeiro lugar, ou «-» se ninguém votou."""
    m = c.most_common(2)
    return "-" if not m else "=" if len(m) > 1 and m[0][1] == m[1][1] else m[0][0]


def _pais(x: dict) -> list[str]:
    return [i["id"] if isinstance(i, dict) else i for i in _lista(x.get("inverse_consists_of"))]


def _titulo(item: dict | None, itens: dict[str, dict]) -> tuple[str, str | None, str | None, bool, bool]:
    """O título do texto a que a votação pertence, o seu documento, o seu processo (sobe do ponto ao texto)
    e se exigia a maioria dos deputados que compõem o Parlamento, e não só a dos votos expressos. No fim, se o título veio em português."""
    titulo = doc = proc = None
    absoluta, portugues = False, True
    for _ in range(4):
        if not item:
            break
        proc = proc or next((_cod(i) for i in _pais(item) if "/proc/" in i), None)
        rot = item.get("structuredLabel")
        if rot and not titulo:
            titulo = re.sub(r"\s*(\*+I*|\*+)\s*$", "", _pt(item.get("activity_label")))
            nomes = item.get("activity_label") or {}
            portugues = bool(nomes.get("pt")) and nomes["pt"] not in (nomes.get("fr"), nomes.get("en"))    # às vezes o campo português traz o francês
        m = _DOC.search(_pt(rot)) if rot else None
        doc = doc or (m.group(0) if m else None)
        absoluta = absoluta or bool(rot and _ABSOLUTA.search(_pt(rot)))
        item = next((itens[i] for i in _pais(item) if i in itens), None)
    return titulo or "", doc, proc, absoluta, portugues


# Quando o Parlamento não dá um rótulo em português: a tradução é a que ele próprio usa nas outras sessões
_ROTULOS = {
    "motion for a resolution (as a whole)": "Proposta de resolução (conjunto do texto)", "motion for a resolution": "Proposta de resolução", "alternative motions for resolution": "Propostas de resolução alternativas",
    "proposal for a decision": "Proposta de decisão", "proposal for rejection": "Proposta de rejeição", "commission proposal": "Proposta da Comissão", "proposal to vote on amendments": "Pedido no sentido de proceder à votação das alterações",
}


def _referencia(d: dict) -> str:
    """O ponto que foi a votos, em português."""
    r = d.get("referenceText") or {}
    t = r.get("pt") or _ROTULOS.get((r.get("en") or "").strip().lower()) or _pt(r)
    return re.sub(r"\s*\*+I*\s*$", "", re.sub(r"<[^>]+>|\xad", "", html.unescape(t)))[:90].strip()


def passo(v: dict) -> str:
    """Que passo do processo foi a votos: o texto inteiro (T), um dos passos à parte ou nenhum («»), quando é uma alteração ou um ponto."""
    return "T" if v["final"] else next((k for k, r in _PASSOS if r.search(v["ref"])), "")


def votacoes(decisoes: list[dict], resultados: list[dict], ids: list[str], grupo_de: dict[str, str]) -> list[dict]:
    """As votações nominais de uma sessão, por ordem, com a posição de cada um dos `ids`."""
    itens = {x["id"]: x for x in resultados}
    saida = []
    for d in sorted((d for d in decisoes if d.get("had_voter_favor") or d.get("had_voter_against")),
                    key=lambda d: (d.get("activity_start_date") or "", int(d.get("notation_votingId") or 0))):
        pos, grupos = _posicoes(d), defaultdict(Counter)
        for p, v in pos.items():
            if p in grupo_de:
                grupos[grupo_de[p]][v] += 1
        titulo, doc, proc, absoluta, portugues = _titulo(next((itens[i] for i in _pais(d) if i in itens), None), itens)
        rotulo = _pt(d.get("activity_label"))
        m = _DOC.search(rotulo)
        ref_en = ((d.get("referenceText") or {}).get("en") or "").strip()
        maiorias = {g: maioria(c) for g, c in grupos.items()}
        saida.append({
            "portugues": portugues, "titulo": titulo or re.sub(r"^\S+10-\d{4}/\d{4}\s*–\s*", "", rotulo), "doc": doc or (m.group(0) if m else None), "proc": proc,
            "ref": _referencia(d), "autor": re.sub(r"\s*,?\s*\n\s*", ", ", _pt_linhas(d.get("responsible_organization_label")))[:60],
            "f": len(_lista(d.get("had_voter_favor"))), "c": len(_lista(d.get("had_voter_against"))), "a": len(_lista(d.get("had_voter_abstention"))),
            "ok": int(_cod(d.get("decision_outcome")) == "ADOPTED"), "abs": int(absoluta),
            "pos": "".join(pos.get(i, "-") for i in ids),
            "leal": "".join("-" if i not in pos or maiorias.get(grupo_de.get(i, ""), "-") in "-=" else str(int(pos[i] == maiorias[grupo_de[i]])) for i in ids),
            "final": bool(_FINAL.search(ref_en) and not _NAO_FINAL.search(ref_en)) or bool(_CENSURA.search(titulo)),
            "grupos": [[grupos[g][v] for v in "FCA"] for g in GRUPOS],
        })
    # De cada texto só a última votação do conjunto é a final (as anteriores são de versões ou partes)
    vistos = set()
    chave = lambda v: (v["titulo"], v["doc"], v["proc"])  # noqa: E731
    for v in reversed(saida):
        if v["final"]:
            v["final"] = chave(v) not in vistos
            vistos.add(chave(v))
        v["passo"] = passo(v)
    # Quando nesse dia nem o texto inteiro nem nenhum passo teve votação nominal, fica o último ponto (P), para se poder encontrar
    com = {chave(v) for v in saida if v["passo"]}
    for v in reversed(saida):
        if chave(v) not in com:
            v["passo"] = "P"
            com.add(chave(v))
        if not v["passo"]:
            v["grupos"] = None
    return saida


# ---------- Contas ----------

def _partidos(meps: list[dict]) -> dict[str, list[int]]:
    d: dict[str, list[int]] = defaultdict(list)
    for i, m in enumerate(meps):
        d[m["partido"]].append(i)
    return d


def posicao_partidos(pos: str, partidos: dict[str, list[int]]) -> dict[str, str]:
    return {p: x for p, ii in partidos.items() if (x := maioria(Counter(pos[i] for i in ii if pos[i] != "-"))) not in "-="}


def pct(a: int, b: int) -> float | None:
    return round(100 * a / b, 1) if b else None


def decidiram(v: dict) -> bool:
    """O resultado seria outro sem os votos dos portugueses?

    Num texto que exige a maioria absoluta, as alterações passam muitas vezes com a simples: só se aplica a
    absoluta quando explica o resultado que saiu. Um resultado que nenhuma das duas explica (há um empate dado
    como aprovado) fica de fora."""
    simples = lambda f, c: f > c  # noqa: E731
    absoluta = lambda f, c: f > c and f >= MAIORIA_ABSOLUTA  # noqa: E731
    regra = next((r for r in ([absoluta, simples] if v["abs"] else [simples]) if r(v["f"], v["c"]) == bool(v["ok"])), None)
    return regra is not None and regra(v["f"] - v["pos"].count("F"), v["c"] - v["pos"].count("C")) != bool(v["ok"])


def contas(meps: list[dict], sessoes: list[dict], votos: list[dict], desde: str = INICIO) -> dict:
    """As contas da página. `desde`: o início da legislatura na Assembleia, para comparar os dois
    parlamentos no mesmo período. Como na página da Assembleia, as votações em que todos os partidos
    portugueses votaram da mesma forma ficam fora da comparação entre partidos."""
    partidos = _partidos(meps)
    pares: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0, 0, 0])
    unanimes = 0
    comissoes: dict[str, dict[str, list[int]]] = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    autores: dict[str, dict[str, list[int]]] = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    leal: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    venceu: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    juntos, cheias = 0, 0
    for v in votos:
        pp = posicao_partidos(v["pos"], partidos)
        ks = sorted(pp)
        diferentes = len(set(pp.values())) > 1
        unanimes += len(ks) > 1 and not diferentes
        for i, a in enumerate(ks if diferentes else []):
            for b in ks[i + 1:]:
                igual = pp[a] == pp[b]
                x = pares[f"{a}|{b}"]
                x[0] += igual
                x[1] += 1
                if v["final"]:
                    x[2] += igual
                    x[3] += 1
                if v["data"] >= desde:
                    x[4] += igual
                    x[5] += 1
                if v.get("comissao"):
                    y = comissoes[v["comissao"]][f"{a}|{b}"]
                    y[0] += igual
                    y[1] += 1
        if v["autor"] in GRUPOS and not v["final"]:
            for p, x in pp.items():
                autores[v["autor"]][p][0] += x == "F"
                autores[v["autor"]][p][1] += 1
        for p, ii in partidos.items():
            for i in ii:
                if v["leal"][i] != "-":
                    leal[p][0] += v["leal"][i] == "1"
                    leal[p][1] += 1
        if v["final"]:
            for p, x in pp.items():
                venceu[p][0] += (x == "F") == bool(v["ok"]) and x != "A"
                venceu[p][1] += 1
        votaram = [x for x in v["pos"] if x != "-"]
        if len(votaram) >= 15:
            cheias += 1
            juntos += len(set(votaram)) == 1
    for i, m in enumerate(meps):
        minhas = [s for s in sessoes if s["pos"][i] != "-"]
        vv = [v for v in votos if m["desde"] <= v["data"] <= m.get("ate", "9999")]
        l = [v["leal"][i] for v in vv if v["leal"][i] != "-"]
        m.update(sessoes=[sum(s["pos"][i] == "1" for s in minhas), len(minhas), sum(s["pos"][i] == "e" for s in minhas)],
                 votos=[sum(v["pos"][i] != "-" for v in vv), len(vv)], leal=[l.count("1"), len(l)])
    return {
        "nominais": len(votos), "finais": sum(v["final"] for v in votos), "unanimes": unanimes, "desde": desde, "pares": dict(sorted(pares.items())), "comissoes": {c: dict(x) for c, x in comissoes.items()},
        "autores": {g: dict(autores[g]) for g in GRUPOS if g in autores}, "leal": dict(leal), "venceu": dict(venceu), "juntos": [juntos, cheias],
        "decidiram": sum(decidiram(v) for v in votos),
    }


# ---------- Estado ----------

def _abrir(caminho: Path) -> dict:
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else {}


def _desdobrar(e: dict) -> list[dict]:
    """As linhas compactas do ficheiro de votos, outra vez com nomes."""
    saida = []
    for s, t, ref, autor, f, c, a, ok, absoluta, pos, leal, grupos, passo_ in e.get("votos", []):
        titulo, doc, proc = e["textos"][t]
        saida.append({"data": e["sessoes"][s][0], "titulo": titulo, "doc": doc, "proc": proc, "ref": ref, "autor": autor, "f": f, "c": c, "a": a, "ok": ok, "abs": absoluta,
                      "pos": pos, "leal": leal, "final": passo_ == "T", "passo": passo_, "grupos": grupos})
    return saida


def _gravar_votos(e: dict) -> None:
    """Uma votação por linha, para as diferenças entre versões se lerem."""
    c = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))  # noqa: E731
    partes = [f'{c(k)}:{c(v)}' for k, v in e.items() if k not in ("votos", "textos", "sessoes")]
    for k in ("sessoes", "textos", "votos"):
        partes.append(f'{c(k)}:[\n' + ",\n".join(c(x) for x in e[k]) + "\n]")
    SAIDA_VOTOS.write_text("{" + ",\n".join(partes) + "}\n", encoding="utf-8")


def _intervalos(ns: list[int]) -> str:
    """Números já lidos, em intervalos: [1,2,3,7] → «1-3,7»."""
    saida: list[list[int]] = []
    for n in sorted(set(ns)):
        if saida and n == saida[-1][1] + 1:
            saida[-1][1] = n
        else:
            saida.append([n, n])
    return ",".join(str(a) if a == b else f"{a}-{b}" for a, b in saida)


def _dos_intervalos(t: str) -> set[int]:
    return {n for x in t.split(",") if x for a, _, b in [x.partition("-")] for n in range(int(a), int(b or a) + 1)}


def _perguntas(fonte: Fonte, antes: dict, ids: list[str], hoje: date) -> dict:
    """As perguntas à Comissão e ao Conselho: quantas assinou cada eurodeputado e, dos portugueses, quais."""
    lidas = {k: _dos_intervalos(v) for k, v in antes.get("lidas", {}).items()}
    assinadas, minhas = Counter(antes.get("assinadas", {})), {p[0]: p for p in antes.get("minhas", [])}
    novas = []
    for ano in range(int(INICIO[:4]), hoje.year + 1):
        if ano < hoje.year - 1 and any(k.endswith(str(ano)) for k in lidas):
            continue
        for x in fonte.todas("parliamentary-questions", year=ano):
            m = re.fullmatch(rf"([A-Z]+)-{LEGISLATURA}-(\d{{4}})-(\d+)", x["identifier"])
            if m and _cod(x["work_type"]) in ("QUESTION_WRITTEN", "QUESTION_WRITTEN_PRIORITY") and int(m[3]) not in lidas.get(f"{m[1]}{m[2]}", ()):
                novas.append(x["identifier"])
    por_responder = [k for k, p in minhas.items() if not p[4]]
    for x in fonte.varios("parliamentary-questions", novas + por_responder, LOTE_DOCUMENTOS):
        k = x["identifier"]
        autores = sorted({_cod(p) for w in _lista(x.get("workHadParticipation")) if _cod(w.get("participation_role")) == "AUTHOR" for p in _lista(w.get("had_participant_person"))}
                         | {_cod(p) for p in _lista(x.get("creator")) if "person/" in p})
        if k not in minhas:
            m = re.fullmatch(r"([A-Z]+)-\d+-(\d{4})-(\d+)", k)
            lidas.setdefault(f"{m[1]}{m[2]}", set()).add(int(m[3]))
            assinadas.update(autores)
        eu = [ids.index(a) for a in autores if a in ids]
        if eu:
            minhas[k] = [k, x.get("document_date"), _pt(x.get("title_dcterms")), sorted(eu), int(bool(x.get("inverse_answers_to")))]
    return {"lidas": {k: _intervalos(list(v)) for k, v in sorted(lidas.items())}, "assinadas": dict(sorted(assinadas.items())),
            "minhas": sorted(minhas.values(), key=lambda p: (p[1] or "", p[0]), reverse=True)}


def _relatorios(fonte: Fonte, antes: dict, ids: list[str], hoje: date) -> dict:
    """De cada relatório votado em plenário, a comissão de onde vem; dos portugueses, também o título."""
    comissao, autores, minhas = dict(antes.get("comissao", {})), Counter(antes.get("autores", {})), list(antes.get("minhas", []))
    novos = [x["identifier"] for ano in range(int(INICIO[:4]), hoje.year + 1) if ano >= hoje.year - 1 or not comissao
             for x in fonte.todas("plenary-documents", **{"work-type": "REPORT_PLENARY"}, year=ano) if x["identifier"].startswith(f"A-{LEGISLATURA}-")]
    novos = [i for i in novos if _doc_curto(i) not in comissao]
    for x in fonte.varios("plenary-documents", novos, LOTE_DOCUMENTOS):
        doc, criadores = _doc_curto(x["identifier"]), _lista(x.get("creator"))
        comissao[doc] = next((_cod(c) for c in criadores if c.startswith("org/")), "")
        relatores = [_cod(c) for c in criadores if c.startswith("person/")]
        autores.update(relatores)
        eu = [ids.index(a) for a in relatores if a in ids]
        if eu:
            titulo = re.sub(r"^RELATÓRIO\s+|^RECOMENDAÇÃO\s+|^SEGUNDO RELATÓRIO\s+", "", _pt(x.get("title_dcterms")))
            minhas.append([doc, x.get("document_date"), titulo[:1].upper() + titulo[1:], eu, comissao[doc]])
    return {"comissao": dict(sorted(comissao.items())), "autores": dict(sorted(autores.items())), "minhas": sorted(minhas, key=lambda r: r[1] or "", reverse=True)}


def _doc_curto(identificador: str) -> str:
    """«A-10-2025-0260» → «A10-0260/2025», como aparece nas votações."""
    a, leg, ano, n = identificador.split("-")
    return f"{a}{leg}-{n}/{ano}"


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    agora = agora or datetime.now(timezone.utc)
    e = _abrir(SAIDA_VOTOS)
    if not forcar and e.get("lido") and agora - datetime.fromisoformat(e["lido"]) < INTERVALO:
        print("Parlamento Europeu: lido há menos de um dia.")
        return False
    c = cliente or Cliente(tempo_limite=120)
    fonte, hoje = Fonte(c), agora.date()
    dia = hoje.isoformat()

    # Quem são
    atuais = fonte.ler("meps/show-current", limit=1000)
    portugueses = fonte.varios("meps", [x["identifier"] for x in fonte.ler("meps", **{"parliamentary-term": LEGISLATURA, "country-of-representation": "PT"}, limit=100)], LOTE_PESSOAS)
    if len(portugueses) < 21 or len(atuais) < 600:
        raise ValueError(f"Parlamento Europeu: vieram {len(portugueses)} eurodeputados portugueses e {len(atuais)} no total.")
    orgs = sorted({m["organization"] for p in portugueses for m in p["hasMembership"] if m.get("organization", "").split("/")[-1].isdigit()})
    orgaos = {o["id"]: o for o in fonte.varios("corporate-bodies", [_cod(o) for o in orgs], 40)}
    # A ordem dos eurodeputados fica fixa: os votos guardam-se por ela
    conhecidos = e.get("pessoas", [])
    ids = conhecidos + sorted(p["identifier"] for p in portugueses if p["identifier"] not in conhecidos)
    porid = {p["identifier"]: ficha(p, orgaos, dia) for p in portugueses}
    meps = [porid[i] for i in ids]
    grupo_atual = {x["identifier"]: x.get("api:political-group") for x in atuais}

    # Sessões plenárias e presenças
    reunioes = [x for ano in range(int(INICIO[:4]), hoje.year + 1) for x in fonte.ler("meetings", year=ano, limit=1000)
                if _cod(x.get("had_activity_type")) == "PLENARY_SITTING" and INICIO <= x["activity_date"] <= dia]
    reunioes.sort(key=lambda x: x["activity_date"])
    sessoes, media = [], [0, 0]
    for x in reunioes:
        la, desculpa = {_cod(p) for p in _lista(x.get("had_participant_person"))}, {_cod(p) for p in _lista(x.get("had_excused_person"))}
        if not la:
            continue
        ativo = lambda m: m["desde"] <= x["activity_date"] <= m.get("ate", "9999")  # noqa: E731,B023
        sessoes.append({"id": x["activity_id"], "data": x["activity_date"], "local": "E" if _cod(x.get("hasLocality")) == "FRA_SXB" else "B", "n": len(la),
                        "pos": "".join("-" if not ativo(m) else "1" if m["id"] in la else "e" if m["id"] in desculpa else "0" for m in meps)})
        media[0] += len(la)

    # Votações: só as sessões novas e as dos últimos dias, que ainda podem ser corrigidas
    antigas = _desdobrar(e)
    lidas = {s[0] for s in e.get("sessoes", []) if date.fromisoformat(s[0]) < hoje - RELER}
    votos = [v for v in antigas if v["data"] in lidas]
    por_ler = [s for s in sessoes if s["data"] not in lidas]
    if por_ler:
        todos = fonte.varios("meps", [x["identifier"] for x in fonte.ler("meps", **{"parliamentary-term": LEGISLATURA}, limit=2000)], LOTE_PESSOAS)
        gorgs = sorted({m["organization"] for p in todos for m in p.get("hasMembership") or [] if _cod(m.get("membershipClassification")) == "EU_POLITICAL_GROUP" and m.get("organization")
                        and (m.get("memberDuring") or {}).get("endDate", "9999") >= INICIO})
        siglas = {o["id"]: s for o in fonte.varios("corporate-bodies", [_cod(o) for o in gorgs], 40) if (s := _sigla(o)) in GRUPOS}
        for s in por_ler:
            grupo_de = {p["identifier"]: g for p in todos if (g := grupo_em(p, s["data"], siglas))}
            decisoes = fonte.ler(f"meetings/{s['id']}/decisions", limit=3000)
            if not decisoes:
                continue
            for v in votacoes(decisoes, fonte.ler(f"meetings/{s['id']}/vote-results", limit=3000), ids, grupo_de):
                votos.append({"data": s["data"], **v})
    if len(votos) < 0.98 * len(antigas):
        raise ValueError(f"Parlamento Europeu: {len(votos)} votações, contra {len(antigas)} da última leitura.")
    votos.sort(key=lambda v: v["data"])
    # Um título que ainda não foi traduzido fica com o português que o mesmo processo teve noutra sessão
    em_portugues = {v["proc"]: v["titulo"] for v in votos if v["proc"] and v.get("portugues", True)}
    for v in votos:
        if not v.get("portugues", True):
            v["titulo"] = em_portugues.get(v["proc"], v["titulo"])

    perguntas = _perguntas(fonte, e.get("perguntas", {}), ids, hoje)
    relatorios = _relatorios(fonte, e.get("relatorios", {}), ids, hoje)
    tipos = dict(e.get("tipos", {}))
    procs = sorted({v["proc"] for v in votos if v["passo"] and v["proc"]} - set(tipos))
    tipos.update({x["process_id"]: _cod(x.get("process_type")) for x in fonte.varios("procedures", procs, LOTE_DOCUMENTOS)})
    corpos = {o.get("label"): _pt(o.get("altLabel")) or _pt(o.get("prefLabel")) for o in fonte.varios("corporate-bodies", sorted(set(relatorios["comissao"].values()) - {""}), 40) if o.get("label")}

    # As contas
    for v in votos:
        v["comissao"] = relatorios["comissao"].get(v["doc"] or "") or None
    assembleia = _abrir(SAIDA.parent / "legislatura.json").get("legislatura", {}).get("inicio") or INICIO
    resumo = contas(meps, sessoes, votos, assembleia)
    n = len(atuais)
    for i, m in enumerate(meps):
        m["grupo"] = grupo_atual.get(m["id"]) or _ultimo_grupo(m["id"], e) or None
        falas = Counter(_cod(x.get("had_activity_type")) for x in fonte.todas("speeches", passo=500, **{"person-id": m["id"], "parliamentary-term": LEGISLATURA}))
        m["falas"] = [falas["PLENARY_DEBATE_SPEECH"], falas["PLENARY_DEBATE_WRITTEN_STATEMENT"], falas["VOTE_EXPLANATION_ORAL"]]
        m["perguntas"] = [sum(i in p[3] for p in perguntas["minhas"]), sum(i in p[3] and p[4] for p in perguntas["minhas"])]
        m["relatorios"] = sum(i in r[3] for r in relatorios["minhas"])
    em_funcoes = {x["identifier"] for x in atuais}
    lugares = Counter(x.get("api:political-group") for x in atuais)
    presentes_media = sum(s["n"] for s in sessoes) / len(sessoes) / n
    resumo.update(
        medias={"sessoes": round(100 * presentes_media, 1), "votos": round(100 * sum(v["f"] + v["c"] + v["a"] for v in votos) / len(votos) / n, 1),
                "perguntas": round(sum(q for p, q in perguntas["assinadas"].items() if p in em_funcoes) / n, 1),
                "relatorios": round(sum(q for p, q in relatorios["autores"].items() if p in em_funcoes) / n, 2)},
        lugares={g: lugares[g] for g in GRUPOS}, total=n,
        locais={"E": sum(s["local"] == "E" for s in sessoes), "B": sum(s["local"] == "B" for s in sessoes)},
    )

    textos: dict[tuple, int] = {}
    indice = {s["data"]: i for i, s in enumerate(sessoes)}
    linhas = [[indice[v["data"]], textos.setdefault((v["titulo"], v["doc"], v["proc"]), len(textos)), v["ref"], v["autor"], v["f"], v["c"], v["a"], v["ok"], v["abs"],
               v["pos"], v["leal"], v["grupos"], v["passo"]] for v in votos]
    _gravar_votos({
        "fonte": "Parlamento Europeu, dados abertos (CC BY 4.0)", "lido": agora.isoformat(timespec="seconds"), "legislatura": LEGISLATURA, "pessoas": ids, "grupos": GRUPOS,
        "tipos": dict(sorted(tipos.items())), "relatorios": relatorios, "perguntas": perguntas,
        "sessoes": [[s["data"], s["local"], s["n"], s["pos"]] for s in sessoes], "textos": [list(t) for t in textos], "votos": linhas,
    })
    SAIDA.write_text(json.dumps({
        "fonte": "Parlamento Europeu, dados abertos (CC BY 4.0)", "url": "https://data.europarl.europa.eu", "atualizado": dia, "desde": INICIO, "ultima": max(v["data"] for v in votos),
        "grupos": GRUPOS, "comissoesNomes": dict(sorted(corpos.items())), "resumo": resumo, "meps": meps,
    }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    # O texto de cada proposta votada, para a procura; se falhar, as votações ficam na mesma e tenta-se no dia seguinte
    try:
        dias = defaultdict(set)
        for v in votos:
            if v["doc"]:
                dias[v["doc"]].add(v["data"])
        propostas_europeias.recolher(dias, hoje, c)
    except Exception as erro:  # noqa: BLE001
        print(f"::warning::Os textos das propostas do Parlamento Europeu não se leram: {erro}")
    print(f"Parlamento Europeu: {len(meps)} eurodeputados, {len(sessoes)} sessões, {len(votos)} votações nominais ({resumo['finais']} de textos inteiros), {len(perguntas['minhas'])} perguntas.")
    return True


def _sigla(o: dict) -> str:
    """A sigla do grupo político, com a grafia que o site usa."""
    s = (o.get("label") or "").strip()
    return {"Patriots": "PfE", "GUE/NGL": "The Left", "Group of the Greens/European Free Alliance": "Verts/ALE"}.get(s, s)


def _ultimo_grupo(_id: str, _e: dict) -> str | None:
    """O grupo de quem já saiu do Parlamento: o da última leitura em que lá estava."""
    antes = _abrir(SAIDA).get("meps", [])
    return next((m.get("grupo") for m in antes if m["id"] == _id), None)
