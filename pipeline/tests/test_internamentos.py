import json
from pathlib import Path

import pytest

from pipeline import internamentos as i
from pipeline import sns

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "internamentos.json"


def test_so_entram_os_anos_fechados_ha_ano_e_meio():
    # A codificação dos hospitais chega atrasada: 2025 só entra quando o portal já tiver junho de 2027
    assert i.anos_fechados("2021", "2026-09-01") == ["2021", "2022", "2023", "2024"]
    assert i.anos_fechados("2021", "2027-05-01")[-1] == "2024"
    assert i.anos_fechados("2021", "2027-06-01")[-1] == "2025"


def test_resposta_cortada_nao_se_aceita():
    class Http:
        def obter(self, url):
            return type("R", (), {"texto": json.dumps({"total_count": 3, "results": [{}, {}]})})()

    with pytest.raises(ValueError, match="cortada"):
        sns.somar(Http(), "base", ["x"], ["y"])


def test_os_dados_guardados_batem_certo():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    i.conferir(d)
    assert len(d["meses"][0]) == 12 * len(d["anos"])
    assert all(len(l) == len(d["capitulos"]) for a in d["anos"] for s in d["cubo"][a].values() for l in s)
