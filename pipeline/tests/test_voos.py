import json
from pathlib import Path

import pytest

from pipeline import lusofonia, voos

DADOS = Path(__file__).resolve().parents[2] / "data"


def test_rotas_juntam_os_codigos_do_mesmo_aeroporto():
    d = {"id": ["airp_pr", "time"], "size": [3, 1], "dimension": {"airp_pr": {"category": {"index": {"PT_LPPT_BR_SBRF": 0, "PT_LPPT_BR_SBRE": 1, "PT_LPPO_PT_LPAZ": 2}}}, "time": {"category": {"index": {"2020": 0}}}}, "value": {"0": 10, "1": 5, "2": 3}}
    assert voos.rotas(d) == {("LPPT", "SBRF"): {2020: 15.0}}


def test_dados_guardados():
    d = json.loads((DADOS / "temas" / "voos.json").read_text(encoding="utf-8"))
    voos.conferir(d)
    assert d["anos"][0] == voos.INICIO and all(len(r[2]) == len(d["anos"]) for r in d["rotas"])
    with pytest.raises(ValueError, match="situar"):
        voos.conferir({**d, "semLugar": ["XXXX"]})


def test_aeroportos_com_lugar():
    a = json.loads((DADOS / "aeroportos.json").read_text(encoding="utf-8"))
    del a["_"]
    assert all(len(x) == 5 and len(x[1]) == 2 and -90 <= x[2] <= 90 and -180 <= x[3] <= 180 for x in a.values())


def test_residentes_lusofonos():
    d = json.loads((DADOS / "temas" / "lusofonia.json").read_text(encoding="utf-8"))
    lusofonia.conferir(d)
    with pytest.raises(ValueError, match="residentes"):
        lusofonia.conferir({"residentes": {**d["residentes"], "TL": {}}})
