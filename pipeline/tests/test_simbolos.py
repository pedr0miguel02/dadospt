"""Símbolos dos partidos: a marca tirada do SVG e o tamanho dos ficheiros que o site mostra."""

import json
import re
from pathlib import Path

import pytest

from pipeline.simbolos import svg_da_marca

RAIZ = Path(__file__).resolve().parents[2]


def test_a_marca_fica_com_os_caminhos_pedidos_na_cor_do_partido():
    pagina = '<svg id="menu"><path d="M9"/></svg><a id="brand"><svg fill="#ffffff" viewBox="0 0 9 9"><title>x</title><path d="M0"/><path d="M1"/></svg></a>'
    assert svg_da_marca(pagina, {"na_pagina": '<a id="brand"', "caminhos": [1], "cor": "#B20000"}) == '<svg fill="#B20000" viewBox="0 0 9 9"><path d="M1"/></svg>'


def test_um_svg_com_outro_desenho_nao_passa():
    with pytest.raises(ValueError):
        svg_da_marca('<svg><path d="M0"/></svg>', {"caminhos": [1]})


def test_os_partidos_do_parlamento_tem_simbolo_nitido():
    """Cada grupo parlamentar com partido tem símbolo, com altura que chegue a um ecrã de telemóvel (96 px, a 3x)."""
    grupos = json.loads((RAIZ / "data/parlamento/legislatura.json").read_text(encoding="utf-8"))["grupos"]
    mapa = dict(re.findall(r'"?([A-Z-]+)"?: "([a-z]+)"', re.search(r"SIMBOLO_GP[^{]*\{(.*?)\}", (RAIZ / "web/components/parlamento/SimboloGrupo.tsx").read_text(encoding="utf-8"))[1]))
    tamanhos = json.loads((RAIZ / "web/lib/simbolosPartidos.json").read_text(encoding="utf-8"))
    for g in grupos:
        if re.search(r"insc", g["nome"], flags=re.I):
            continue
        s = mapa[g["sigla"]]
        assert (RAIZ / f"web/public/partidos/{s}.webp").exists() and tamanhos[s][1] >= 90, g["sigla"]
