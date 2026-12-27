"""Eletricidade por concelho (E-REDES): os 278 concelhos, os meses seguidos e as médias que se conhecem dos relatórios da empresa."""

import copy
import json
from pathlib import Path

import pytest

from pipeline import energia_concelhos as e

D = json.loads((Path(__file__).resolve().parents[2] / "data" / "temas" / "energia-concelhos.json").read_text(encoding="utf-8"))


def test_os_dados_guardados_passam_nas_verificacoes():
    e.conferir(D)
    for v in D["concelhos"].values():
        assert len(v["bt"]) == D["consumo"]["meses"] and len(v["s"]) == len(v["k"]) == D["autoconsumo"]["meses"]
        assert len(v["p"]) == len(D["postos"]) and len(v["m"]) == len(v["f"]) == len(D["cortes"])


@pytest.mark.parametrize(("ano", "minutos", "vezes"), [(2024, 70.57, 1.33), (2025, 87.83, 1.49)])
def test_a_media_dos_concelhos_e_a_do_relatorio_da_qualidade_de_servico(ano, minutos, vezes):
    """Quadro 3.10 do relatório de 2025: interrupções acidentais mais previstas, sem os eventos excecionais."""
    i, c = D["cortes"].index(ano), D["concelhos"].values()
    peso = sum(v["k"][-1] for v in c)
    assert sum(v["m"][i] * v["k"][-1] for v in c) / peso == pytest.approx(minutos, abs=0.5)
    assert sum(v["f"][i] * v["k"][-1] for v in c) / peso == pytest.approx(vezes, abs=0.02)


@pytest.mark.parametrize("estraga", [
    lambda d: d["concelhos"].pop("0101"),
    lambda d: d["concelhos"]["0101"]["bt"].__setitem__(3, None),
    lambda d: [v["bt"].__setitem__(20, v["bt"][20] // 2) for v in d["concelhos"].values()],
    lambda d: [v["s"].__setitem__(8, round(v["s"][8] * 0.87)) for v in d["concelhos"].values()],
    lambda d: d["autoconsumo"].__setitem__("meses", d["autoconsumo"]["meses"] + 1),
])
def test_dados_estragados_nao_se_gravam(estraga):
    d = copy.deepcopy(D)
    estraga(d)
    with pytest.raises(ValueError):
        e.conferir(d)


def test_montar_soma_as_tensoes_e_deixa_de_fora_o_que_nao_tem_concelho():
    b = {
        e.CONSUMO: [{"c": "0101", "ano": "2025", "mes": "01", "t": "Baixa Tensão", "k": 2_000_400}, {"c": "0101", "ano": "2025", "mes": "01", "t": "Muito Alta, Alta e Média Tensões", "k": 5_000_000}, {"c": "01--", "ano": "2025", "mes": "01", "t": "Muito Alta, Alta e Média Tensões", "k": 1_000_000}],
        e.AUTOCONSUMO: [{"c": "0101", "ano": "2025", "mes": "01", "n": 12, "p": 80.4}], e.CONTRATOS: [{"c": "0101", "ano": "2025", "mes": "1", "n": 900}],
        e.POSTOS: [{"c": "0101", "q": "2025T1", "n": 3}], e.CORTES: [{"c": "0101", "ano": "2025", "m": 61.24, "f": 1.234}],
    }
    d = e.montar(b)
    assert d["consumo"] == {"desde": "2025-01", "ate": "2025-01", "meses": 1, "outras": [6000]}
    assert d["concelhos"] == {"0101": {"bt": [2000], "k": [900], "s": [12], "w": 80, "p": [3], "m": [61.2], "f": [1.23]}}
