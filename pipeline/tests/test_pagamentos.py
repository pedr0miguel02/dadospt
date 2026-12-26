"""Os meios de pagamento do BPstat."""

import json
from pathlib import Path

import pytest

from pipeline import pagamentos as p

D = json.loads((Path(__file__).resolve().parents[2] / "data" / "temas" / "pagamentos.json").read_text(encoding="utf-8"))


def test_alinhar_enche_os_meses_que_faltam():
    a = p.alinhar({"compras.q": {"2026-01": 10.4, "2026-03": 12}, "compras.v": {"2026-01": 1.26, "2026-03": 2}, "cartoes.total": {"2025-12": 5}})
    assert a["meses"] == ["2026-01", "2026-02", "2026-03"] and a["operacoes"]["compras"] == {"q": [10, None, 12], "v": [1.3, None, 2]} and a["cartoes"] == {"anos": [2025], "total": [5]}


def test_as_parcelas_somam_o_total_das_compras():
    o, u = D["operacoes"], len(D["meses"]) - 1
    partes = sum(o[k]["q"][u] for k in ("comprasNacionais", "comprasEstrangeiros", "comprasLaFora"))
    assert partes == pytest.approx(o["compras"]["q"][u], rel=0.01)


def test_valores_conhecidos():
    i = D["meses"].index("2026-11")
    assert D["operacoes"]["compras"]["q"][i] == pytest.approx(279_158, rel=0.02) and D["operacoes"]["levantamentos"]["v"][i] == pytest.approx(2172.2, rel=0.02)
    p.conferir(D)
