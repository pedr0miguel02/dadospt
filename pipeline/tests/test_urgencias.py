import json
from pathlib import Path

import pytest

from pipeline import emergencia as e
from pipeline import urgencias as u

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas"


def linha(dia, valor, ars="Portugal Continental", ind="Número estimado de episódios de urgência"):
    return {"periodo": dia, "ars": ars, "indicador": ind, "valor": valor}


def test_os_dias_novos_juntam_se_e_os_corrigidos_mudam():
    d = u.juntar_dias({}, [linha("2016-11-01", 100.4), linha("2016-11-03", 300)])
    assert d["valores"]["pt"]["episodios"] == [100, None, 300] and d["fim"] == "2016-11-03"
    d = u.juntar_dias(d, [linha("2016-11-03", 310), linha("2016-11-04", 400), linha("2016-11-04", 85.25, ind="Tempo médio de espera entre a triagem e a primeira observação médica (rede)")])
    assert d["valores"]["pt"]["episodios"] == [100, None, 310, 400]
    assert d["valores"]["pt"]["espera"] == [None, None, None, 85]
    assert len(d["valores"]["algarve"]["leves"]) == 4


def test_os_valores_mensais_sao_acumulados_e_o_ano_e_dezembro():
    s = {"2024-09": [7], "2024-12": [10], "2025-09": [8], "2025-12": [12], "2026-09": [9]}
    assert u.por_ano(s) == {"anos": {"2024": [10], "2025": [12]}, "curso": {"mes": "2026-09", "agora": [9], "antes": [8]}}


def test_urgencias_guardadas_batem_certo():
    d = json.loads((DADOS / "urgencias.json").read_text(encoding="utf-8"))
    dias = json.loads((DADOS / "urgencias-diario.json").read_text(encoding="utf-8"))
    u.conferir(d, dias)
    tamanhos = {len(l) for r in dias["valores"].values() for l in r.values()}
    assert len(tamanhos) == 1
    d["cores"]["anos"]["2025"] = [1] * 7
    with pytest.raises(ValueError):
        u.conferir(d, dias)


def test_emergencia_guardada_bate_certo():
    d = json.loads((DADOS / "emergencia.json").read_text(encoding="utf-8"))
    e.conferir(d)
    assert all(len(v) == len(d["meses"]) for v in d["tipos"].values())
