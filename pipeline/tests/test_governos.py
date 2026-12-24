import pytest

from pipeline.governos import juntar, limpar_cargo, montar, primeiro_ministro


def test_cargos():
    assert limpar_cargo("Ministro Ministro Adjunto", "M") == "Ministro Adjunto"
    assert limpar_cargo("Ministro Adjunto Ministro Adjunto e da Economia", "M") == "Ministro Adjunto e da Economia"
    assert limpar_cargo("Secretário de Estado e da Mobilidade", "M") == "Secretário de Estado Adjunto e da Mobilidade"
    assert limpar_cargo("Secretário de Estado dos Assuntos Europeus", "F") == "Secretária de Estado dos Assuntos Europeus"
    assert limpar_cargo("Secretário de Estado Adjunto e da Saúde", "F") == "Secretária de Estado Adjunta e da Saúde"
    assert limpar_cargo("Secretária de Estado para Integração e as Migrações", "F") == "Secretária de Estado para a Integração e as Migrações"
    assert limpar_cargo("Ministro de Estado e das Finanças", "M") == "Ministro de Estado e das Finanças"


def _m(nome, cargo, i, f, tipo="se"):
    return {"nome": nome, "cargo": cargo, "inicio": i, "fim": f, "tipo": tipo, "area": "x", "sexo": "F", "url": ""}


def test_junta_periodos_seguidos():
    l = juntar([_m("A", "c", "2018-10-17", "2019-10-26"), _m("A", "c", "2015-11-26", "2018-10-15"), _m("A", "d", "2019-10-26", None), _m("B", "c", "2020-01-01", None)])
    assert [(m["nome"], m["cargo"], m["inicio"], m["fim"]) for m in l] == [("A", "c", "2015-11-26", "2019-10-26"), ("A", "d", "2019-10-26", None), ("B", "c", "2020-01-01", None)]


def test_datas_fora_do_governo():
    membros = [_m("PM", "Primeiro-Ministro", "2020-01-01", "2022-01-01", "pm")] + [_m(f"M{i}", f"m{i}", "2020-01-01", "2022-01-01", "ministro") for i in range(12)] + [_m(f"S{i}", f"s{i}", "2020-01-01", "2022-01-01") for i in range(25)]
    assert len(montar("gc99", "Teste", "2020-01-01", "2022-01-01", membros)["membros"]) == 38
    with pytest.raises(ValueError):
        montar("gc99", "Teste", "2020-01-01", "2021-01-01", membros)


def test_primeiro_ministro():
    d = {"props": {"pageProps": {"layoutData": {"sitecore": {"route": {"fields": {"Official": {"fields": {"FullName": {"value": "Ana "}, "Sex": {"name": "Female"}}}}}}}}}}
    assert primeiro_ministro(d) == ("Ana", "F")
    # A página do Governo em funções traz o nome no bloco de pesquisa
    oficial = {"fields": {"FullName": {"value": "Rui"}, "Sex": {"name": "Male"}}}
    bloco = {"SearchResultsByOfficials": {"total": 1, "values": [{"name": "primeiro-ministro", "official": {"jsonValue": oficial}}]}}
    assert primeiro_ministro({"props": {"pageProps": {"layoutData": {"sitecore": {"route": {"fields": {}, "bloco": bloco}}}}}}) == ("Rui", "M")
    with pytest.raises(ValueError):
        primeiro_ministro({})
