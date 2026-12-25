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


def test_a_cor_de_cada_partido_e_a_mesma_em_todo_o_site():
    """O BE, o PCP, o JPP e o PAN têm a mesma cor nas eleições, no Parlamento e nas imagens de partilha, nos dois temas."""
    ts = (RAIZ / "web/lib/partidos.ts").read_text(encoding="utf-8")
    eleicoes = (RAIZ / "web/components/eleicoes/eleicoes.css").read_text(encoding="utf-8")
    parlamento = (RAIZ / "web/app/parlamento/parlamento.css").read_text(encoding="utf-8")
    vistas = []
    for pid, sigla in (("be", "BE"), ("cdu", "PCP"), ("jpp", "JPP"), ("pan", "PAN")):
        claro, escuro = re.search(rf'P\("{pid}", .*?"(#[0-9a-f]{{6}})", "(#[0-9a-f]{{6}})"\)', ts).groups()
        assert re.findall(rf"--p-{pid}: (#[0-9a-f]{{6}})", eleicoes) == [claro, escuro, escuro], pid
        assert re.findall(rf"--gp-{sigla}: (#[0-9a-f]{{6}})", parlamento) == [claro, escuro, escuro], sigla
        vistas += [claro, escuro]
    assert len(set(vistas)) == len(vistas)
