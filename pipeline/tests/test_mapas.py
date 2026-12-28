from pipeline.mapas import codigo, regiao_autonoma, versao


def test_codigo_concelho():
    assert codigo("1111601", "concelho") == "1601"     # Arcos de Valdevez (NUTS 2024)
    assert codigo("0101", "concelho") == "0101"        # só o código do município
    assert codigo("111", "concelho") is None
    assert codigo("PT", "concelho") is None


def test_codigo_nuts():
    assert codigo("11A", "nuts3") == "11A"
    assert codigo("1A", "nuts2") == "1A"
    assert codigo("PT", "nuts2") is None
    assert codigo("1111601", "nuts3") is None


def test_versao_e_regioes_autonomas():
    assert versao({"11", "1A", "1D", "20"}, "nuts2") == "2024"
    assert versao({"11", "16", "17", "30"}, "nuts2") == "2013"
    assert versao({"1601"}, "concelho") is None
    assert regiao_autonoma("3101", "concelho") and regiao_autonoma("4201", "concelho")
    assert not regiao_autonoma("1601", "concelho")
    assert regiao_autonoma("200", "nuts3") and not regiao_autonoma("1A0", "nuts3")


def test_versoes_anteriores_por_concelho(monkeypatch):
    """A versão atual vale nos anos que tem; das anteriores só entram os anos que faltam,
    e um ano incompleto na versão atual vai buscar a anterior. Valores fictícios."""
    from pipeline import mapas
    from pipeline.adapters import Linha, Tabela
    from tests.conftest import definicao

    respostas = {
        "NOVA": [("2022", "1110101", 5.0), ("2022", "1110102", 6.0), ("2021", "1110101", 4.0)],
        "VELHA": [("2021", "1160101", 3.0), ("2021", "1160102", 3.5), ("2020", "1160101", 2.0),
                  ("2020", "1160102", 2.5), ("2022", "1160101", 9.0), ("2022", "1160102", 9.0)],
    }

    def adaptador(cliente, params, contexto):
        return Tabela(linhas=[Linha(dimensoes={"geocod": g}, periodo_bruto=p, valor=v)
                              for p, g, v in respostas[params["varcd"]]])

    monkeypatch.setattr(mapas, "obter_adaptador", lambda nome: adaptador)
    d = definicao(frequencia="anual", mapa={
        "varcd": "NOVA", "nivel": "concelho", "citacao": "Fonte de teste", "cobertura": 0.006,
        "anteriores": [{"varcd": "VELHA"}],
    })
    r = mapas.por_area(d, None, None)
    assert r["periodos"] == ["2020", "2021", "2022"]
    assert r["valores"]["2022"] == {"0101": 5.0, "0102": 6.0}      # a versão atual
    assert r["valores"]["2021"] == {"0101": 3.0, "0102": 3.5}      # incompleto na atual
    assert r["valores"]["2020"]["0101"] == 2.0


def test_versoes_anteriores_so_por_concelho():
    import pytest
    from pipeline import mapas
    from tests.conftest import definicao

    d = definicao(frequencia="anual", mapa={
        "varcd": "X", "nivel": "nuts3", "citacao": "Fonte de teste", "anteriores": [{"varcd": "Y"}],
    })
    with pytest.raises(ValueError):
        mapas.por_area(d, None, None)


def test_regioes_de_um_mapa_por_concelho_e_renovacao_pelo_catalogo(monkeypatch, tmp_path):
    """Um mapa por concelho dá também o das regiões NUTS III (no mesmo indicador do INE); o ficheiro
    é refeito quando o catálogo do INE diz que o indicador foi atualizado. Valores fictícios."""
    import json

    from pipeline import mapas
    from pipeline.adapters import Linha, Tabela
    from tests.conftest import definicao

    pedidos = []

    def adaptador(cliente, params, contexto):
        pedidos.append(params["varcd"])
        return Tabela(linhas=[Linha(dimensoes={"geocod": g}, periodo_bruto="2024", valor=v)
                              for g, v in [("PT", 10.0), ("1110101", 4.0), ("1110102", 6.0), ("191", 4.0), ("1D1", 6.0)]])

    monkeypatch.setattr(mapas, "obter_adaptador", lambda nome: adaptador)
    monkeypatch.setitem(mapas.ESPERADOS, ("nuts3", "2024"), 2)
    d = definicao(frequencia="anual", mapa={"varcd": "0000001", "nivel": "concelho", "citacao": "Fonte de teste", "cobertura": 0.006})
    catalogo = tmp_path / "catalogo"
    catalogo.mkdir()
    (catalogo / "ine-indicadores.json").write_text(json.dumps({"indicadores": [["0000001", "X", 0, 0, 6, "S7A2024", "2026-06-01"]]}), encoding="utf-8")
    dados = tmp_path / "data"

    alterados = mapas.atualizar([d], set(), dados, catalogo, None)
    assert sorted(alterados) == [f"data/mapas/{d.id}.json", f"data/mapas/{d.id}.regioes.json"]
    r = json.loads((dados / "mapas" / f"{d.id}.regioes.json").read_text(encoding="utf-8"))
    assert r["id"] == f"{d.id}.regioes" and r["nivel"] == "nuts3" and r["valores"]["2024"] == {"191": 4.0, "1D1": 6.0}
    assert r["atualizado_catalogo"] == "2026-06-01"

    # Sem atualização no INE e sem verificação nesta execução: nada a pedir
    pedidos.clear()
    assert mapas.atualizar([d], set(), dados, catalogo, None) == [] and pedidos == []
    # O INE atualizou o indicador: refaz-se, mesmo sem o valor nacional ter mudado
    (catalogo / "ine-indicadores.json").write_text(json.dumps({"indicadores": [["0000001", "X", 0, 0, 6, "S7A2024", "2026-12-01"]]}), encoding="utf-8")
    assert f"data/mapas/{d.id}.json" in mapas.atualizar([d], set(), dados, catalogo, None)


def test_residencia_ignorada_e_estrangeiro_nao_sao_concelhos():
    from pipeline.mapas import codigo

    assert codigo("0000", "concelho") is None and codigo("9999", "concelho") is None
    assert codigo("16D0101", "concelho") == "0101" and codigo("3003103", "concelho") == "3103" and codigo("2004301", "concelho") == "4301"
