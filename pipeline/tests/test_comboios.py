"""O horário dos comboios: coordenadas, dias, estações novas e o ficheiro guardado."""
import io
import json
import zipfile
from datetime import date
from pathlib import Path

import pytest

from pipeline import comboios, gtfs

DADOS = Path(__file__).resolve().parents[2] / "data" / "transportes"


def test_tm06_da_os_mesmos_metros_do_sistema_oficial():
    # Valores do EPSG:3763 calculados com a biblioteca PROJ
    for (lon, lat), (x, y) in {(-9.136, 38.781): (-87145.04, -98025.49), (-8.681, 41.248): (-45923.84, 175564.75), (-6.707, 41.857): (118419.69, 244041.83), (-7.971, 37.016): (14426.52, -294396.37)}.items():
        assert comboios.tm06(lon, lat) == pytest.approx((x, y), abs=0.05)


def test_janela_comeca_no_dia_1_e_passa_do_fim_do_mes():
    assert gtfs.janela(date(2026, 12, 27)) == (date(2026, 12, 1), 48)
    assert gtfs.janela(date(2027, 2, 1)) == (date(2027, 2, 1), 45)


def _gtfs(rotas=("AP",)):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("stops.txt", "stop_id,stop_name,stop_lat,stop_lon\n1,Lisboa,38.781,-9.136\n2,Porto,41.248,-8.681\n9,Nova - Norte,41.857,-6.707\n")
        z.writestr("routes.txt", "route_id,route_short_name\n" + "".join(f"r{i},{r}\n" for i, r in enumerate(rotas)))
        z.writestr("calendar.txt", "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nU,1,1,1,1,1,0,0,20261201,20270115\n")
        z.writestr("trips.txt", "route_id,service_id,trip_id,trip_short_name\nr0,U,t1,123\n")
        z.writestr("stop_times.txt", "trip_id,arrival_time,departure_time,stop_id,stop_sequence\nt1,23:00:00,23:00:00,1,1\nt1,24:10:00,24:11:30,2,2\nt1,25:00:00,25:00:00,9,3\n")
    return b.getvalue()


def test_ler_empresa_junta_estacao_nova_e_passa_da_meia_noite():
    novas = []
    vs, ultimo = comboios.ler_empresa(_gtfs(), "CP", {"CP:1": 0, "CP:2": 1}, novas, 2, date(2026, 12, 1), 48, (-272000.0, 290000.0))
    assert ultimo == "2027-01-15" and len(vs) == 1
    tipo, numero, dias, paragens = vs[0]
    assert (tipo, numero) == (0, "123") and [p[0] for p in paragens] == [0, 1, 2]
    assert dias & 1 and not dias >> 4 & 1  # terça-feira, 1 de dezembro, sim; sábado, 5, não
    assert novas == [["Nova-Norte", 39042, 4596]]
    h = gtfs.agrupar_horario(vs, com_numero=True)
    assert h["percursos"] == [[0, [0, 1, 2], [140, 143, 240], [23 * 120, 0, "123"]]]


def test_servico_desconhecido_para_a_recolha():
    with pytest.raises(gtfs.GtfsInvalido):
        comboios.ler_empresa(_gtfs(("XX",)), "CP", {}, [], 0, date(2026, 12, 1), 48, (0.0, 0.0))


def test_o_horario_guardado_bate_com_a_rede_guardada():
    h, f = (json.loads((DADOS / n).read_text(encoding="utf-8")) for n in ("comboios.json", "ferrovia.json"))
    n = len(f["estacoes"]) + len(h.get("novas", []))
    sem_caminho = set()
    for tipo, seq, tempos, plano in h["percursos"]:
        assert 0 <= tipo < len(h["tipos"]) and all(0 <= e < n for e in seq) and len(tempos) == 2 * (len(seq) - 1) - 1 and tempos == sorted(tempos) and len(plano) % 3 == 0
        sem_caminho |= {(min(a, b), max(a, b)) for a, b in zip(seq, seq[1:]) if f"{min(a, b)}-{max(a, b)}" not in f["caminhos"]}
    # Um horário novo pode trazer ligações que o mapa ainda não tem (ligam-se em linha reta até ao domingo seguinte), mas poucas
    assert len(sem_caminho) <= 25, sem_caminho


def test_as_portagens_guardadas_batem_com_a_tabela():
    d, t = json.loads((DADOS / "portagens.json").read_text(encoding="utf-8")), json.loads((DADOS.parents[1] / "catalogo" / "portagens.json").read_text(encoding="utf-8"))
    assert d["ano"] == t["ano"] and len(d["trocos"]) > 150
    estradas = {e["n"] for e in json.loads((DADOS / "estradas.json").read_text(encoding="utf-8"))["estradas"]}
    for estrada, nome, km, taxas, traco in d["trocos"]:
        assert estrada in estradas and 0 < km < 60, (estrada, nome, km)
        assert taxas is None or (len(taxas) == 4 and taxas == sorted(taxas) and all(0 < x < 40 for x in taxas)), (estrada, nome, taxas)


def test_radares_e_pracas_de_portagem():
    d, e, t = (json.loads((DADOS / f).read_text(encoding="utf-8")) for f in ("radares.json", "estradas.json", "portagens.json"))
    nomes = {x["n"] for x in e["estradas"]}
    assert len(d["radares"]) >= 140 and len(d["portagens"]) >= 120 and d["fonte"] == "OpenStreetMap" and len(d["lido"]) == 10
    for lon, lat, limite, media, estrada in d["radares"]:
        assert -10 < lon < -6 and 36.9 < lat < 42.2 and media in (0, 1) and estrada in nomes and (limite is None or 30 <= limite <= 120)
    for lon, lat, portico, troco, _ in d["portagens"]:
        assert -10 < lon < -6 and 36.9 < lat < 42.2 and portico in (0, 1) and t["trocos"][troco][4], "só há praças junto de troços pagos"
    assert {t["trocos"][x[3]][0] for x in d["portagens"]} >= {"A1", "A2", "A3", "A6", "A8", "Ponte Vasco da Gama"}
