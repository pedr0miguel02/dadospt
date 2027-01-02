"""A Lua (pipeline/lua.py): fases principais e dias, a partir das respostas da API do USNO.

As respostas abaixo têm a estrutura da API (aa.usno.navy.mil/data/api); os valores são FICTÍCIOS.
"""

from __future__ import annotations

import json
from datetime import date, timedelta

import pytest

from pipeline import lua


def _dia(ano, mes, dia, fase, frac, lua_eventos):
    return {
        "apiversion": "4.0.1",
        "geometry": {"coordinates": [-9.1333, 38.7167], "type": "Point"},
        "properties": {"data": {
            "closestphase": {"day": 9, "month": 12, "phase": "Last Quarter", "time": "04:52", "year": 2026},
            "curphase": fase, "day": dia, "day_of_week": "Saturday", "fracillum": frac, "isdst": False, "month": mes, "year": ano,
            "moondata": [{"phen": p, "time": t} for p, t in lua_eventos],
            "sundata": [{"phen": "Begin Civil Twilight", "time": "07:14"}, {"phen": "Rise", "time": "07:44"}, {"phen": "Upper Transit", "time": "12:28"},
                        {"phen": "Set", "time": "17:13"}, {"phen": "End Civil Twilight", "time": "17:43"}], "tz": 0.0,
        }},
        "type": "Feature",
    }


def test_fases():
    r = {"apiversion": "4.0.1", "numphases": 3, "phasedata": [
        {"day": 24, "month": 12, "phase": "Full Moon", "time": "01:28", "year": 2026},
        {"day": 9, "month": 12, "phase": "Last Quarter", "time": "04:52", "year": 2026},
        {"day": 17, "month": 12, "phase": "Eclipse", "time": "10:00", "year": 2026},
    ]}
    assert lua.fases(r) == [{"fase": "quarto-minguante", "instante": "2026-12-09T04:52:00Z"}, {"fase": "cheia", "instante": "2026-12-24T01:28:00Z"}]


def test_um_dia():
    d = lua.um_dia(_dia(2026, 12, 12, "Waning Crescent", "12%", [("Rise", "04:01"), ("Upper Transit", "09:45"), ("Set", "15:20")]))
    assert d == {
        "data": "2026-12-12", "fase": "minguante", "iluminada": 12, "eventos": [("nasce", "2026-12-12T04:01:00Z"), ("poe", "2026-12-12T15:20:00Z")],
        "sol": [("crepusculo_inicio", "2026-12-12T07:14:00Z"), ("sol_nasce", "2026-12-12T07:44:00Z"), ("sol_poe", "2026-12-12T17:13:00Z"), ("crepusculo_fim", "2026-12-12T17:43:00Z")],
    }
    assert lua.um_dia(_dia(2026, 12, 12, "Full Moon", "99.6%", []))["iluminada"] == 100
    with pytest.raises(ValueError):
        lua.um_dia(_dia(2026, 12, 12, "Blue Moon", "10%", []))
    with pytest.raises(ValueError):
        lua.um_dia(_dia(2026, 12, 12, "New Moon", "?", []))


def test_o_dia_do_quarto_minguante_vem_com_dois_nomes():
    # a API usa «Last Quarter» nas fases principais e «Third Quarter» na fase do dia
    assert {lua.um_dia(_dia(2027, 1, 29, nome, "50%", []))["fase"] for nome in ("Third Quarter", "Last Quarter")} == {"quarto-minguante"}


def test_juntar_dias_hora_de_verao():
    # Em julho (UTC+1), o nascer às 23:30 UTC de dia 9 é à 00:30 de dia 10 em Lisboa
    lidos = [
        lua.um_dia(_dia(2026, 7, 9, "Waxing Gibbous", "80%", [("Rise", "23:30"), ("Set", "10:00")])),
        lua.um_dia(_dia(2026, 7, 10, "Waxing Gibbous", "87%", [("Set", "10:40")])),
    ]
    r = lua.juntar_dias(lidos, date(2026, 7, 10), n=1)
    assert r == [{
        "data": "2026-07-10", "fase": "crescente-gibosa", "iluminada": 87, "nasce": "2026-07-09T23:30:00Z", "poe": "2026-07-10T10:40:00Z",
        "crepusculo_inicio": "2026-07-10T07:14:00Z", "sol_nasce": "2026-07-10T07:44:00Z", "sol_poe": "2026-07-10T17:13:00Z", "crepusculo_fim": "2026-07-10T17:43:00Z",
    }]
    with pytest.raises(ValueError):
        lua.juntar_dias(lidos, date(2026, 7, 10), n=2)


class _Resposta:
    def __init__(self, texto):
        self.texto = texto


class _Cliente:
    def __init__(self):
        self.pedidos = []

    def obter(self, url, params=None):
        self.pedidos.append((url, params))
        if url == lua.FASES:
            inicio = date.fromisoformat(params["date"])
            datas = [inicio + timedelta(days=7 * k + 3) for k in range(params["nump"])]
            return _Resposta(json.dumps({"phasedata": [
                {"day": d.day, "month": d.month, "phase": ["New Moon", "First Quarter", "Full Moon", "Last Quarter"][k % 4], "time": "12:00", "year": d.year}
                for k, d in enumerate(datas)
            ]}))
        d = date.fromisoformat(params["date"])
        return _Resposta(json.dumps(_dia(d.year, d.month, d.day, "Waning Crescent", "20%", [("Rise", "03:00"), ("Set", "14:00")])))


def test_recolher_uma_vez_por_dia(tmp_path, monkeypatch):
    saida = tmp_path / "lua.json"
    monkeypatch.setattr(lua, "SAIDA", saida)
    c = _Cliente()
    assert lua.recolher(c, hoje=date(2026, 12, 12)) is True
    dados = json.loads(saida.read_text(encoding="utf-8"))
    assert dados["gerado_para"] == "2026-12-12" and len(dados["dias"]) == 30 and dados["dias"][0]["data"] == "2026-12-12"
    assert dados["dias"][-1]["data"] == "2027-01-10" and dados["fonte"] == "U.S. Naval Observatory"
    assert len(c.pedidos) == 32 and c.pedidos[1][1]["coords"] == lua.COORDENADAS and c.pedidos[1][1]["tz"] == 0
    # Segunda execução no mesmo dia: não faz pedidos
    c2 = _Cliente()
    assert lua.recolher(c2, hoje=date(2026, 12, 12)) is False and c2.pedidos == []
