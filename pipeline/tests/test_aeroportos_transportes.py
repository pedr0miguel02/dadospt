"""Os aeroportos do mapa dos transportes."""
import pytest

from pipeline import aeroportos as a

ANOS = [str(x) for x in range(2018, 2026)]


def _anual(extra=None):
    d = {c: {x: 10_000_000.0 + i for i, x in enumerate(ANOS)} for c in ("LPPT", "LPPR", "LPFR")}
    return {**d, "LPMA": {x: 5e6 for x in ANOS}, "LPBJ": {ANOS[0]: 100.0}, **(extra or {})}


def test_montar_ordena_e_deixa_de_fora_quem_ja_nao_tem_passageiros():
    mensal = {c: {"2026-01": 5.0, "2026-02": 6.0} for c in ("LPPT", "LPPR", "LPFR")}
    mensal["LPPR"].pop("2026-02")
    d = a.montar(_anual(), {"LPPT": {"2025": 200_000.0}}, {"LPPT": {"2025": 190_000.4}}, mensal)
    assert d["anos"] == list(range(2018, 2026)) and d["meses"] == ["2026-01"]
    assert [x["iata"] for x in d["aeroportos"]][-1] == "FNC" and "BYJ" not in [x["iata"] for x in d["aeroportos"]]
    lis = next(x for x in d["aeroportos"] if x["iata"] == "LIS")
    assert lis["voos"] == 200_000 and lis["carga"] == 190_000 and lis["meses"] == [5]


def test_um_ano_incompleto_nao_conta_e_dados_a_menos_param():
    anual = _anual()
    anual["LPPT"]["2026"] = 9e6
    assert a.montar(anual, {}, {}, {})["anos"][-1] == 2025
    with pytest.raises(ValueError):
        a.montar({"LPPT": {"2025": 1.0}}, {}, {}, {})
