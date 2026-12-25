import json
from pathlib import Path

import pytest

from pipeline import pisa

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "pisa.json"


def test_por_ciclo_ignora_as_diferencas():
    cab = [None, "PISA 2015", None, "PISA 2018", None, "PISA 2015 (PISA 2025 - PISA 2015)", None, "Change in performance between 2015 and PISA 2025", None, "PISA 2025"]
    assert pisa.por_ciclo(cab) == {2015: 1, 2018: 3, 2025: 9}


def test_valor_sem_dado():
    assert pisa.valor(["m", 481.68], 0) is None and pisa.valor(["m", 481.68], 1) == 481.7 and pisa.valor([], 3) is None


def test_dados_guardados():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    pisa.conferir(d)
    # Os valores de Portugal que o relatório nacional também publica
    assert [d["disciplinas"][k]["media"]["PT"][-1] for k in ("ciencias", "leitura", "matematica")] == [481.7, 462.0, 459.9]
    assert len(pisa.OCDE) == 38 and set(d["ocde"]) - set(d["nomes"]) == set()
    with pytest.raises(ValueError, match="PISA, ciencias"):
        pisa.conferir({**d, "disciplinas": {"ciencias": {**d["disciplinas"]["ciencias"], "media": {"PT": [None] * 9}}}})
