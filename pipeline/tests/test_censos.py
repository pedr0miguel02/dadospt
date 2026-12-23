import json
from pathlib import Path

import pytest

from pipeline import censos

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "censos.json"


def test_codigos_antigos_e_trocados():
    c = lambda g: censos.lugar({"geocod": g})  # noqa: E731
    assert c("PT") == "PT" and c("11106") == "1106" and c("24501") == "4501" and c("111") is None and c("2") is None
    assert c("11129") == "1512" and c("11512") == "1512"                               # Setúbal, antes e depois de 1926
    assert c("11124") == "1511" and c("11511") == "1511" and c("11319") == "1308"      # Sesimbra; Bouças é Matosinhos


def test_dados_guardados():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    censos.conferir(d)
    setubal, sesimbra = d["lugares"]["1512"]["p"], d["lugares"]["1511"]["p"]
    assert all(a > b * 2 for a, b in zip(setubal, sesimbra, strict=True))              # Setúbal foi sempre maior
    assert d["lugares"]["1115"]["p"][:11] == [None] * 11                               # a Amadora é de 1979
    x = json.loads(json.dumps(d))
    x["lugares"]["1106"]["p"][5] = 0
    with pytest.raises(ValueError, match="1920"):
        censos.conferir(x)


def test_as_idades_incoerentes_de_1950_ficam_de_fora():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    i, machico = d["anos"].index(1950), d["lugares"]["3104"]
    assert machico["p"][i] == 21971 and "1950" not in machico["i"] and "1960" in machico["i"]
    assert sum("1950" not in x["i"] and x["p"][i] is not None for x in d["lugares"].values()) == 8
    for k, x in d["lugares"].items():
        if x["c"][i]:
            assert abs(sum(x["c"][i]) - x["p"][i]) <= x["p"][i] * 0.02, k


def test_1991_tem_a_populacao_dos_limites_de_entao():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    loures, i = d["lugares"]["1107"], d["anos"].index(1991)
    assert loures["p"][i] == 192143 and loures["b"] == {"1991": 322158} and sum(loures["e"]["1991"]) < 322158
    for k, x in d["lugares"].items():
        for a, e in x["e"].items():
            assert sum(e) < (x.get("b", {}).get(a) or x["p"][d["anos"].index(int(a))]), (k, a)
