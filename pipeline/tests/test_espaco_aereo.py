"""Voos por dia nas regiões de informação de voo portuguesas (EUROCONTROL)."""
import json
from datetime import date, timedelta
from pathlib import Path

import pytest

from pipeline import espaco_aereo as e

CAB = ["YEAR", "FLT_DATE", "ENTITY_NAME", "ENTITY_TYPE", "FLT_ERT_1", "DLY_ERT_1"]
BOM = [["título"], CAB, ["2013", 41275.0, "Portugal Continental", "COUNTRY (FIR)", 1003.0, 0.0], ["2013", 41275.0, "Portugal Santa Maria", "COUNTRY (FIR)", 300.0, None],
       ["2013", 41275.0, "Portugal", "COUNTRY (FIR)", 1092.0, 0.0], ["2013", 41276.0, "Portugal Continental", "COUNTRY (FIR)", 1100.0, 0.0], ["2013", 41276.0, "Portugal Santa Maria", "COUNTRY (FIR)", 310.0, 0.0]]


def test_montar():
    assert e.montar(BOM) == {"inicio": "2013-01-01", "fim": "2013-01-02", "lisboa": [1003, 1100], "santaMaria": [300, 310]}


def test_recusa_ficheiros_com_falhas():
    with pytest.raises(ValueError, match="faltam 1 dias"):
        e.montar(BOM[:-1])
    with pytest.raises(ValueError, match="mudou de forma"):
        e.montar([["outra coisa"]])
    with pytest.raises(ValueError, match="inesperado"):
        e.montar([*BOM, BOM[-1]])


def test_dados_publicados():
    d = json.loads(e.SAIDA.read_text(encoding="utf-8"))
    n = (date.fromisoformat(d["fim"]) - date.fromisoformat(d["inicio"])).days + 1
    assert d["inicio"] == "2013-01-01" and len(d["lisboa"]) == len(d["santaMaria"]) == n
    dia = lambda s, q: d[s][(date.fromisoformat(q) - date.fromisoformat(d["inicio"])).days]  # noqa: E731
    # Valores do ficheiro de 16 de dezembro de 2026 e a paragem de abril de 2020
    assert dia("santaMaria", "2026-11-30") == 527 and dia("lisboa", "2020-04-12") < 200 < 1500 < dia("lisboa", "2019-08-03")
    assert Path(e.SAIDA).stat().st_size < 60_000 and timedelta(days=1)
