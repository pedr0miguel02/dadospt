import json

import pytest

from pipeline import chefes_governo as c


def test_periodos_como_a_pagina_os_escreve():
    assert c.periodo("de 24 de agosto de 1820 a 28 de setembro de 1820") == ("1820-08-24", "1820-09-28", False)
    assert c.periodo("de julho de 1821 a novembro de 1821") == ("1821-07-01", "1821-11-01", True)
    assert c.periodo("de 4 a 27 de maio de 1835") == ("1835-05-04", "1835-05-27", False)
    assert c.periodo("de 7 a 9 fevereiro de 1842") == ("1842-02-07", "1842-02-09", False)
    assert c.periodo("de 21 janeiro de 1920 a 8 de março de 1920") == ("1920-01-21", "1920-03-08", False)
    assert c.periodo("em 15 de janeiro de 1920") == ("1920-01-15", "1920-01-15", False)
    assert c.periodo("em 14 e 15 de maio de 1915") == ("1915-05-14", "1915-05-15", False)
    with pytest.raises(ValueError):
        c.periodo("desde sempre")


def test_ler_junta_a_mesma_pessoa_e_separa_os_dois_lados():
    p = """<h2>Antes da Monarquia Constitucional</h2><p>Reinado de D. Miguel, entre 1828 e 1834 - Guerra Civil, corrente absolutista</p>
    <p>António José Guião, Ministro do Reino, de 4 de agosto de 1833 a 26 de maio de 1834</p><p>Regência de D. Pedro IV, entre 1831 e 1834 - Guerra Civil, corrente liberal</p>
    <p>Pedro de Souza Holstein, 1.º Marquês de Palmela, Ministro do Reino, de 3 de março de 1832 a 10 de novembro de 1832</p><h2>Monarquia Constitucional</h2>
    <p>Duque de Palmela, Presidente do Conselho de Ministros, de 7 a 9 fevereiro de 1842</p><h2>Primeira República</h2>
    <p>João Tamagnini de Sousa Barbosa, Presidente do Conselho de Ministros, de 23 de dezembro de 1918 a 7 de janeiro de 1919; de 7 a 27 de janeiro de 1919</p>
    <h2>Democracia</h2><p>Adelino da Palma Carlos, Primeiro-Ministro, de 16 de maio a 18 de julho de 1974</p>"""
    g = c.ler(p)
    assert [(x["curto"], x.get("lado"), x["regime"]) for x in g] == [("Guião", "a", "antes"), ("Palmela", "l", "antes"), ("Palmela", None, "monarquia"), ("Tamagnini Barbosa", None, "republica"), ("Tamagnini Barbosa", None, "republica")]
    assert g[3]["fim"] == g[4]["inicio"] == "1919-01-07"
    with pytest.raises(ValueError):
        c.ler("<h2>Primeira República</h2><p>Fulano de Tal, Presidente do Conselho de Ministros, de 1 de maio de 1920 a 2 de junho de 1920</p>")


def test_ficheiro():
    d = json.loads(c.SAIDA.read_text(encoding="utf-8"))
    c.conferir(d["governos"])
    dias = lambda n: sum((c.date.fromisoformat(x["fim"]) - c.date.fromisoformat(x["inicio"])).days for x in d["governos"] if x["curto"] == n)  # noqa: E731
    assert dias("Salazar") == (c.date(1968, 9, 27) - c.date(1932, 2, 5)).days
    assert len({x["pessoa"] for x in d["governos"]}) == len({x["curto"] for x in d["governos"]})
