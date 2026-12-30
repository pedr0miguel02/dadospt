"""Os horários do mapa «Em movimento» (pipeline/viagens.py). Só corre onde estão as dependências de requirements-viagens.lock."""
import datetime as dt
import gzip
import io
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


@pytest.mark.parametrize("bruto,emp,certo", [
    ("ISMAI", "MP", "ISMAI"), ("11 Esc. ALFREDO DA SILVA", "TB", "Esc. Alfredo da Silva"), ("71 TERMINAL Circulação", "TB", "Terminal Circulação"),
    ("6 Av. J.J. FERNANDES (VIA Bº PALMEIRAS)", "TB", "Av. J.J. Fernandes (via Bº Palmeiras)"), ("CAMBEDO (Chaves)", "FL", "Cambedo (Chaves)"),
    ("Funchal|VIA RAPIDA", "SI", "Funchal pela Via Rápida"), ("Boa Morte|via Moreno", "SI", "Boa Morte via Moreno"), ("Circular | Canedo", "UN", "Circular: Canedo"),
    ("Alhos Vedros | Circular via Arroteias", "CM", "Alhos Vedros (circular via Arroteias)"), ("Arouca (CCT)", "UN", "Arouca (CCT)"),
])
def test_nome_do_destino(bruto, emp, certo):
    assert v.nome_do_destino(bruto, emp) == certo


def test_destino_dos_barcos():
    assert v.barco_circular((1, 2, 3), ["Trafaria", "Porto Brandão", "Belém"]) == "Belém"
    assert v.barco_circular((1, 2, 3, 1), ["Cais do Sodré", "Seixal", "Barreiro", "Cais do Sodré"]) == "Circular por Seixal e Barreiro"
    assert v.barco_circular((1, 2, 3, 1, 2, 3), ["A", "B", "C"] * 2) == "Circular por A, B e C"


def _viagem(emp, parte, mascara=0b1111, paragens=("a", "b"), passo=60):
    ch = [parte + passo * i for i in range(len(paragens))]
    return v.Viagem(emp, "1", "x", 0, list(paragens), ch, list(ch), None, mascara, 0)


def test_paragem_noutro_ponto_do_pais_sai_da_viagem():
    onde = {"a": ("A", -8.80, 38.53), "b": ("B", -8.81, 38.53), "c": ("Sacavém", -9.11, 38.79), "d": ("D", -8.81, 38.526), "e": ("E", -8.814, 38.524)}
    x = _viagem("CM", 0, paragens="abcde")
    assert v.sem_paragens_impossiveis([x], onde) == 1
    assert x.paragens == list("abde") and x.chega == [0, 60, 180, 240] and x.parte == x.chega
    # Um expresso que demora o tempo certo a lá chegar fica como está
    y = _viagem("CM", 0, paragens="abcde", passo=2400)
    assert v.sem_paragens_impossiveis([y], onde) == 0 and len(y.paragens) == 5


def test_greve_tira_so_as_viagens_do_periodo():
    dias = [dt.date(2026, 12, 30) + dt.timedelta(i) for i in range(4)]
    fora = [[int(dt.datetime(2026, 12, 31, 20, tzinfo=dt.timezone.utc).timestamp()), int(dt.datetime(2027, 1, 1, 6, tzinfo=dt.timezone.utc).timestamp())]]
    cedo, tarde, noite, outra = _viagem("CP", 5 * 3600), _viagem("CP", 21 * 3600), _viagem("CP", 25 * 3600), _viagem("FT", 21 * 3600)
    assert v.tirar_greves([cedo, tarde, noite, outra], dias, [{"e": "CP", "fora": fora}]) == 3
    assert (cedo.mascara, tarde.mascara, noite.mascara, outra.mascara) == (0b1011, 0b1101, 0b1101, 0b1111)


def test_greves_guardadas_citam_o_aviso_oficial(tmp_path):
    for g in v.ler_greves(v.TRANSPORTES / "greves.json"):
        assert g["a"] < g["b"] and g["u"].startswith("https://") and g["i"] and g["d"].endswith(".")
    assert v.ler_greves(tmp_path / "nada.json") == []
    f = tmp_path / "greves.json"
    f.write_text(json.dumps({"greves": [{"empresa": "CP", "aviso": ["2026-12-31T00:00", "2027-01-01T00:00"], "sem_horario": [], "titulo": "x", "texto": "x", "itinerarios": "x", "fonte": "https://jornal.pt/x"}]}))
    with pytest.raises(ValueError):
        v.ler_greves(f)


def test_portal_do_porto_em_baixo_tenta_outra_vez(monkeypatch):
    pedidos, esperas = [], []

    def abre(*_, **__):
        pedidos.append(1)
        if len(pedidos) < 3:
            raise TimeoutError("sem resposta")
        return io.BytesIO(json.dumps({"result": {"resources": [{"format": "GTFS", "name": "GTFS STCP 16-12-2026", "url": "https://dadosabertos.cm-porto.pt/gtfs.zip", "created": "2026-12-16"}]}}).encode())

    monkeypatch.setattr(v.urllib.request, "urlopen", abre)
    monkeypatch.setattr(v.time, "sleep", esperas.append)
    assert v.endereco_stcp() == "https://dadosabertos.cm-porto.pt/gtfs.zip" and len(pedidos) == 3 and esperas == [30, 60]


def test_os_carris_dos_metros_chegam_as_estacoes():
    d = json.loads((v.Path(v.__file__).parent / "viagens_metros.json").read_text(encoding="utf-8"))
    for e, limite in (("MP", 160), ("ML", 200)):
        for ch, c in d[e]["trocos"].items():
            for k, (lon, lat) in zip(map(int, ch.split("-")), (c[:2], c[-2:])):
                x, y = v.plano([d[e]["estacoes"][k][1], lon / 1e6], [d[e]["estacoes"][k][2], lat / 1e6])
                assert np.hypot(x[1] - x[0], y[1] - y[0]) < limite, (e, d[e]["estacoes"][k][0])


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
