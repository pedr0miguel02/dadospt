"""Os valores do jogo online (data/temas/jogo-online.json) foram passados à mão dos relatórios trimestrais do SRIJ. Aqui conferem-se com as
variações que os próprios relatórios escrevem (face ao trimestre anterior e ao do ano antes) e com as parcelas que têm de somar o total."""

import json
from pathlib import Path

import pytest

D = json.loads((Path(__file__).resolve().parents[2] / "data" / "temas" / "jogo-online.json").read_text(encoding="utf-8"))
T = {t: k for k, t in enumerate(D["trimestres"])}


def v(serie: str, t: str) -> float:
    a, _, b = serie.partition(".")
    return (D[a][b] if b else D[a])[T[t]]


def test_todas_as_series_tem_os_mesmos_trimestres():
    n = len(D["trimestres"])
    series = [*D["receita"].values(), D["imposto"], D["contas"], D["novas"], D["autoexcluidos"], D["relatorios"]]
    assert all(len(s) == n for s in series)
    assert all(u.startswith("https://www.srij.turismodeportugal.pt/sites/default/files/") for u in D["relatorios"])


def test_as_duas_categorias_somam_o_total():
    for k, total in enumerate(D["receita"]["total"]):
        assert D["receita"]["desporto"][k] + D["receita"]["casino"][k] == pytest.approx(total, abs=0.15)


# (série, trimestre, com que se compara, diferença escrita no relatório)
VARIACOES = [
    ("receita.casino", "2023-T3", "2023-T2", 11.5), ("receita.desporto", "2023-T3", "2023-T2", -2.1), ("receita.casino", "2023-T4", "2023-T3", 21.1), ("receita.desporto", "2023-T4", "2023-T3", -9.0),
    ("receita.total", "2024-T1", "2023-T4", 33.6), ("receita.casino", "2024-T1", "2023-T1", 49.6), ("receita.desporto", "2024-T1", "2023-T1", 14.9), ("receita.desporto", "2024-T1", "2023-T4", 27.8),
    ("receita.casino", "2024-T2", "2023-T2", 36.5), ("receita.desporto", "2024-T2", "2023-T2", 19.4), ("receita.total", "2024-T2", "2023-T2", 55.9),
    ("receita.casino", "2024-T3", "2023-T3", 41.6), ("receita.desporto", "2024-T3", "2023-T3", 9.4), ("receita.total", "2024-T3", "2024-T2", 4.5), ("receita.total", "2024-T4", "2024-T3", 56.7), ("receita.total", "2024-T4", "2023-T4", 95.6),
    ("receita.desporto", "2025-T1", "2024-T4", -23.4), ("receita.casino", "2025-T1", "2024-T4", -14.9), ("receita.total", "2025-T2", "2024-T2", 25.2), ("receita.desporto", "2025-T2", "2024-T2", 5.9),
    ("receita.total", "2025-T3", "2025-T2", 10.1), ("receita.desporto", "2025-T3", "2025-T2", -9.4), ("receita.casino", "2025-T3", "2024-T3", 22.3), ("receita.total", "2025-T4", "2025-T3", 40.5), ("receita.casino", "2025-T4", "2024-T4", 29.4),
    ("receita.total", "2026-T1", "2025-T4", -13.9), ("receita.desporto", "2026-T1", "2025-T1", 4.5), ("receita.casino", "2026-T1", "2025-T1", 34.5), ("receita.total", "2026-T2", "2026-T1", 4.5), ("receita.total", "2026-T2", "2025-T2", 41.2),
    ("receita.total", "2026-T3", "2026-T2", -21.2), ("receita.total", "2026-T3", "2025-T3", 9.9), ("receita.desporto", "2026-T3", "2025-T3", -12.3), ("receita.desporto", "2026-T3", "2026-T2", -37.7),
    ("receita.casino", "2026-T3", "2025-T3", 22.2), ("receita.casino", "2026-T3", "2026-T2", 16.5),
    ("autoexcluidos", "2026-T3", "2026-T2", 36.4), ("autoexcluidos", "2026-T3", "2025-T3", 107.9), ("contas", "2026-T3", "2026-T2", 37.9), ("contas", "2026-T3", "2025-T3", 14.7),
    ("autoexcluidos", "2023-T3", "2023-T2", 15.0), ("autoexcluidos", "2024-T1", "2023-T4", 21.2), ("autoexcluidos", "2024-T2", "2023-T2", 75.3), ("autoexcluidos", "2024-T3", "2024-T2", 19.3), ("autoexcluidos", "2024-T4", "2024-T3", 16.2), ("autoexcluidos", "2024-T4", "2023-T4", 77.4),
    ("autoexcluidos", "2025-T1", "2024-T1", 73.0), ("autoexcluidos", "2025-T3", "2024-T3", 66.0), ("autoexcluidos", "2026-T1", "2025-T4", 19.2), ("autoexcluidos", "2026-T1", "2025-T1", 71.4),
    ("contas", "2025-T1", "2024-T4", 76.6), ("contas", "2025-T2", "2025-T1", 75.5), ("contas", "2025-T3", "2025-T2", 71.2), ("contas", "2025-T3", "2024-T3", 358.1), ("contas", "2025-T4", "2024-T4", 213.7), ("contas", "2026-T1", "2025-T4", -18.9),
]


@pytest.mark.parametrize("serie,t,antes,dif", VARIACOES)
def test_variacoes_escritas_nos_relatorios(serie, t, antes, dif):
    # Dois milhares de contas de folga: os relatórios acertam às vezes o valor do trimestre anterior
    assert v(serie, t) - v(serie, antes) == pytest.approx(dif, abs=2.5 if serie == "contas" else 0.25)


# Percentagens face ao mesmo trimestre do ano anterior
@pytest.mark.parametrize("serie,t,antes,pct", [
    ("imposto", "2024-T1", "2023-T1", 36.6), ("imposto", "2024-T2", "2023-T2", 29.5), ("imposto", "2024-T3", "2023-T3", 27.5), ("imposto", "2024-T4", "2023-T4", 9.6), ("imposto", "2025-T1", "2024-T1", -4.0), ("imposto", "2025-T2", "2024-T2", 5.8),
    ("imposto", "2025-T3", "2024-T3", 8.8), ("imposto", "2025-T4", "2024-T4", 11.3), ("imposto", "2026-T1", "2025-T1", 18.6), ("imposto", "2026-T2", "2025-T2", 13.4), ("imposto", "2026-T3", "2025-T3", 10.3), ("novas", "2026-T3", "2025-T3", 11.2),
    ("novas", "2024-T4", "2023-T4", -5.4), ("novas", "2025-T1", "2024-T1", -14.8), ("novas", "2025-T2", "2024-T2", -26.6), ("novas", "2025-T4", "2024-T4", -23.5), ("novas", "2026-T1", "2025-T1", 10.0), ("novas", "2026-T2", "2025-T2", 17.7),
    ("autoexcluidos", "2025-T4", "2024-T4", 23.6), ("autoexcluidos", "2026-T2", "2025-T2", 26.8), ("autoexcluidos", "2026-T3", "2025-T3", 31.5),
])
def test_percentagens_escritas_nos_relatorios(serie, t, antes, pct):
    assert (v(serie, t) / v(serie, antes) - 1) * 100 == pytest.approx(pct, abs=0.2)


def test_apostado_em_2025():
    a = D["apostado"]
    # Diferenças entre trimestres, como nos relatórios do 2.º, 3.º e 4.º trimestres
    assert [round(y - x, 1) for x, y in zip(a["casino"], a["casino"][1:])] == [374.4, 445.7, 421.8]
    assert a["desporto"][3] - a["desporto"][2] == pytest.approx(66.5, abs=0.1)


def test_partes_somam_cem():
    for p in (D["modalidades"], D["jogos"]):
        assert sum(x for _, x in p["partes"]) == pytest.approx(100, abs=0.11)
    for k in ("novas", "todas"):
        assert sum(D["idades"][k]) == pytest.approx(100, abs=0.15)
