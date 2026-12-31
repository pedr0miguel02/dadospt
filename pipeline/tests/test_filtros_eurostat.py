"""Os filtros do Eurostat: a média da União Europeia em cada categoria. Os valores são fictícios."""

from pipeline.filtros_eurostat import com_media_ue


def _tabela(valores: dict) -> dict:
    cat = lambda *c: {"category": {"index": {x: i for i, x in enumerate(c)}}}  # noqa: E731
    return {"id": ["freq", "nrg_cons", "tax", "geo", "time"], "size": [1, 3, 2, 1, 2], "value": valores,
            "dimension": {"freq": cat("S"), "nrg_cons": cat("BAIXO", "MEDIO", "ALTO"), "tax": cat("X_TAX", "I_TAX"), "geo": cat("EU27_2020"), "time": cat("2025-S2", "2026-S1")}}


def test_media_ue_em_cada_categoria_no_mesmo_periodo():
    dims = [{"id": "nrg_cons", "categorias": [["MEDIO", "Médio"], ["BAIXO", "Baixo"], ["ALTO", "Alto"]], "periodo": "2026-S1", "valores": [1, 2, 3]},
            {"id": "tax", "categorias": [["I_TAX", "Com impostos"], ["X_TAX", "Sem impostos"]], "periodo": "2025-S2", "valores": [1, 2]}]
    # posição = escalão × 4 + impostos × 2 + período
    com_media_ue(_tabela({"7": 0.28, "3": 0.49, "11": 0.24, "6": 0.29, "4": 0.2}), dims, {"unit": "KWH", "nrg_cons": "MEDIO", "tax": "I_TAX"})
    assert dims[0]["ue"] == [0.28, 0.49, 0.24]
    assert dims[1]["ue"] == [0.29, 0.2]


def test_sem_valor_da_ue_na_categoria_da_pagina_nao_ha_comparacao():
    dims = [{"id": "nrg_cons", "categorias": [["MEDIO", "Médio"], ["BAIXO", "Baixo"]], "periodo": "2026-S1", "valores": [1, 2]}]
    com_media_ue(_tabela({"3": 0.49}), dims, {})
    assert "ue" not in dims[0]
