from pipeline.distritos import NOMES, distrito_do_concelho


def test_distrito_do_concelho():
    assert distrito_do_concelho("1111601") == "16"   # Arcos de Valdevez, Viana do Castelo
    assert distrito_do_concelho("1A01116") == "11"   # concelho do distrito de Lisboa
    assert distrito_do_concelho("3003101") == "30"   # Madeira
    assert distrito_do_concelho("2004201") == "20"   # Açores
    assert distrito_do_concelho("PT") is None
    assert distrito_do_concelho("11C") is None


def test_vinte_unidades():
    assert len(NOMES) == 20


def test_versoes_anteriores_soma_concelhos(monkeypatch):
    """Os anos que faltam à versão atual vêm da anterior, cada um conferido com o total
    do país dessa versão. Valores fictícios."""
    from pipeline import distritos
    from pipeline.adapters import Linha, Tabela
    from tests.conftest import definicao

    def ano(p, base, total=None):
        linhas = [Linha(dimensoes={"geocod": f"1AB{c}01"}, periodo_bruto=p, valor=base)
                  for c in NOMES if c not in ("20", "30")]
        linhas += [Linha(dimensoes={"geocod": "2004201"}, periodo_bruto=p, valor=base),
                   Linha(dimensoes={"geocod": "3003101"}, periodo_bruto=p, valor=base)]
        linhas.append(Linha(dimensoes={"geocod": "PT"}, periodo_bruto=p, valor=total if total is not None else base * 20))
        return linhas

    respostas = {"NOVA": ano("2022", 2.0), "VELHA": ano("2021", 1.0) + ano("2020", 1.0, total=99.0) + ano("2022", 7.0)}
    monkeypatch.setattr(distritos, "obter_adaptador", lambda nome: lambda c, params, ctx: Tabela(linhas=respostas[params["varcd"]]))
    d = definicao(frequencia="anual", distritos={
        "varcd": "NOVA", "metodo": "soma_concelhos", "citacao": "Fonte de teste", "anteriores": [{"varcd": "VELHA"}],
    })
    r = distritos.por_distrito(d, None, None)
    assert r["periodos"] == ["2021", "2022"]            # 2020 não confere com o total
    lisboa = next(x for x in r["distritos"] if x["codigo"] == "11")
    assert lisboa["valores"] == {"2021": 1.0, "2022": 2.0}


def test_versoes_anteriores_so_com_soma_concelhos():
    import pytest
    from pipeline import distritos
    from tests.conftest import definicao

    d = definicao(frequencia="anual", distritos={
        "varcd": "X", "metodo": "direto", "citacao": "Fonte de teste", "anteriores": [{"varcd": "Y"}],
    })
    with pytest.raises(ValueError):
        distritos.por_distrito(d, None, None)
