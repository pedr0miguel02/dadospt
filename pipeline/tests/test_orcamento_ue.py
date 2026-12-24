"""O orçamento da União Europeia, país a país."""
import pytest

from pipeline import orcamento_ue as o


def folha(ajuste=0.0):
    paises = list(o.UE)
    cab = ["2025\n (EUR million)", None, "Total", *[f"{c}*" if c == "LU" else c for c in paises]]
    n = len(paises)
    return [
        cab,
        ["1.", "Single Market", 0, *[10.0] * n], ["1.0.1", "Cluster", 0, *[10.0] * n], ["2.", "Cohesion", 0, *[90.0 + ajuste] * n],
        ["TOTAL EXPENDITURE", None, 0, *[100.0] * n],
        [None, "NextGenerationEU \n(EUR million)", "Total", *paises], ["2.", "Cohesion", 0, *[30.0] * n], ["TOTAL NGEU", None, 0, *[30.0] * n],
        [None, "REVENUE\n (in EUR million)", None, *paises], [None, "Customs duties", 0, *[5.0] * n], [None, "Own resources based on VAT", 0, *[15.0] * n],
        [None, "Own resources based on GNI ", 0, *[40.0] * n], [None, "TOTAL Own resources", 0, *[63.0] * n], [None, "Gross National Income (GNI), EUR million****", None, *[9000.0] * n],
    ]


def test_ler_um_ano():
    r = o.verificar(2025, o.ler_folha(folha(), 2025))
    assert len(r) == 27
    # As áreas são as do orçamento, e não as do NextGenerationEU, que vêm a seguir com os mesmos números
    assert r["PT"] == {"r": 100.0, "p": 63.0, "y": 9000.0, "n": 30.0, "a": {"mercado": 10.0, "coesao": 90.0}, "c": {"alfandega": 5.0, "iva": 15.0, "rnb": 40.0, "ajustes": 3.0}}


def test_areas_que_nao_somam_o_total_param_a_recolha():
    with pytest.raises(ValueError):
        o.verificar(2025, o.ler_folha(folha(50.0), 2025))
