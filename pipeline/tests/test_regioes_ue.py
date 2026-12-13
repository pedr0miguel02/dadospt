import json

import httpx
import pytest

from pipeline import regioes_ue
from pipeline.rede import Cliente


def _doc(geos: list[str], anos: list[str], valores: dict, sinais: dict | None = None) -> dict:
    return {
        "id": ["freq", "unit", "geo", "time"], "size": [1, 1, len(geos), len(anos)],
        "dimension": {
            "freq": {"category": {"index": {"A": 0}}}, "unit": {"category": {"index": {"PC": 0}}},
            "geo": {"category": {"index": {g: i for i, g in enumerate(geos)}, "label": {g: f"Nome {g}" for g in geos}}},
            "time": {"category": {"index": {a: j for j, a in enumerate(anos)}}},
        },
        "value": valores, "status": sinais or {},
    }


def test_escolhe_o_ultimo_ano_com_regioes_suficientes(monkeypatch):
    monkeypatch.setattr(regioes_ue, "MIN_REGIOES", 3)
    monkeypatch.setattr(regioes_ue, "MIN_PORTUGAL", 1)
    geos = ["PT11", "ES11", "DE11", "NO01", "PTZZ"]
    anos = ["2023", "2024"]
    # índice = posição da região * 2 + posição do ano
    regional = _doc(geos, anos, {"0": 70, "1": 71, "2": 80, "4": 120, "5": 121, "6": 150, "7": 151, "8": 5, "9": 6}, {"3": "e", "1": "p"})
    nacional = _doc(["EU27_2020", "PT"], anos, {"0": 100, "1": 100, "2": 80, "3": 82}, {"3": "e"})

    def tratar(req: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=regional if req.url.params.get("geoLevel") == "nuts2" else nacional)

    cliente = Cliente(transporte=httpx.MockTransport(tratar))
    x = regioes_ue.indicador(cliente, "desemprego", 2018)
    # 2024 só tem duas regiões da UE (a espanhola não tem valor); 2023 tem três (a norueguesa e a PTZZ não contam)
    assert x["ano"] == "2023"
    assert x["regioes"] == [["DE11", 120.0], ["ES11", 80.0], ["PT11", 70.0]]
    assert x["ue"] == 100.0 and x["portugal"] == 80.0


def test_recusa_filtros_que_deixam_varias_categorias():
    doc = _doc(["PT11"], ["2024"], {"0": 1})
    doc["size"][1] = 2
    with pytest.raises(RuntimeError, match="dimensão unit"):
        regioes_ue._valores(doc)


def test_valores_estimados_ficam_de_fora_e_os_provisorios_ficam_marcados():
    doc = _doc(["PT11", "ES11"], ["2024"], {"0": 70, "1": 80}, {"0": "p", "1": "e"})
    assert regioes_ue._valores(doc) == {"2024": {"PT11": (70.0, "p")}}
