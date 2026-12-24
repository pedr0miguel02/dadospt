"""Os medicamentos: um ano de grupos que não soma o total fica de fora, os hospitais atrasados ficam sem valor, as reações somam."""

import json

import pytest

from pipeline import medicamentos as m

REG = ["Norte", "Centro", "Lisboa", "Alentejo", "Algarve"]


def linhas(mes, **campos):
    return [{"tempo": mes, "regiao": r, **campos} for r in REG]


def exemplo(grupo_2012=100.0, hospitais_2012=5):
    f = [x for a in (2011, 2012) for x in linhas(f"{a}-01", encargos_sns_ambulatorio=100.0, encargos_utentes_ambulatorio=50.0)]
    h = linhas("2011-01", encargos_sns_hospitalar=80.0) + linhas("2012-01", encargos_sns_hospitalar=90.0)[:hospitais_2012]
    g = linhas("2011-01", grupo_terapeutico="Sangue", encargos_sns_ambulatorio=100.0) + linhas("2012-01", grupo_terapeutico="Sangue ", encargos_sns_ambulatorio=grupo_2012)
    ge = [x for a in (2011, 2012) for x in linhas(f"{a}-01", unidades_dispensadas_ambulatorio=100, unidades_dispensadas_genericos=40)]
    p = linhas("2011-01", valor_pvp_ambulatorio=100.0, n_o_de_embalagens_ambulatorio=10, valor_pvp_genericos=20.0, n_o_de_embalagens_genericos=4)
    return m.montar(f, h, g, ge, p)


def test_somas_por_mes_e_ano():
    d = exemplo()
    assert d["farmaciasSns"] == [500, 500] and d["hospitais"] == [400, 450] and d["grupos"] == {"anos": ["2011", "2012"], "meses": [1, 1], "fora": [], "valores": {"Sangue": [500, 500]}}
    assert d["genericos"]["quota"]["Lisboa e Vale do Tejo"] == [40.0, 40.0] and d["precos"]["medio"] == [10.0] and d["precos"]["generico"] == [5.0]


def test_ano_de_grupos_que_nao_soma_fica_de_fora():
    d = exemplo(grupo_2012=12.0)
    assert d["grupos"]["anos"] == ["2011"] and d["grupos"]["fora"] == ["2012"]


def test_mes_com_regioes_em_falta_nos_hospitais_fica_sem_valor():
    assert exemplo(hospitais_2012=3)["hospitais"] == [400, None]


def test_dados_guardados():
    d = json.loads(m.SAIDA.read_text(encoding="utf-8"))
    m.conferir(d)
    assert d["grupos"]["fora"] == ["2019"] and "2019" not in d["grupos"]["anos"]
    d["reacoes"]["2021"][1] += 1
    with pytest.raises(ValueError, match="2021"):
        m.conferir(d)
