"""Os ensaios clínicos do Infarmed: os anos das colunas, os quadros lado a lado, as folhas da página e os dados guardados."""

import json

import pytest

from pipeline import ensaios as e


def test_anos_das_colunas():
    assert e.coluna(2025.0) == (2025, 4) and e.coluna("2022 *") == (2022, 4) and e.coluna("2015\n") == (2015, 4)
    assert e.coluna("∑3T 2026") == (2026, 3) and e.coluna("2S 2005") is None and e.coluna("1º Trimestre 2016") is None and e.coluna(36.4) is None


def test_quadros_param_na_nota_e_ignoram_as_percentagens_ao_lado():
    q = e.quadros([
        ["Classificação ATC", "2S 2005", 2006.0, "2007 *", "", 2006.0, 2007.0],
        ["Antineoplásicos (L)", 18.0, 49.0, 36.0, "", 32.1, 27.3],
        ["* Vários (V)", 0.0, "-", 1.0],
        ["Nota: qualquer coisa", 5.0, 6.0, 7.0],
        ["Isto já não é do quadro", 1.0, 2.0, 3.0],
    ])
    assert q == {"Classificação ATC": {"Antineoplásicos (L)": {2006: 49.0, 2007: 36.0}, "Vários (V)": {2007: 1.0}}}


def test_folhas_da_pagina():
    a = lambda n, t: f'<a class="x" href="https://www.infarmed.pt/documents/1/{n}">{t}</a>'  # noqa: E731
    p = a(1, "<b>Evolução anual</b> 2025 a 3T 2026") + a(9, "Indicadores UIC 2026") + a(2, "Evolução anual 2023 a 2024") + a(3, "Evolução anual (2005 a 2022)")
    assert [u[-1] for u in e.ligacoes(p)] == ["1", "2", "3"]
    with pytest.raises(ValueError):
        e.ligacoes(a(1, "Evolução anual 2025"))


def test_dados_guardados():
    d = json.loads(e.SAIDA.read_text(encoding="utf-8"))
    e.conferir(d)
    x = d["porAno"]["2022"]
    assert x["submetidos"] == 230 and x["fases"] == [38, 55, 128, 9] and x["autorizados"] == 152 and x["dias"] == 87
    assert d["porAno"]["2024"]["dias"] == 101 and d["porAno"]["2024"]["paises"] == [34, 170]
    x["fases"][0] += 5
    with pytest.raises(ValueError, match="2022"):
        e.conferir(d)
