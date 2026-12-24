import json
from pathlib import Path

import pytest

from pipeline import precos_europa as p

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "precos-europa.json"


def test_a_media_da_uniao_tem_de_ser_cem():
    v = {(c, g, "2025"): 100.0 for c in p.PRODUTOS for g in ("EU27_2020", "PT")}
    d = p.montar(v, {("PT", "1995"): 78.6})
    p.conferir(d)
    d["produtos"]["A0101"]["EU"][-1] = 97
    with pytest.raises(ValueError):
        p.conferir(d)


def test_os_dados_guardados_estao_completos():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    p.conferir(d)
    assert d["conjunto"]["anos"][0] == "1995"
    assert all(sum(1 for v in x.values() if v[-1] is not None) >= 28 for x in d["produtos"].values())
