"""Propostas de alteração ao Orçamento do Estado (pipeline/orcamento.py).

A estrutura é a dos dados abertos da AR (DAOE); números, títulos e votações são FICTÍCIOS.
"""

from __future__ import annotations

from pipeline import orcamento as oe


def _votacao(votos: dict[str, str]):
    return {"Votacao": {"GruposParlamentares": {"GrupoParlamentar": list(votos), "Voto": list(votos.values())}}}


PROPOSTAS = [
    {"Numero": "10C", "Titulo": "Artigo 5.º-A (Bicicletas nas escolas)", "Tema": "Educação e Ciência; Saúde; ",
     "Estado": "Aprovado(a) em Comissão", "GrupoParlamentar_Partido": "PSD, CDS-PP", "Ficheiro": "http://app.parlamento.pt/x.pdf",
     "Proponentes": {"Proponente": [{"GP_Partido": "PSD"}, {"GP_Partido": "CDS-P"}]},
     "Votacoes": _votacao({"Partido Social Democrata": "Favor", "Partido Socialista": "Abstenção", "Chega": "Contra", "Livre": "Ausente"})},
    {"Numero": "2C", "Titulo": "N.º 3, Artigo 9.º", "Tema": "Saúde; ", "Estado": "Rejeitado(a) em Comissão",
     "GrupoParlamentar_Partido": "CH, Nome Fictício", "Proponentes": {"Proponente": {"GP_Partido": "Ninsc"}},
     "Votacoes": {"Votacao": [
         {"GruposParlamentares": {"GrupoParlamentar": ["Partido Social Democrata", "Chega"], "Voto": ["Contra", "Favor"]}},
         {"GruposParlamentares": {"GrupoParlamentar": "Partido Socialista", "Voto": "Favor"}},
     ]}},
    {"Numero": "3C", "Titulo": "Artigo 1.º (Mar)", "Tema": "", "Estado": "Retirado(a)",
     "GrupoParlamentar_Partido": "Nome Um, Nome Dois", "Proponentes": {"Proponente": [{"GP_Partido": "PSD"}]}},
]


def test_resumo():
    r = oe.resumo(PROPOSTAS, 2027)
    assert (r["ano"], r["propostas"], r["aprovadas"], r["rejeitadas"], r["outras"]) == (2027, 3, 1, 1, 1)
    p = {x["sigla"]: x for x in r["partidos"]}
    assert p["PSD"]["apresentadas"] == 2 and p["PSD"]["aprovadas"] == 1
    assert p["CDS-PP"]["apresentadas"] == 1 and p["CH"]["apresentadas"] == 1 and "Ninsc" not in p
    assert (p["PSD"]["favor"], p["PSD"]["contra"]) == (1, 1)
    assert (p["PS"]["abstencao"], p["PS"]["favor"]) == (1, 1)
    assert "L" not in p  # a ausência não conta
    # Numa proposta do CH, o PS votou uma vez (a favor); o PSD votou contra
    assert r["apoio"]["PS"]["CH"] == {"favor": 1, "n": 1}
    assert r["apoio"]["CH"]["PSD"] == {"favor": 0, "n": 1}
    assert "PSD" not in r["apoio"]["PSD"]
    assert {t["tema"]: (t["apresentadas"], t["aprovadas"]) for t in r["temas"]} == {"Saúde": (2, 1), "Educação e Ciência": (1, 1)}
    (a,) = r["lista_aprovadas"]
    assert a == {"numero": "10C", "partidos": ["PSD", "CDS-PP"], "assunto": "Bicicletas nas escolas", "temas": ["Educação e Ciência", "Saúde"],
                 "estado": "Aprovado(a) em Comissão", "url": "https://app.parlamento.pt/x.pdf"}


def test_juntar_mantem_os_anos_que_nao_se_leram():
    antes = [{"ano": 2027, "propostas": 1}, {"ano": 2026, "propostas": 2}]
    assert oe.juntar(antes, [{"ano": 2027, "propostas": 5}]) == [{"ano": 2027, "propostas": 5}, {"ano": 2026, "propostas": 2}]
