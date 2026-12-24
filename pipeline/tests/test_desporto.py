import json

import pytest

from pipeline import desporto as t


def linha(mod, sexo, v):
    return {"geocod": "PT", "geodsg": "Portugal", "dim_3_t": sexo, "dim_4_t": mod, **({"valor": str(v)} if v is not None else {"sinal_conv": "-"})}


def test_por_sexo():
    d = {"2023": [linha("Vela", "H", 3), linha("Vela", "M", 2), linha("Vela", "HM", 5), linha("Columbofilia", "H", None), linha("Columbofilia", "M", None)], "2024": [linha("Vela", "H", 4), linha("Vela", "M", 1)]}
    assert t.por_sexo(d, "dim_4_t") == ([2023, 2024], {"Vela": [[3, 2], [4, 1]], "Columbofilia": [None, None]})


def test_ficheiro():
    d = json.loads(t.SAIDA.read_text(encoding="utf-8"))
    t.conferir(d)
    assert sum(d["praticantes"]["Futebol"][d["anos"].index(2024)]) == 238441
    mau = {**d, "praticantes": {**d["praticantes"], "Vela": [[9999, 9999]] * len(d["anos"])}}
    with pytest.raises(ValueError):
        t.conferir(mau)
