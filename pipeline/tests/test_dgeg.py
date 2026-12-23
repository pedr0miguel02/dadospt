"""Minas e centrais da DGEG: os nomes de pessoas não passam, as substâncias separam-se e os dados guardados batem certo."""

import json

import pytest

from pipeline import dgeg as g


def test_so_passam_nomes_de_entidades():
    assert g.entidade("FELMICA - MINERAIS INDUSTRIAIS, SA") and g.entidade("ASSOCIAÇÃO DE BENEFICIÁRIOS DO CAIA") and g.entidade("E.B. - ELECTRICIDADE DA BEIRA LD")
    assert g.entidade("ANTÓNIO MOREIRA EXEMPLO") is None and g.entidade("HERDEIROS DE FULANO, LDA") is None and g.entidade(None) is None
    assert g.nome_lugar("FULANA DE TAL EXEMPLO", "FULANA DE TAL EXEMPLO") is None and g.nome_lugar("PEDREIRA FULANA EXEMPLO", "FULANA DE TAL EXEMPLO") is None
    assert g.nome_lugar("COVAS", "FULANA DE TAL EXEMPLO") == "COVAS" and g.nome_lugar("MARL", "MARL ENERGIA, SA") == "MARL"


def test_titulos_e_substancias():
    assert g.titulo("BOUÇA DO  CARVALHAL II") == "Bouça do Carvalhal II" and g.titulo("VILA") == "Vila" and g.titulo("SÃO DOMINGOS E OUTROS") == "São Domingos e Outros"
    assert g.minerais("Feldspato, Lítio, Quartzo, minerais associados") == ["Feldspato", "Lítio", "Quartzo"]
    assert g.minerais("Argilas especiais (caulino)") == ["Argilas especiais", "Caulino"] and g.minerais("Ouro e metais associados") == ["Ouro"]
    assert g.minerais("Argilas especiais (Caulino e outras Argilas Refratárias), Areias Siliciosas") == ["Argilas especiais", "Caulino", "Areias siliciosas"] and g.minerais(None) == []


def test_concelhos():
    assert g.concelhos("Penela; Condeixa-A-Nova") == "Penela, Condeixa-a-Nova" and g.concelhos("Azambuja e Cartaxo ") == "Azambuja, Cartaxo" and g.concelhos(None) is None


def test_anos():
    assert g.ano(1452556800000) == 2016 and g.ano(None) is None and g.ano(96000000000000) is None      # o serviço traz o ano 5013


def test_dados_guardados():
    m, c = (json.loads(f.read_text(encoding="utf-8")) for f in (g.MINAS, g.CENTRAIS))
    g.conferir(m, c)
    for q in [*(t["q"] for t in m["titulos"]), *(p[6] for p in m["pedreiras"]), *(x["q"] for x in c["centrais"])]:
        assert q is None or g.entidade(q) == q
    assert any("Lítio" in t["s"] for t in m["titulos"])
    m["pedreiras"][0][0] = 5.0
    with pytest.raises(ValueError, match="fora de Portugal"):
        g.conferir(m, c)
