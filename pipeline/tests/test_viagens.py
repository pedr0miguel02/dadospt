"""Os horários do mapa «Em movimento» (pipeline/viagens.py). Só corre onde estão as dependências de requirements-viagens.lock."""
import datetime as dt

import pytest

for modulo in ("duckdb", "numba", "scipy", "shapely", "pyproj"):
    pytest.importorskip(modulo)

import numpy as np  # noqa: E402

from pipeline import viagens as v  # noqa: E402


def test_feriados():
    assert all(v.feriado(dt.date(*d)) for d in [(2027, 1, 1), (2027, 3, 26), (2027, 3, 28), (2027, 5, 27), (2026, 12, 25), (2026, 4, 3), (2026, 6, 4)])
    assert not any(v.feriado(dt.date(*d)) for d in [(2026, 12, 24), (2026, 12, 31), (2027, 2, 9), (2027, 3, 29)])


def test_codigo_igual_ao_da_funcao_das_posicoes():
    # web/testes/api.test.mjs confirma os mesmos valores
    assert v.codigo("abc") == 4712721
    assert 0 <= v.codigo("[41XYZ][LA77N]1001_0_1|2|1|0800") < 1 << 24


@pytest.mark.parametrize("bruto,certo", [
    ("CAMPO  GRANDE", "Campo Grande"), ("PRAÇA DO COMÉRCIO", "Praça do Comércio"), ("HOSPITAL IPO", "Hospital IPO"),
    ("Cais do Sodré", "Cais do Sodré"), ("AV. 24 DE JULHO", "Av. 24 de Julho"), (None, ""),
])
def test_titulo(bruto, certo):
    assert v.titulo(bruto) == certo


def test_mascara_do_site_conta_a_partir_do_primeiro_dia():
    dias = [dt.date(2026, 12, 28) + dt.timedelta(i) for i in range(3)]
    # de 27 de dezembro: bit 0 = 27, bit 1 = 28, bit 3 = 30
    assert v.mascara_do_site({"de": "2026-12-27", "dias": 10, "mascaras": ["1", "2", "8", "a"]}, dias) == [0, 1, 4, 5]
    # dias fora do período do ficheiro não têm viagens
    assert v.mascara_do_site({"de": "2026-12-27", "dias": 2, "mascaras": ["ff"]}, dias) == [1]


def test_alinhar_mantem_a_ordem_das_paragens():
    # percurso de ida e volta pela mesma rua: a terceira paragem fica na volta
    px = np.array([0.0, 100, 200, 100, 0])
    r = v.alinhar(np.array([0.0, 200, 0]), np.zeros(3), px, np.zeros(5))
    assert r.tolist() == [0, 2, 4]


def test_uma_recolha_incompleta_nao_se_publica():
    dias = [dt.date(2026, 12, 28) + dt.timedelta(i) for i in range(9)]
    with pytest.raises(SystemExit):
        v.conferir({(v.INDICE["ML"], "Azul"): [(0, None, None, 0b111111111, 0)]}, dias)


def _viagens(n, mascara):
    return [(0, None, None, mascara, 0)] * n


def test_um_calendario_que_acabou_nao_trava_os_outros(capsys):
    dias = [dt.date(2026, 12, 31) + dt.timedelta(i) for i in range(9)]
    todos = {(v.INDICE[e], "x"): _viagens(n, 0b111111111) for e, n in v.MINIMOS.items() if e != "ST"}
    acabou = {"de": "2026-12-30", "dias": 9, "conta": {e: [0 if e == "ST" else n] * 9 for e, n in v.MINIMOS.items()}}
    acabou["conta"]["ST"][:2] = [5599, 5599]  # ainda tinha a 30 e a 31, dias que já passaram
    assert v.conferir(todos, dias, acabou)["ST"] == [0] * 9
    assert "STCP: sem horário publicado" in capsys.readouterr().out
    # o ficheiro anterior tinha viagens para esses dias: a recolha veio incompleta
    acabou["conta"]["ST"] = [5599] * 9
    with pytest.raises(SystemExit):
        v.conferir(todos, dias, acabou)
    # sem ficheiro anterior não há como saber
    with pytest.raises(SystemExit):
        v.conferir(todos, dias)


def test_ler_cabecalho_ignora_um_ficheiro_estragado(tmp_path):
    f = tmp_path / "x.bin"
    f.write_bytes(b"nada")
    assert v.ler_cabecalho(f) is None
    assert v.ler_cabecalho(tmp_path / "falta.bin") is None


def test_dias_de_comparacao():
    dias = [dt.date(2026, 12, 31) + dt.timedelta(i) for i in range(3)]
    assert v.dias_de_comparacao(dias) == [dt.date(2027, 1, 8)]
    # 25 de dezembro e 1 de janeiro calham ambos a uma sexta-feira
    assert v.dias_de_comparacao([dt.date(2026, 12, 25)]) == [dt.date(2027, 1, 8)]
    assert v.dias_de_comparacao([dt.date(2026, 12, 26)]) == []
