"""De onde vem e para onde vai cada voo: o que se tira do arquivo do adsb.lol e o ficheiro que o site lê."""
import gzip
import json

from pipeline import rotas_voos as R

AP = {
    "LPPT": {"iata": "LIS", "nome": "Lisbon", "local": "Lisbon", "pais": "PT", "lon": -9.136, "lat": 38.781, "pes": 374.0},
    "LFPO": {"iata": "ORY", "nome": "Orly", "local": "Paris", "pais": "FR", "lon": 2.359, "lat": 48.723, "pes": 291.0},
    "LPCS": {"iata": "CAT", "nome": "Cascais", "local": "Cascais", "pais": "PT", "lon": -9.355, "lat": 38.725, "pes": 326.0},
    "LIRF": {"iata": "FCO", "nome": "Fiumicino", "local": "Rome", "pais": "IT", "lon": 12.239, "lat": 41.8, "pes": 14.0},
    "EDDF": {"iata": "FRA", "nome": "Frankfurt", "local": "Frankfurt", "pais": "DE", "lon": 8.543, "lat": 50.026, "pes": 364.0},
}
ROTAS = {**{f"XXX{i}": ["LPPT", "LFPO"] for i in range(1, 12)}, "TAP444": ["LPPT", "LFPO"], "AZA9": ["LIRF", "EDDF"], "TAP0044": ["LPPT", "LFPO"], "TAP50": ["LFPO", "LPPT", "LIRF"]}


def trace(*pontos, voo_no_chao="TAP999", voo="TAP0444 "):
    t = []
    for i, (lon, lat, alt, perna) in enumerate(pontos):
        t.append([i * 60.0, lat, lon, alt, 400, 40.0, 2 if perna else 0, 0, {"flight": voo_no_chao if alt == "ground" else voo}])
    return gzip.compress(json.dumps({"icao": "4951d3", "timestamp": 1.0, "trace": t}).encode())


IDA = [(-9.13, 38.78, "ground", True), (-9.13, 38.79, "ground", False), (-9.13, 38.8, "ground", False), (-9.1, 38.9, 3000, False), (-8.0, 40.0, 30000, False), (-3.0, 44.0, 36000, False), (2.36, 48.70, 900, False)]


def test_a_viagem_vai_de_uma_pista_a_outra_e_o_numero_e_o_do_ar():
    v = R.viagens(trace(*IDA))
    assert len(v) == 1 and v[0]["voo"] == "TAP444"
    assert R.vistas_do_dia(v, R.Pistas(AP, ROTAS), ROTAS) == {"TAP444": "LPPTLFPO"}


def test_so_contam_as_viagens_das_regioes_portuguesas_e_a_lista_so_completa_as_que_combinam():
    longe = [(12.2, 41.8, "ground", True), (12.0, 43.0, 20000, False), (10.0, 46.0, 36000, False), (8.55, 50.0, 1000, False)]
    assert R.viagens(trace(*longe)) == []
    meio = R.viagens(trace((-8.0, 40.0, 30000, True), (-7.5, 40.5, 30000, False), (-3.0, 44.0, 36000, False), (2.36, 48.70, 900, False)))
    assert len(meio) == 1 and R.vistas_do_dia(meio, R.Pistas(AP, ROTAS), ROTAS) == {"TAP444": "lpptLFPO"}
    # Captado longe do caminho da lista: não veio de Lisboa
    desvio = R.viagens(trace((-16.0, 33.0, 30000, True), (-12.0, 38.0, 30000, False), (-3.0, 44.0, 36000, False), (2.36, 48.70, 900, False)))
    assert R.vistas_do_dia(desvio, R.Pistas(AP, ROTAS), ROTAS) == {"TAP444": "----LFPO"}
    assert R.viagens(b"nada") == []


def test_a_pista_e_a_comercial_mais_perto_e_so_a_baixa_altitude():
    p = R.Pistas(AP, ROTAS)
    assert p.perto([-9.25, 38.75, 900]) == "LPPT"  # Cascais está mais perto, mas não tem voos comerciais
    assert p.perto([-9.136, 38.781, 9000]) is None
    assert p.perto([-9.136, 38.781, None]) is None


def test_o_numero_do_voo():
    assert [R.normalizar(v) for v in ("TAP0444 ", "TAP00", "RYR9XK", "CSDXY", "N123AB", "TAP")] == ["TAP444", "TAP0", "RYR9XK", None, None, None]


def test_o_ficheiro_do_site():
    dias = {f"2026-12-{d}": {"TAP444": "LPPTLFPO", "TAP1": "LPPTLIRF", "XXX1": "lpptLFPO", "XXX2": "lpptLFPO"} for d in range(20, 27)}
    dias["2026-12-27"] = {"TAP444": "LPPTEDDF", "XXX2": "----LFPO"}
    dias["2026-12-28"] = {"TAP444": "LPPTEDDF", "TAP1": "LPPTLIRF", "TAP7": "LPPTLIRF", "XXX3": "LPPTLFPO", "XXX4": "lpptLFPO"}
    f = R.montar(dias, AP, ROTAS, {"LPPT": ["Lisboa", "PT"]})
    assert (f["de"], f["ate"]) == ("2026-12-20", "2026-12-28")
    assert f["rotas"] == {
        "TAP1": "LPPTLIRF",
        "TAP444": "LPPTLFPOLPPTEDDF",  # a habitual primeiro, e a nova ao segundo dia
        "XXX1": "LPPTLFPO",  # viu-se chegar vários dias e a lista diz de onde
        "XXX3": "LPPTLFPO",  # visto um só dia, mas é o que a lista diz
    }, "ficam de fora o que a lista contraria (XXX2) e o que só se viu um dia (TAP7, XXX4)"
    assert f["aeroportos"]["LPPT"] == ["Lisboa", "PT", "LIS", -9.136, 38.781] and f["aeroportos"]["LFPO"][0] == "Paris"


def test_uma_viagem_desviada_nao_muda_a_rota_habitual():
    dias = {f"2026-12-{d}": {"TAP444": "LPPTLFPO"} for d in range(10, 28)}
    dias["2026-12-19"] = {"TAP444": "LPPTEDDF"}
    assert R.montar(dias, AP, ROTAS, {})["rotas"]["TAP444"] == "LPPTLFPO"


def test_os_nomes_em_portugues_nao_se_repetem():
    outros = json.loads(R.OUTROS_NOMES.read_text(encoding="utf-8"))
    assert all(len(k) == 4 and len(v) == 2 and len(v[1]) == 2 for k, v in outros.items())
    assert R.ler_nomes()["LPPT"][0] == "Lisboa"
