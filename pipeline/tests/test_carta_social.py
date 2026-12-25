"""Creches e lares: a resposta comprimida do painel da Carta Social, a montagem por concelho e as taxas que não batem certo."""

import json

import pytest

from pipeline import carta_social as cs


def test_abre_a_resposta_do_painel():
    dm = [
        {"S": [{"N": "G0", "T": 1, "DN": "D0"}, {"N": "G1", "T": 4}, {"N": "G2", "T": 3}], "C": [0, 2024, 85.5]},
        {"C": [2023], "R": 0b101},  # repete o nome e a taxa
        {"C": [1, 2024], "Ø": 0b100},  # sem taxa
    ]
    r = {"results": [{"result": {"data": {"dsr": {"DS": [{"IC": True, "PH": [{"DM0": dm}], "ValueDicts": {"D0": ["Águeda", "Mourão"]}}]}}}}]}
    assert cs.linhas(r) == [["Águeda", 2024, 85.5], ["Águeda", 2023, 85.5], ["Mourão", 2024, None]]
    r["results"][0]["result"]["data"]["dsr"]["DS"][0]["IC"] = False
    with pytest.raises(ValueError):
        cs.linhas(r)


def test_taxas_que_nao_batem_certo_saem():
    # Dois concelhos com 1000 pessoas cada um; em 2023 a taxa vem calculada sobre o dobro da população
    valores = {"0101": {t: [[1, 100, 90, 10.0, 90.0], [1, 100, 90, 5.0, 90.0]] for t in cs.COM_TAXA}, "0102": {t: [[1, 200, 90, 20.0, 45.0], [1, 200, 90, 10.0, 45.0]] for t in cs.COM_TAXA}}
    rede = {t: [{"total": [2, 300, 180, 0]}] * 2 for t in cs.COM_TAXA}
    pais = {t: [[15.0, 60.0]] * 2 for t in cs.COM_TAXA}
    assert cs.taxas_erradas([2022, 2023], valores, rede, pais) == {t: [2023] for t in cs.COM_TAXA}
    assert valores["0101"]["lar"][0][3] == 10.0 and valores["0101"]["lar"][1][3] is None


def test_ficheiro_guardado():
    d = json.loads(cs.SAIDA.read_text(encoding="utf-8"))
    cs.conferir(d)
    assert d["sem_taxa"] == {"lar": [2023]}
    # Mourão é o único concelho do continente sem creche
    assert [d["nomes"][c] for c, v in d["concelhos"].items() if not v["creche"][-1][1]] == ["Mourão"]
