"""O preço da eletricidade: as horas do mercado passadas para a hora de Portugal e os ficheiros guardados."""

import json
from datetime import date
from pathlib import Path

import pytest

from pipeline import precos_eletricidade as p

TEMAS = Path(__file__).resolve().parents[2] / "data" / "temas"


def test_antes_de_outubro_de_2025_o_dia_comeca_a_meia_noite_de_espanha():
    # 48 valores: 24 horas, repetidas. A primeira é das 23h às 24h da véspera em Portugal
    horas = {}
    p.juntar(horas, date(2024, 3, 5), [float(i) for i in range(24)] * 2)
    assert horas["2024-03-04"][23] == [0.0]
    assert horas["2024-03-05"][0] == [1.0] and horas["2024-03-05"][22] == [23.0] and horas["2024-03-05"][23] == []


def test_desde_outubro_de_2025_ha_um_preco_por_quarto_de_hora_portugues():
    horas = {}
    p.juntar(horas, date(2025, 10, 1), [float(i) for i in range(96)])
    assert horas["2025-10-01"][0] == [0, 1, 2, 3] and horas["2025-10-01"][23] == [92, 93, 94, 95]
    assert p.media(horas["2025-10-01"][0]) == 1.5


def test_na_mudanca_para_a_hora_de_verao_a_hora_que_nao_existe_fica_vazia():
    horas = {}
    p.juntar(horas, date(2026, 3, 29), [1.0] * 92)
    assert horas["2026-03-29"][1] == [] and sum(len(h) for h in horas["2026-03-29"]) == 92


def test_ficheiros_guardados():
    d, h = (json.loads((TEMAS / f"eletricidade-{x}.json").read_text(encoding="utf-8")) for x in ("mercado", "horas"))
    p.conferir(d)
    assert len(h["precos"]) % 24 == 0 and sum(x is None for x in h["precos"]) < len(h["precos"]) * 0.002
    # A média das horas de um mês fechado tem de dar a média mensal que a REN publica
    inicio, a, m = date.fromisoformat(h["desde"]), 2025, 11
    k = (date(a, m, 1) - inicio).days * 24
    horas = [x for x in h["precos"][k: k + 30 * 24] if x is not None]
    assert sum(horas) / len(horas) == pytest.approx(d["mensal"]["valores"][(a - 2010) * 12 + m - 1], abs=0.2)


def test_a_producao_do_dia_cobre_o_consumo():
    q = json.loads((TEMAS / "eletricidade-mercado.json").read_text(encoding="utf-8"))["producao"]
    entra = sum(sum(q[k]) for k in ("hidrica", "eolica", "solar", "biomassa", "gas", "outra", "carvao", "ondas", "baterias", "importacao"))
    sai = sum(sum(q[k]) for k in ("consumo", "exportacao", "bombagem", "cargaBaterias"))
    assert entra == pytest.approx(sai, rel=0.02)
