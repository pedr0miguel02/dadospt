"""Orçamento do Estado na Assembleia da República: as propostas de alteração de cada partido, como
cada partido votou e o que foi aprovado (dados abertos da AR, página DAOE).

Saída: data/parlamento/orcamento.json, com um registo por Orçamento da legislatura em curso.
Só contagens e percentagens simples das votações publicadas; os títulos das propostas são os da AR.
"""

from __future__ import annotations

import re
from collections import Counter, defaultdict

from .rede import Cliente

BASE = "https://www.parlamento.pt"
PAGINA = BASE + "/Cidadania/Paginas/DAOE.aspx"
TAMANHO = 120 * 1024 * 1024

# Nomes dos grupos parlamentares nas votações → siglas (as da AR)
SIGLAS = {
    "partido social democrata": "PSD", "chega": "CH", "partido socialista": "PS", "iniciativa liberal": "IL",
    "livre": "L", "partido comunista português": "PCP", "centro democrático social - partido popular": "CDS-PP",
    "bloco de esquerda": "BE", "pessoas-animais-natureza": "PAN", "juntos pelo povo": "JPP",
    "partido ecologista \"os verdes\"": "PEV",
}
SENTIDOS = {"favor": "favor", "contra": "contra", "abstenção": "abstencao", "abstencao": "abstencao"}


def _lista(v) -> list:
    return v if isinstance(v, list) else [v] if v else []


def _sigla(nome: str) -> str | None:
    return SIGLAS.get(re.sub(r"\s+", " ", (nome or "").strip()).lower())


CONHECIDAS = set(SIGLAS.values())


def _normal(sigla: str) -> str:
    s = (sigla or "").strip()
    return "CDS-PP" if s in ("CDS-P", "CDS") else s


def _partidos(p: dict) -> list[str]:
    """Os partidos que apresentam a proposta. Primeiro o campo do grupo parlamentar ("PSD, CDS-PP";
    "CH, <deputado>"); se só tiver nomes de deputados, o partido de cada um na lista de proponentes."""
    vistos: list[str] = []
    for s in (p.get("GrupoParlamentar_Partido") or "").split(","):
        s = _normal(s)
        if s in CONHECIDAS and s not in vistos:
            vistos.append(s)
    if not vistos:
        for x in _lista((p.get("Proponentes") or {}).get("Proponente")):
            s = _normal(x.get("GP_Partido") or "")
            if s in CONHECIDAS and s not in vistos:
                vistos.append(s)
    return vistos


def _assunto(titulo: str) -> str:
    """ "Artigo 110.º-A (Comboios noturnos internacionais)" → "Comboios noturnos internacionais"."""
    t = re.sub(r"\s+", " ", titulo or "").strip()
    m = re.search(r"\((.+)\)\s*$", t)
    return m.group(1).strip() if m else t


def _estado(e: str) -> str:
    e = (e or "").lower()
    if "aprovad" in e:
        return "aprovada"
    if "rejeitad" in e:
        return "rejeitada"
    return "outra"


def resumo(propostas: list[dict], ano: int) -> dict:
    partidos: dict[str, Counter] = defaultdict(Counter)
    apoio: dict[str, dict[str, Counter]] = defaultdict(lambda: defaultdict(Counter))
    temas: dict[str, Counter] = defaultdict(Counter)
    estados = Counter()
    aprovadas = []
    for p in propostas:
        est = _estado(p.get("Estado") or "")
        estados[est] += 1
        donos = _partidos(p)
        for s in donos:
            partidos[s]["apresentadas"] += 1
            if est == "aprovada":
                partidos[s]["aprovadas"] += 1
        lista_temas = [t.strip() for t in (p.get("Tema") or "").split(";") if t.strip()]
        for t in lista_temas:
            temas[t]["apresentadas"] += 1
            if est == "aprovada":
                temas[t]["aprovadas"] += 1
        for v in _lista((p.get("Votacoes") or {}).get("Votacao")):
            g = v.get("GruposParlamentares") or {}
            for nome, voto in zip(_lista(g.get("GrupoParlamentar")), _lista(g.get("Voto"))):
                s, sentido = _sigla(nome), SENTIDOS.get((voto or "").strip().lower())
                if not s or not sentido:
                    continue  # ausências e deputados a título individual
                partidos[s][sentido] += 1
                for dono in donos:
                    if dono != s:
                        apoio[s][dono]["n"] += 1
                        apoio[s][dono][sentido] += 1
        if est == "aprovada":
            aprovadas.append({
                "numero": (p.get("Numero") or "").strip(),
                "partidos": donos,
                "assunto": _assunto(p.get("Titulo") or ""),
                "temas": lista_temas,
                "estado": (p.get("Estado") or "").strip(),
                "url": re.sub(r"^http://", "https://", p.get("Ficheiro") or "") or None,
            })
    def numero(a):
        m = re.match(r"(\d+)", a["numero"])
        return (int(m.group(1)) if m else 0, a["numero"])
    aprovadas.sort(key=numero)
    return {
        "ano": ano,
        "propostas": len(propostas),
        "aprovadas": estados["aprovada"],
        "rejeitadas": estados["rejeitada"],
        "outras": estados["outra"],
        "partidos": [
            {"sigla": s, **{k: c[k] for k in ("apresentadas", "aprovadas", "favor", "abstencao", "contra")}}
            for s, c in sorted(partidos.items(), key=lambda kv: -kv[1]["apresentadas"])
        ],
        "apoio": {s: {d: {"favor": c["favor"], "n": c["n"]} for d, c in por.items()} for s, por in apoio.items()},
        "temas": [
            {"tema": t, "apresentadas": c["apresentadas"], "aprovadas": c["aprovadas"]}
            for t, c in sorted(temas.items(), key=lambda kv: (-kv[1]["apresentadas"], kv[0]))
        ],
        "lista_aprovadas": aprovadas,
    }


def ficheiros_da_legislatura(cliente: Cliente) -> list[tuple[int, str]]:
    """(ano, endereço) das propostas de alteração de cada Orçamento na pasta da legislatura mais recente."""
    from .parlamento_ficheiros import ficheiros

    _, lista = ficheiros(cliente, PAGINA, r"OEPropostasAlteracao\d{4}Or_json\.txt")
    res = {int(re.search(r"\d{4}", nome).group()): url for nome, url in lista.items()}
    return sorted(res.items())


def juntar(antes: list[dict], novos: list[dict]) -> list[dict]:
    """Os Orçamentos lidos agora e, dos anos que não se leram, os que já havia; do mais recente para o mais antigo."""
    return sorted({o["ano"]: o for o in [*antes, *novos]}.values(), key=lambda o: -o["ano"])


def recolher(cliente: Cliente) -> dict:
    from .parlamento import _ler_json

    anos = []
    for ano, url in ficheiros_da_legislatura(cliente):
        dados = _ler_json(cliente.obter(url, tamanho_maximo=TAMANHO).texto)
        propostas = _lista((dados or {}).get("PropostaDeAlteracao"))
        if propostas:
            anos.append(resumo(propostas, ano))
    if not anos:
        raise ValueError("sem propostas de alteração ao Orçamento")
    return {"orcamentos": sorted(anos, key=lambda a: -a["ano"]), "url": PAGINA}
