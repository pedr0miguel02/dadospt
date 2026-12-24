"""Praias com Bandeira Azul. Os valores são fictícios."""

import pytest

from pipeline import praias as p


def resposta(*extra):
    base = [{"attributes": {"Denominação": "Praia A", "Tipo": "Praia costeira", "DICO": 805, "Latitude": 37.1, "Longitude": -8.5}},
            {"attributes": {"Denominação": "Praia B", "Tipo": "Praia interior", "DICO": "1401", "Latitude": 39.5, "Longitude": -8.2}}]
    return {"features": (base + list(extra)) * 60}


def test_le_as_praias_com_o_codigo_do_concelho():
    praias = p.ler(resposta())
    assert praias[0] == {"nome": "Praia A", "tipo": "costeira", "concelho": "0805", "lat": 37.1, "lon": -8.5}
    assert {x["tipo"] for x in praias} == {"costeira", "interior"}


@pytest.mark.parametrize("ruim", [
    {"Denominação": "X", "Tipo": "Praia costeira", "DICO": "9999", "Latitude": 37.1, "Longitude": -8.5},
    {"Denominação": "X", "Tipo": "Piscina", "DICO": "0805", "Latitude": 37.1, "Longitude": -8.5},
    {"Denominação": "X", "Tipo": "Praia costeira", "DICO": "0805", "Latitude": 32.6, "Longitude": -16.9},
])
def test_recusa_praias_estranhas(ruim):
    with pytest.raises(p.RespostaInvalida):
        p.ler(resposta({"attributes": ruim}))


def test_recusa_respostas_cortadas():
    r = resposta()
    r["exceededTransferLimit"] = True
    with pytest.raises(p.RespostaInvalida):
        p.ler(r)
