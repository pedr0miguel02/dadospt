from datetime import date

import pytest

from pipeline import periodos
from pipeline.periodos import PeriodoInvalido


@pytest.mark.parametrize(
    "texto,freq,esperado",
    [
        ("2026-09", "mensal", "2026-09"),
        ("2026M09", "mensal", "2026-09"),
        ("2026-M9", "mensal", "2026-09"),
        ("2026-09-30", "mensal", "2026-09"),
        ("Setembro de 2026", "mensal", "2026-09"),
        ("março de 2025", "mensal", "2025-03"),
        ("S3A202609", "mensal", "2026-09"),
        ("2026-Q3", "trimestral", "2026-Q3"),
        ("2026Q3", "trimestral", "2026-Q3"),
        ("3.º Trimestre de 2026", "trimestral", "2026-Q3"),
        ("3º Trimestre de 2026", "trimestral", "2026-Q3"),
        ("2026-09-30", "trimestral", "2026-Q3"),
        ("2026-S2", "semestral", "2026-S2"),
        ("1.º Semestre de 2026", "semestral", "2026-S1"),
        ("2026", "anual", "2026"),
        ("S7A2023", "anual", "2023"),
        ("2026-09-30", "diaria", "2026-09-30"),
    ],
)
def test_normalizar(texto, freq, esperado):
    assert periodos.normalizar(texto, freq) == esperado


def test_normalizar_recusa_frequencia_errada_em_vez_de_adivinhar():
    with pytest.raises(PeriodoInvalido):
        periodos.normalizar("2026-Q3", "mensal")
    with pytest.raises(PeriodoInvalido):
        periodos.normalizar("2026", "trimestral")


def test_normalizar_recusa_texto_desconhecido():
    with pytest.raises(PeriodoInvalido):
        periodos.normalizar("algures em 2026", "mensal")


def test_seguinte_e_fim():
    assert periodos.seguinte("2026-12", "mensal") == "2027-01"
    assert periodos.seguinte("2026-Q4", "trimestral") == "2027-Q1"
    assert periodos.seguinte("2026-S2", "semestral") == "2027-S1"
    assert periodos.seguinte("2026", "anual") == "2027"
    assert periodos.seguinte("2026-12-31", "diaria") == "2027-01-01"
    assert periodos.fim("2024-02", "mensal") == date(2024, 2, 29)
    assert periodos.fim("2026-Q3", "trimestral") == date(2026, 9, 30)
    assert periodos.fim("2026-S1", "semestral") == date(2026, 6, 30)


def test_lacunas():
    assert periodos.lacunas(["2026-01", "2026-02", "2026-04"], "mensal") == ["2026-03"]
    assert periodos.lacunas(["2026-Q1", "2026-Q2"], "trimestral") == []
    assert periodos.lacunas(["2026-09-25", "2026-09-28"], "diaria") == []  # fins de semana


def test_valido():
    assert periodos.valido("2026-12", "mensal")
    assert not periodos.valido("2026-13", "mensal")
    assert not periodos.valido("2026-02-30", "diaria")


def test_ano_letivo():
    assert periodos.normalizar("2024 / 2025", "letivo") == "2025"
    assert periodos.normalizar("2024/25", "letivo") == "2025"
    assert periodos.fim("2025", "letivo").isoformat() == "2025-08-31"
    assert periodos.seguinte("2025", "letivo") == "2026"
    with pytest.raises(periodos.PeriodoInvalido):
        periodos.normalizar("2024 / 2026", "letivo")


def test_semana_iso_do_eurostat_fica_a_segunda_feira():
    from pipeline.periodos import PeriodoInvalido, normalizar

    assert normalizar("2026-W40", "semanal") == "2026-09-28"
    assert normalizar("2020W53", "semanal") == "2020-12-28"
    import pytest

    with pytest.raises(PeriodoInvalido):
        normalizar("2026-W54", "semanal")
