"""As medalhas olímpicas de Portugal (data/temas/medalhas-olimpicas.json), copiadas à mão: os totais têm de ser os que o Comité Olímpico de Portugal publica."""

import json
from collections import Counter
from pathlib import Path

D = json.loads((Path(__file__).resolve().parents[2] / "data" / "temas" / "medalhas-olimpicas.json").read_text(encoding="utf-8"))
TODAS = [(e["ano"], m) for e in D["edicoes"] for m in e["medalhas"]]


def test_totais():
    assert dict(Counter(m["metal"] for _, m in TODAS)) == D["totais"]
    assert D["totais"] == {"ouro": 6, "prata": 11, "bronze": 15}
    assert len(D["edicoes"]) == D["participacoesVerao"] == 26
    assert [e["ano"] for e in D["edicoes"]] == sorted({e["ano"] for e in D["edicoes"]})


def test_ate_2016_como_no_documento_do_comite():
    """«Os medalhados olímpicos» (aula 11): 24 medalhas até 2016, por modalidade e por edição."""
    ate = [(a, m) for a, m in TODAS if a <= 2016]
    assert Counter(m["metal"] for _, m in ate) == {"ouro": 4, "prata": 8, "bronze": 12}
    assert Counter(m["modalidade"] for _, m in ate) == {"Atletismo": 10, "Vela": 4, "Equestre": 3, "Judo": 2, "Canoagem": 1, "Ciclismo": 1, "Tiro": 1, "Triatlo": 1, "Esgrima": 1}
    assert Counter(a for a, _ in ate) == {1924: 1, 1928: 1, 1936: 1, 1948: 2, 1952: 1, 1960: 1, 1976: 2, 1984: 3, 1988: 1, 1996: 2, 2000: 2, 2004: 3, 2008: 2, 2012: 1, 2016: 1}


def test_atletas_com_duas_medalhas():
    """O Comité indicava seis em 9 de agosto de 2024; Iúri Leitão juntou‑se no dia seguinte."""
    n = Counter(a for _, m in TODAS for a in m["atletas"])
    assert {a for a, v in n.items() if v == 2} == {"Luís Mena e Silva", "Carlos Lopes", "Rosa Mota", "Fernanda Ribeiro", "Fernando Pimenta", "Pedro Pichardo", "Iúri Leitão"}
    assert max(n.values()) == 2


def test_cada_medalha_completa():
    for ano, m in TODAS:
        assert m["prova"] and m["atletas"], ano
        assert ("marca" in m) == ("tipo" in m), (ano, m["prova"])
        assert m["metal"] in ("ouro", "prata", "bronze")
