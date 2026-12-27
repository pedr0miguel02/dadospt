"""Museus, espetáculos, livros e jornais (página /cultura). INE e Biblioteca Nacional de Portugal:

- museus por tipo: número (0007518), visitantes (0007519), em grupos escolares (0007520) e estrangeiros (0007521), desde 2012;
- espetáculos ao vivo por modalidade: sessões (0007575), bilhetes vendidos (0007576), espectadores (0007578) e receitas (0007579), desde 2011;
- em cada concelho: museus (0013319), visitantes (0013320), espectadores (0013449), preço médio do bilhete (0013459), recintos (0013227), despesa da câmara em cultura (0013543, 0013555) e bens
  imóveis classificados (0012764);
- despesa das câmaras por domínio: património (0013544), bibliotecas e arquivos (0013545), livros (0013546), artes do espetáculo (0013548) e atividades interdisciplinares (0013551);
- livros editados: total (0011773), originais e traduzidos (0011775), tema (0011778) e língua de origem das traduções (0011777); jornais e revistas vendidos em papel, desde 1994 (0003768);
- jardins zoológicos, botânicos e aquários: visitantes (0007728); emprego cultural (0011422).
Saída: data/temas/cultura.json.
"""

from __future__ import annotations

from pathlib import Path

from .ine_dados import INE, guardar, quadro, recente
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "cultura.json"
MUSEUS = {"T": "total", "11": "arte", "12": "arqueologia", "13": "natureza", "14": "ciencia", "15": "etnografia", "16": "especializados", "17": "historia", "18": "mistos", "19": "territorio", "110": "outros"}


def _serie(q: dict, *resto: str) -> list:
    return [q[a].get(("PT", *resto)) for a in sorted(q)]


def montar(ine: INE) -> dict:
    mus = {n: quadro(ine, c) for n, c in (("museus", "0007518"), ("visitantes", "0007519"), ("escolas", "0007520"), ("estrangeiros", "0007521"))}
    esp = {n: quadro(ine, c) for n, c in (("sessoes", "0007575"), ("bilhetes", "0007576"), ("espectadores", "0007578"), ("receitas", "0007579"))}
    con = {n: quadro(ine, c) for n, c in (("museus", "0013319"), ("visitantes", "0013320"), ("espectadores", "0013449"), ("bilhete", "0013459"), ("recintos", "0013227"), ("despesaHab", "0013555"), ("despesa", "0013543"))}
    ultimo = {n: max(q) for n, q in con.items()}
    classificados = quadro(ine, "0012764", {"Dim1": f"S7A{max(ine.periodos('0012764').values())}"})
    uc = max(classificados)
    dom = {n: quadro(ine, c, {"Dim2": "PT"}) for n, c in (("patrimonio", "0013544"), ("bibliotecas", "0013545"), ("livros", "0013546"), ("espetaculo", "0013548"), ("interdisciplinares", "0013551"))}
    ud = max(dom["patrimonio"])
    liv, nat, tema, lin = (quadro(ine, c) for c in ("0011773", "0011775", "0011778", "0011777"))
    jor, zoo, emp = quadro(ine, "0003768"), quadro(ine, "0007728"), quadro(ine, "0011422")
    modalidades = sorted({k[1] for k in esp["sessoes"][max(esp["sessoes"])] if k[1] != "T"}, key=lambda x: (x[0], x))
    nomes = {str(r["dim_3"]): r["dim_3_t"] for r in ine.ler("0007575")[max(esp["sessoes"])]}
    terras = sorted(k[0] for k in con["museus"][ultimo["museus"]] if len(k[0]) == 4 and k[0].isdigit())
    v = lambda n, g, *k: con[n][ultimo[n]].get((g, *k))  # noqa: E731
    return {
        "fonte": "INE, estatísticas da cultura", "ano": int(max(mus["visitantes"])),
        "museus": {"anos": [int(a) for a in sorted(mus["visitantes"])], **{n: _serie(q, "T") for n, q in mus.items()}, "tipos": {nome: {n: q[max(q)].get(("PT", k)) for n, q in mus.items()} for k, nome in MUSEUS.items() if k != "T"}},
        "espetaculos": {"anos": [int(a) for a in sorted(esp["sessoes"])], "total": {n: _serie(q, "T", "T") for n, q in esp.items()}, "modalidades": [{"id": k, "nome": nomes[k], **{n: _serie(q, k, "T") for n, q in esp.items()}} for k in modalidades]},
        "despesa": {"ano": int(ud), "dominios": {n: {"total": q[ud].get(("PT", "T", "T")), "partes": {k[2]: x for k, x in q[ud].items() if k[1] == "T" and k[2] != "T"}} for n, q in dom.items()}, "total": _serie(con["despesa"], "T"), "anos": [int(a) for a in sorted(con["despesa"])]},
        "livros": {"anos": [int(a) for a in sorted(liv)], "total": _serie(liv, "T"), "primeiras": _serie(liv, "1"), "originais": _serie(nat, "1"), "traduzidos": _serie(nat, "2"), "temas": {str(i): tema[max(tema)].get(("PT", str(i))) for i in range(1, 10)}, "linguas": {k[1]: x for k, x in lin[max(lin)].items() if k[1] not in ("T", "9")}},
        "jornais": {"anos": [int(a) for a in sorted(jor)], "jornais": _serie(jor, "1"), "revistas": _serie(jor, "2")},
        "zoo": {"anos": [int(a) for a in sorted(zoo)], "zoologicos": _serie(zoo, "1"), "botanicos": _serie(zoo, "2"), "aquarios": _serie(zoo, "3")},
        "emprego": {"anos": [int(a) for a in sorted(emp)], "milhares": _serie(emp, "T")},
        "concelhos": {g: [v("museus", g), v("visitantes", g), v("espectadores", g), v("bilhete", g), v("recintos", g), v("despesaHab", g), v("despesa", g, "T"), classificados[uc].get((g, "1")), classificados[uc].get((g, "T"))] for g in terras},
        "pais": {n: v(n, "PT", *(["T"] if n == "despesa" else [])) for n in con} | {"monumentos": classificados[uc].get(("PT", "1")), "classificados": classificados[uc].get(("PT", "T"))},
    }


def conferir(d: dict) -> None:
    m, e = d["museus"], d["espetaculos"]
    if len(d["concelhos"]) != 308 or not 5e6 < m["visitantes"][-1] < 6e7 or not 3e6 < e["total"]["espectadores"][-1] < 6e7:
        raise ValueError(f"Cultura: {len(d['concelhos'])} concelhos, {m['visitantes'][-1]} visitantes de museus, {e['total']['espectadores'][-1]} espectadores")
    if abs(sum(t["visitantes"] or 0 for t in m["tipos"].values()) - m["visitantes"][-1]) > 5:
        raise ValueError("Cultura: os tipos de museu não somam o total")
    for i, n in ((0, "museus"), (1, "visitantes"), (2, "espectadores"), (6, "despesa")):
        s, p = sum(v[i] or 0 for v in d["concelhos"].values()), d["pais"][n]
        if s > p * 1.001 or s < p * 0.88:  # em alguns concelhos o INE não publica o número, por ser confidencial
            raise ValueError(f"Cultura: em {n} os concelhos somam {s} e o país {p}")


def recolher(forcar: bool = False, http: Cliente | None = None, ine: INE | None = None) -> bool:
    if not forcar and recente(SAIDA, 30):
        return False
    return guardar(SAIDA, montar(ine or INE(http or Cliente(tempo_limite=180))), conferir)
