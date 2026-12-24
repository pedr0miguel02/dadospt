import pytest

from pipeline import observacoes as o


def test_regiao():
    assert o.regiao(37.7, -25.7) == "acores"
    assert o.regiao(32.6, -16.9) == "madeira"
    assert o.regiao(38.7, -9.1) == "continente"


def test_valor_sem_medicao_e_casas():
    assert o.valor({"temperatura": -99.0}, "temperatura", 1) is None
    assert o.valor({"temperatura": 12.34}, "temperatura", 1) == 12.3
    assert o.valor({"humidade": 74.6}, "humidade", 0) == 75
    assert o.valor(None, "humidade", 0) is None


def test_agregar_guarda_24_horas_e_rumo_so_com_vento():
    est = {str(i): {"nome": f"E{i}", "lat": 39.0, "lon": -8.0, "regiao": "continente"} for i in range(100)}
    obs = {}
    for h in range(26):
        obs[f"2026-12-12T{h % 24:02d}:00" if h < 24 else f"2026-12-13T{h - 24:02d}:00"] = {
            c: {"temperatura": 10.0 + h, "humidade": 80, "intensidadeVentoKM": -99.0 if c == "0" else 5.0, "idDireccVento": 3, "precAcumulada": 0.0}
            for c in est
        }
    d = o.agregar(obs, est)
    assert len(d["horas"]) == 24 and d["horas"][-1] == "2026-12-13T01:00:00Z"
    assert "0" not in d["valores"]["rumo"] and d["valores"]["rumo"]["1"][0] == 3


def test_agregar_recusa_poucas_estacoes():
    est = {"1": {"nome": "E", "lat": 39.0, "lon": -8.0, "regiao": "continente"}}
    obs = {f"2026-12-12T{h:02d}:00": {"1": {"temperatura": 10.0}} for h in range(24)}
    with pytest.raises(o.DadosInvalidos):
        o.agregar(obs, est)
