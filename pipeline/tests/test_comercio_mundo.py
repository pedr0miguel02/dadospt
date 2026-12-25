import json
from pathlib import Path

import pytest

from pipeline import comercio_mundo as c

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "comercio-mundo.json"


def test_todos_os_capitulos_tem_uma_familia():
    capitulos = [x for _, _, l in c.FAMILIAS.values() for x in l if len(x) == 2]
    assert len(capitulos) == len(set(capitulos)), "um capítulo não pode estar em duas famílias"
    # Na nomenclatura combinada, o 77 está reservado e não se usa
    assert {f"{n:02d}" for n in range(1, 100)} - set(capitulos) == {"77"}


def test_a_posicao_sai_do_capitulo_e_a_soma_da_o_total():
    f = c.por_familia({"87": 100, "8703": 60, "8708": 25, "27": 40, "2710": 40, "64": 10}, 155)
    assert f == {"outros-veiculos": 15, "carros": 60, "pecas-auto": 25, "combustiveis": 40, "calcado": 10, "outros": 5}


def test_linhas_do_json_stat():
    d = {"id": ["a", "b"], "size": [2, 2], "dimension": {"a": {"category": {"index": {"x": 0, "y": 1}}}, "b": {"category": {"index": {"q": 1, "p": 0}}}}, "value": {"0": 1, "3": 4}}
    assert list(c.linhas(d)) == [({"a": "x", "b": "p"}, 1.0), ({"a": "y", "b": "q"}, 4.0)]


def test_dados_guardados():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    c.conferir(d)
    assert d["anos"][0] == 1988 and "ES" in d["paises"] and d["concelhos"]["1508"]["fam"][0][0] == "automoveis"
    with pytest.raises(ValueError, match="famílias"):
        c.conferir({**d, "familias": d["familias"][1:]})
