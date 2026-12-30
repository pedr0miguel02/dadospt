"""Os horários do mapa «Em movimento» (pipeline/viagens.py). Só corre onde estão as dependências de requirements-viagens.lock."""
import datetime as dt
import gzip
import json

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


def test_um_indice_estragado_nao_conta(tmp_path):
    f = tmp_path / "indice.json"
    for conteudo in (b"nada", b"[]", b"{}", b'{"v": 2}'):
        f.write_bytes(conteudo)
        assert v.ler_indice(f) is None
    assert v.ler_indice(tmp_path / "falta.json") is None


def test_dias_de_comparacao():
    dias = [dt.date(2026, 12, 31) + dt.timedelta(i) for i in range(3)]
    assert v.dias_de_comparacao(dias) == [dt.date(2027, 1, 8)]
    # 25 de dezembro e 1 de janeiro calham ambos a uma sexta-feira
    assert v.dias_de_comparacao([dt.date(2026, 12, 25)]) == [dt.date(2027, 1, 8)]
    assert v.dias_de_comparacao([dt.date(2026, 12, 26)]) == []


def _ler(ficheiro):
    """O contrário de Escritor: o cabeçalho, uma função que dá o número seguinte e outra que dá o seguinte com sinal."""
    d = gzip.decompress(ficheiro.read_bytes())
    n = int.from_bytes(d[:4], "little")
    i, fim = [8 + n], 8 + n + int.from_bytes(d[4 + n:8 + n], "little")

    def u():
        r = k = 0
        while True:
            c = d[i[0]]
            i[0] += 1
            r |= (c & 127) << k
            k += 7
            if c < 128:
                return r

    def z():
        x = u()
        return -(x + 1) // 2 if x & 1 else x // 2
    return json.loads(d[4:4 + n]), u, z, lambda: i[0] == fim, d[fim:]


@pytest.fixture
def partes(tmp_path, monkeypatch):
    """Uma rede de brincar: um metro com duas estações, um autocarro de Lisboa que passa numa delas e outro do Porto."""
    monkeypatch.setattr(v, "MINIMOS", {})
    monkeypatch.setattr(v, "ROTAS_CARRIS", {"199": "736"}, raising=False)
    dias = [dt.date(2026, 12, 28) + dt.timedelta(i) for i in range(v.DIAS)]
    paragens = [("Rato", -9.154, 38.72, ""), ("Baixa", -9.139, 38.71, ""), ("Largo", -9.15, 38.721, ""), ("Aliados", -8.611, 41.148, ""), ("Bolhão", -8.606, 41.149, "")]
    todos = (1 << v.DIAS) - 1
    ml, ca, st = v.INDICE["ML"], v.INDICE["CA"], v.INDICE["ST"]
    percursos = {
        (ml, "Amarela", 0, (0, 1)): [(36000, (0, 120), (30, 120), todos, 7, "BAIXA", None), (86000, (0, 900), (30, 900), 0b10, 8, "BAIXA", None)],
        (ca, "736", 1, (0, 2)): [(40000, (0, 60), (0, 60), 0b100, 9, "LARGO", None)],
        (ca, "736", 2, (2, 0)): [(41000, (0, 60), (0, 60), todos, 10, "RATO", None), (42000, (0, 60), (0, 60), todos, 11, "RATO", None)],
        (st, "200", 1, (3, 4)): [(3600, (0, 60), (0, 60), 0b1000, 12, "BOLHÃO", None)],
    }
    trocos = {(0, 1): (True, None), (0, 2): (False, None), (2, 0): (False, None), (3, 4): (False, np.array([[-8.611, 41.148], [-8.609, 41.15], [-8.606, 41.149]]))}
    ape = [[(2, 310.4)], [], [(0, 310.4)], [], []]
    v.escrever(tmp_path, dias, paragens, percursos, trocos, ape, dt.datetime(2026, 12, 29, 4))
    return tmp_path, json.loads((tmp_path / "indice.json").read_text(encoding="utf-8"))


def test_partes_do_indice(partes):
    pasta, ind = partes
    assert (ind["v"], ind["de"], ind["dias"], len(ind["conta"]["ML"])) == (3, "2026-12-29", 8, 8)
    assert v.partes_do_indice(ind) == {f.name for f in pasta.glob("*.bin")}
    assert list(ind["partes"]["lx"]["dias"]) == [f"2026-12-{d}" for d in (29, 30, 31)] + [f"2027-01-0{d}" for d in range(1, 6)]
    with pytest.raises(ValueError):
        v.partes_do_indice({"partes": {"lx": {"rede": "../x.bin", "pe": "", "dias": {}}}})


def test_parte_de_uma_zona_usa_as_paragens_da_base(partes):
    pasta, ind = partes
    base, u, z, fim, _ = _ler(pasta / ind["partes"]["base"]["rede"])
    assert (base["ns"], base["np"], base["nb"], base["linhas"]) == (2, 1, 0, [[v.INDICE["ML"], "Amarela"]])
    lx, u, z, fim, _ = _ler(pasta / ind["partes"]["lx"]["rede"])
    assert (lx["ns"], lx["np"], lx["nb"], lx["base"], lx["rotas"]) == (1, 2, 2, ind["partes"]["base"]["rede"], {"199": "736"})
    assert (lx["nomes"][u()], z(), z()) == ("Largo", -915000, 3872100)
    # primeiro o percurso com mais viagens; a paragem 2 é a primeira da zona, a seguir às duas da base
    a, b = [(u(), lx["nomes"][u()], u(), u(), z(), z()) for _ in range(2)]
    assert a == (0, "Rato", 2, 2, 2, -2) and b == (0, "Largo", 1, 2, 0, 2)
    _, u, z, fim, _ = _ler(pasta / ind["partes"]["lx"]["pe"])
    assert [u(), u(), u(), z(), u(), u(), u(), z(), u()] == [2, 0, 1, 2, 310, 2, 1, -2, 310] and fim()


def test_viagens_de_um_dia_com_as_da_noite_anterior(partes):
    pasta, ind = partes
    cab, u, z, fim, codigos = _ler(pasta / ind["partes"]["base"]["dias"]["2026-12-30"])
    assert cab["rede"] == ind["partes"]["base"]["rede"] and cab["codigo"] == [v.INDICE[e] for e in ("ML", "FT", "TT")]
    # a que saiu às 23:53 da véspera chega depois da meia-noite; a das dez é do próprio dia
    assert [u(), u(), u(), u(), u(), u(), z(), u(), z(), u()] == [2, 2, 870, 0, 90, 0, 86000 - 86400, 0, 36400, 1] and fim()
    assert codigos == bytes([8, 0, 0, 7, 0, 0])
    # nos dias seguintes não vão os códigos, que só servem às posições em direto
    assert _ler(pasta / ind["partes"]["base"]["dias"]["2027-01-03"])[4] == b""


def test_o_desenho_comeca_na_paragem(partes):
    pasta, ind = partes
    po, u, z, fim, _ = _ler(pasta / ind["partes"]["po"]["rede"])
    for _ in range(po["ns"]):
        u(), z(), z()
    assert [u(), u(), u(), u(), z(), z()] == [0, 1, 1, 2, 2, 1]
    assert (u(), z(), u() >> 1) == (2, 1, 3)
    assert [z() for _ in range(6)] == [0, 0, 200, 200, 300, -100] and fim()


def test_as_partes_anteriores_continuam_disponiveis(partes, tmp_path_factory):
    antes, ind = partes
    novas = tmp_path_factory.mktemp("novas")
    igual = ind["partes"]["base"]["rede"]
    (novas / igual).write_bytes((antes / igual).read_bytes())
    assert v.manter_anteriores(novas, antes) == len(v.partes_do_indice(ind)) - 1
    assert v.partes_do_indice(ind) == {f.name for f in novas.iterdir()}
    assert v.manter_anteriores(novas, tmp_path_factory.mktemp("nada")) == 0
    assert v.ler_indice(antes / "indice.json")["dias"] == 8
