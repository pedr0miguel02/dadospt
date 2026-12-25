import json
from pathlib import Path

import pytest

from pipeline import emprego_publico as e

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "emprego-publico.json"


def test_ligacao_mais_recente():
    html = '<a href="https://www.dgaep.gov.pt/upload//DIOEP/2026/SIEP2T/DGAEP-DIOEP_SIEP_2026_T2_20260814.xlsx">x</a><a href="https://www.dgaep.gov.pt/upload//DIOEP/2026/SIEP3T/DGAEP-DIOEP_SIEP_2026_T3_20261116.xlsx">x</a>'
    assert e.ligacao(html).endswith("/upload/DIOEP/2026/SIEP3T/DGAEP-DIOEP_SIEP_2026_T3_20261116.xlsx")
    with pytest.raises(ValueError, match="ligação"):
        e.ligacao("<p>nada</p>")


def test_colunas_param_no_bloco_seguinte():
    meses = ["31 dez", "31 mar", "30 jun", "30 set"] * 3
    linhas = [[None, None, 2011.0, 2012.0, *[None] * 3, 2013.0], [None, "x", *meses[:9], "31 dez", "31 mar"]]
    # A repetição do primeiro mês com um ano que já passou é o começo de outro bloco do quadro
    linhas[0] += [None] * 3 + [2011.0, 2012.0]
    assert list(e.colunas(linhas, e.MES).values()) == ["2011-12", "2012-03", "2012-06", "2012-09", "2012-12", "2013-03", "2013-06", "2013-09", "2013-12"]


def test_dados_guardados():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    e.conferir(d)
    assert d["subsetores"]["total"][0] == 727701 and d["trimestres"][0] == "2011-12"
    assert {c["familia"] for c in d["carreiras"]} == {"servicos", "educacao", "saude", "seguranca", "direcao", "justica"}
    with pytest.raises(ValueError, match="total"):
        e.conferir({**d, "subsetores": {**d["subsetores"], "local": [0] * len(d["trimestres"])}})
