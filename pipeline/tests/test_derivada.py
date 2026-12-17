"""Séries derivadas: só se juntam versões da mesma série oficial (encadear)."""

import pytest

from pipeline.adapters import Contexto, RespostaInesperada, derivada, selecionar
from pipeline.modelos import FicheiroSerie, Observacao
from pipeline.rede import PedidoInvalido
from tests.conftest import definicao


def _ficheiro(sid, pares, freq):
    f = FicheiroSerie.novo(definicao(id=sid, frequencia=freq))
    f.observacoes = [Observacao(periodo=p, valor=v, provisorio=prov) for p, v, prov in pares]
    return f


def test_metodo_desconhecido(tmp_path):
    with pytest.raises(PedidoInvalido):
        derivada.obter(None, {"metodo": "razao", "a": "x", "b": "y"}, Contexto(pasta_catalogo=tmp_path, series={}))


def _ctx_series(tmp_path, **series):
    return Contexto(pasta_catalogo=tmp_path, series={k: _ficheiro(k, v, "mensal") for k, v in series.items()})


def test_encadear_junta_versoes_que_coincidem(tmp_path):
    antiga = [("2022-12", 10.0, False), ("2023-01", 11.0, False)]
    nova = [("2023-01", 11.0, False), ("2023-02", 12.0, True)]
    t = derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"]}, _ctx_series(tmp_path, a=antiga, n=nova))
    obs = selecionar(t, {}, "mensal")
    assert [(o.periodo, o.valor, o.provisorio) for o in obs] == [("2022-12", 10.0, False), ("2023-01", 11.0, False), ("2023-02", 12.0, True)]


def test_encadear_recusa_versoes_diferentes(tmp_path):
    antiga = [("2023-01", 11.0, False)]
    nova = [("2023-01", 15.0, False)]
    with pytest.raises(RespostaInesperada, match="não coincidem"):
        derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"]}, _ctx_series(tmp_path, a=antiga, n=nova))


def test_encadear_com_quebra_marca_o_primeiro_periodo_novo(tmp_path):
    antiga = [("2026-05", 1.66, False), ("2026-06", 1.67, False)]
    nova = [("2026-07", 1.38, False), ("2026-08", 1.36, False)]
    with pytest.raises(RespostaInesperada, match="sem períodos em comum|não tem períodos em comum"):
        derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"]}, _ctx_series(tmp_path, a=antiga, n=nova))
    t = derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"], "quebra": True}, _ctx_series(tmp_path, a=antiga, n=nova))
    obs = selecionar(t, {}, "mensal")
    assert [o.periodo for o in obs if o.quebra] == ["2026-07"]
    assert "quebra" not in obs[0].model_dump(mode="json")  # só se grava quando há quebra
    assert obs[2].model_dump(mode="json")["quebra"] is True


def test_encadear_contiguas_sem_quebra(tmp_path):
    t = derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"], "contiguas": True},
                       _ctx_series(tmp_path, a=[("2025-12", 9.0, False)], n=[("2026-01", 8.0, True)]))
    assert not any(o.quebra for o in selecionar(t, {}, "mensal"))




def _anual(tmp_path, **series):
    return Contexto(pasta_catalogo=tmp_path, series={k: _ficheiro(k, v, "anual") for k, v in series.items()})


def test_juncao_revista_aceita_revisao_dos_ultimos_anos(tmp_path):
    a = [("2015", 952.0, False), ("2018", 1111.0, False), ("2021", 1328.0, False)]
    n = [("2018", 1111.0, False), ("2021", 1309.0, False), ("2022", 1421.0, False)]
    with pytest.raises(RespostaInesperada, match="não coincidem"):
        derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"]}, _anual(tmp_path, a=a, n=n))
    t = derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"], "juncoes": {"n": "revista"}}, _anual(tmp_path, a=a, n=n))
    obs = selecionar(t, {}, "anual")
    assert [(o.periodo, o.valor) for o in obs] == [("2015", 952.0), ("2018", 1111.0), ("2021", 1309.0), ("2022", 1421.0)]
    assert not any(o.quebra for o in obs)


def test_juncao_revista_recusa_se_o_primeiro_ano_comum_difere(tmp_path):
    a = [("2017", 7.5, False), ("2018", 8.0, False)]
    n = [("2017", 7.7, False), ("2018", 8.0, False)]
    with pytest.raises(RespostaInesperada, match="primeiro período em comum"):
        derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"], "juncoes": {"n": "revista"}}, _anual(tmp_path, a=a, n=n))


def test_juncao_quebra_corta_a_antiga_e_marca_a_nova(tmp_path):
    a = [("2019", 8.1, False), ("2020", 4.4, False), ("2021", 5.7, False), ("2022", 8.6, False)]
    n = [("2021", 5.5, False), ("2022", 7.6, False)]
    t = derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"], "juncoes": {"n": "quebra"}}, _anual(tmp_path, a=a, n=n))
    obs = selecionar(t, {}, "anual")
    assert [(o.periodo, o.valor, bool(o.quebra)) for o in obs] == [
        ("2019", 8.1, False), ("2020", 4.4, False), ("2021", 5.5, True), ("2022", 7.6, False)]


def test_juncao_contigua_por_versao(tmp_path):
    a = [("2009", 11.5, False)]
    m = [("2011", 11.4, False), ("2012", 11.6, False)]
    n = [("2012", 11.6, False), ("2013", 11.4, False)]
    t = derivada.obter(None, {"metodo": "encadear", "series": ["a", "m", "n"], "juncoes": {"m": "contigua"}}, _anual(tmp_path, a=a, m=m, n=n))
    assert [o.periodo for o in selecionar(t, {}, "anual")] == ["2009", "2011", "2012", "2013"]
    with pytest.raises(RespostaInesperada, match="contígua"):
        derivada.obter(None, {"metodo": "encadear", "series": ["a", "m"], "juncoes": {"m": "contigua"}},
                       _anual(tmp_path, a=a, m=[("2008", 11.0, False), ("2011", 11.4, False)]))


def test_juncao_desconhecida(tmp_path):
    with pytest.raises(PedidoInvalido):
        derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"], "juncoes": {"n": "colar"}}, _anual(tmp_path, a=[], n=[]))


def test_encadear_usa_a_data_de_publicacao_da_versao_mais_recente(tmp_path):
    ctx = _ctx_series(tmp_path, a=[("2023-01", 11.0, False)], n=[("2023-01", 11.0, False), ("2023-02", 12.0, False)])
    ctx.series["a"].datas.publicado_pela_fonte = "2023-02-10"
    ctx.series["n"].datas.publicado_pela_fonte = "2023-03-15"
    t = derivada.obter(None, {"metodo": "encadear", "series": ["a", "n"]}, ctx)
    assert t.atualizado_em == "2023-03-15"
