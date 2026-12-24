import json
from pathlib import Path

import pytest

from pipeline import cinema

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "cinema.json"


def test_meses_e_regioes():
    assert cinema.mes("Janeiro de 2023") == "2023-01" and cinema.mes("Março de 2026") == "2026-03" and cinema.mes("2023") is None
    assert [cinema.regiao({"geocod": g}) for g in ("PT", "11", "11A", "1", "200")] == ["PT", None, "11A", None, "200"]


def test_quadro_alinha_pelos_periodos():
    d = {"2024": [{"geocod": "PT", "valor": "2"}], "2023": [{"geocod": "PT", "valor": "1"}, {"geocod": "11A", "ind_string": "x"}]}
    assert cinema.quadro(d, ["2023", "2024", "2025"], cinema.regiao) == {"PT": [1.0, 2.0, None], "11A": [None, None, None]}


def test_dados_guardados():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    cinema.conferir(d)
    # Portugal está dentro da União Europeia no quadro das origens
    o = d["origem"]["espectadores"]
    assert all(p <= u for p, u in zip(o["PT"], o["2"], strict=True))
    with pytest.raises(ValueError, match="regiões"):
        cinema.conferir({**d, "regioes": {**d["regioes"], "espectadores": {**d["regioes"]["espectadores"], "PT": [0] * 5}}})
