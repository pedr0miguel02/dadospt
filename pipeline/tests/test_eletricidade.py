import json
from pathlib import Path

from pipeline import eletricidade as e

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "eletricidade.json"


def test_comeca_no_primeiro_mes_com_todas_as_fontes():
    v = {("TOTAL", "2016-12"): 100, ("RA100", "2016-12"): 40, ("TOTAL", "2017-01"): 100, ("RA100", "2017-01"): 40, ("G3000", "2017-01"): 60, ("TOTAL", "2017-02"): 50, ("RA300", "2017-02"): 50}
    assert e._primeiro_completo(v, ["2016-12", "2017-01", "2017-02"]) == 1


def test_os_dados_guardados_batem_certo():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    n = len(d["meses"])
    assert all(len(v) == n for q in ("gwh", "pc", "trocas") for v in d[q].values())
    for i in range(n):
        soma = sum(d["gwh"][f][i] or 0 for f in e.FONTES if f in d["gwh"])
        assert abs(soma - d["gwh"]["TOTAL"][i]) < d["gwh"]["TOTAL"][i] * 0.011, d["meses"][i]
        # A percentagem publicada é a da energia publicada
        assert abs(d["pc"]["RA000"][i] - d["gwh"]["RA000"][i] / d["gwh"]["TOTAL"][i] * 100) < 0.2, d["meses"][i]
    assert len(d["paises"]["valores"]) >= 25
