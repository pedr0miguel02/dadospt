import io
import json
import zipfile
from datetime import date, datetime, timezone

import pytest

from pipeline import gtfs
from pipeline import redes_transportes as rt


def _csv(cabecalho, linhas):
    return "\n".join([",".join(cabecalho)] + [",".join(str(c) for c in l) for l in linhas]) + "\n"


def test_nome_proprio():
    assert gtfs.nome_proprio("AV.ALIADOS - HOSP. S. JOÃO") == "Av. Aliados - Hosp. S. João"
    assert gtfs.nome_proprio("HOSPITAL DE S.JOÃO") == "Hospital de S. João"
    assert gtfs.nome_proprio("S.TA CATARINA") == "S.ta Catarina"
    assert gtfs.nome_proprio("L.GO 1º DEZEMBRO") == "L.go 1º Dezembro"
    assert gtfs.nome_proprio("BOAVISTA-VILA D'ESTE") == "Boavista-Vila d'Este"
    assert gtfs.nome_proprio("ESC. EB 2/3 S REIS") == "Esc. EB 2/3 S Reis"
    assert gtfs.nome_proprio("CAMPANHÃ (TIC)") == "Campanhã (TIC)"
    assert gtfs.nome_proprio("Casa da Música") == "Casa da Música"


def test_dia_de_referencia_recua_num_plano_acabado():
    datas = {"20261118", "20261125", "20261126"}
    assert gtfs.dia_de_referencia(datas, date(2026, 12, 14)) == "20261125"
    assert gtfs.dia_de_referencia(datas, date(2026, 12, 14), recuar=False) is None
    assert gtfs.dia_de_referencia(datas, date(2026, 11, 19)) == "20261125"


def test_servicos_por_dia_junta_calendario_e_excecoes():
    z = io.BytesIO()
    with zipfile.ZipFile(z, "w") as f:
        f.writestr("calendar.txt", _csv(["service_id", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "start_date", "end_date"],
                                        [["U", 1, 1, 1, 1, 1, 0, 0, "20261214", "20261220"]]))
        f.writestr("calendar_dates.txt", _csv(["service_id", "date", "exception_type"], [["U", "20261216", 2], ["F", "20261216", 1]]))
    d = gtfs.servicos_por_dia(zipfile.ZipFile(z))
    assert d["20261214"] == {"U"} and d["20261216"] == {"F"} and "20261219" not in d


def _metro():
    z = io.BytesIO()
    with zipfile.ZipFile(z, "w") as f:
        f.writestr("stops.txt", _csv(["stop_id", "stop_name", "stop_lat", "stop_lon", "location_type", "parent_station"],
                                     [["E1", "ALAMEDA", 38.737, -9.134, 1, ""], ["E1a", "Alameda", 38.737, -9.134, 0, "E1"],
                                      ["E2", "Arroios", 38.733, -9.134, "", ""], ["E3", "Anjos", 38.726, -9.135, "", ""],
                                      ["X", "Saída", 38.72, -9.13, 2, "E1"]]))
        f.writestr("routes.txt", _csv(["route_id", "route_short_name", "route_long_name", "route_color"],
                                      [["V", "Vd", "Verde", "00cc99"], ["W", "Bx", " - ", "ffcc00"]]))
        f.writestr("calendar.txt", _csv(["service_id", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "start_date", "end_date"],
                                        [["U", 1, 1, 1, 1, 1, 0, 0, "20261201", "20261231"]]))
        f.writestr("trips.txt", _csv(["route_id", "service_id", "trip_id", "shape_id", "direction_id"],
                                     [["V", "U", "t1", "s1", 0], ["V", "U", "t2", "s1", 0], ["V", "U", "t3", "s2", 1], ["W", "U", "t4", "s1", 0]]))
        f.writestr("shapes.txt", _csv(["shape_id", "shape_pt_lat", "shape_pt_lon", "shape_pt_sequence"],
                                      [["s1", 38.737, -9.134, 1], ["s1", 38.726, -9.135, 2], ["s2", 38.726, -9.135, 1], ["s2", 38.737, -9.134, 2]]))
        f.writestr("stop_times.txt", _csv(["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"],
                                          [["t1", "11:00:00", "11:00:00", "E1a", 1], ["t1", "11:01:30", "11:01:40", "E2", 2], ["t1", "11:03:00", "11:03:00", "E3", 3],
                                           ["t2", "07:00:00", "07:00:00", "E1a", 1], ["t2", "07:02:00", "07:02:00", "E2", 2], ["t2", "07:05:00", "07:05:00", "E3", 3],
                                           ["t3", "12:00:00", "12:00:00", "E3", 1], ["t3", "12:03:00", "12:03:00", "E1", 2],
                                           ["t4", "12:00:00", "12:00:00", "E1a", 1], ["t4", "12:04:00", "12:04:00", "E3", 2]]))
    return z.getvalue()


def test_ler_rede_metro():
    rede = rt.Rede("Metro", "Op", "lisboa", "metro", "p", "d", "CC BY 4.0", "u", 3, 2, lambda c: [])
    dados, horario = rt.ler_rede(_metro(), date(2026, 12, 14), rede, "metro-teste")
    assert dados["rede"] == "metro-teste" and dados["dia_referencia"] == "2026-12-16" and dados["valido_ate"] == "2026-12-31"
    # A plataforma conta como a estação; a saída fica de fora; os nomes em maiúsculas arrumam-se
    assert dados["paragens"]["nomes"] == ["Alameda", "Arroios", "Anjos"]
    assert [l[0] for l in dados["linhas"]] == ["Bx", "Verde"]
    verde = next(l for l in dados["linhas"] if l[0] == "Verde")
    assert verde[1] == "Linha Verde: Alameda – Anjos" and verde[2] == "#00CC99" and verde[4] == 3 and verde[5] == 3
    assert verde[3] == pytest.approx(1.2, abs=0.1)  # medida no traçado (sem extensão publicada)
    # O traçado partilhado também serve a linha Bx
    assert len(dados["tracados"]["Bx"]["t"]) == 1
    # O horário: cada percurso com a linha, as estações, os tempos em meios minutos e as partidas com os dias
    k = [l[0] for l in dados["linhas"]].index("Verde")
    ps = {(tuple(p[1]), tuple(p[2])): p for p in horario["percursos"] if p[0] == k}
    assert ps[((0, 1, 2), (3, 3, 6))][3] == [11 * 120, 0] and ps[((0, 1, 2), (4, 4, 10))][3] == [7 * 120, 0]
    assert ps[((2, 0), (6,))][3] == [12 * 120, 0]
    # Dezembro inteiro mais 17 dias de janeiro: só dias úteis e, depois do fim do plano, a mesma semana repetida
    dias = int(horario["mascaras"][0], 16)
    assert horario["de"] == "2026-12-01" and horario["dias"] == 48
    assert dias >> 0 & 1 and not dias >> 4 & 1 and dias >> 30 & 1 and dias >> 34 & 1 and not dias >> 32 & 1


def test_recolher_rede_grava_os_dois_ficheiros(tmp_path, monkeypatch):
    monkeypatch.setattr(rt, "PASTA", tmp_path)
    conteudo = _metro()
    rede = rt.Rede("Metro", "Op", "lisboa", "metro", "p", "d", "CC BY 4.0", "u", 3, 2, lambda c: ["https://exemplo.pt/gtfs.zip"])
    monkeypatch.setitem(rt.REDES, "metro-teste", rede)

    class Cliente:
        def obter(self, url, **k):
            assert url == "https://exemplo.pt/gtfs.zip"
            return type("R", (), {"conteudo": conteudo})()

    agora = datetime(2026, 12, 14, 12, tzinfo=timezone.utc)
    assert rt.recolher_rede("metro-teste", True, Cliente(), agora) is True
    d = json.loads((tmp_path / "metro-teste.json").read_text(encoding="utf-8"))
    assert d["licenca"] == "CC BY 4.0" and d["gtfs"] == "https://exemplo.pt/gtfs.zip" and d["verificado"] == d["atualizado"]
    assert json.loads((tmp_path / "metro-teste-horario.json").read_text(encoding="utf-8"))["percursos"]
    assert rt.recolher_rede("metro-teste", True, Cliente(), agora) is False
    # Verificado há menos de 24 horas: nada a fazer
    assert rt.recolher_rede("metro-teste", False, Cliente(), agora) is False


def test_metro_do_porto_usa_o_ficheiro_da_pagina_e_o_mais_recente_do_portal():
    class Cliente:
        def obter(self, url, params=None, **k):
            if url.endswith("/pages/337"):
                return type("R", (), {"texto": '<a href="/uploads/google_transit_12_2026.zip">GTFS</a>'})()
            assert url.endswith("/api/3/action/package_show") and params == {"id": "horarios-paragens-e-rotas-metro-porto"}
            corpo = {"result": {"resources": [{"format": "ZIP", "created": "2026-11-16", "url": "https://x/novo.zip"},
                                              {"format": "ZIP", "created": "2026-09-04", "url": "https://x/velho.zip"},
                                              {"format": "PDF", "created": "2026-12-01", "url": "https://x/doc.pdf"}]}}
            return type("R", (), {"texto": json.dumps(corpo)})()

    assert rt.REDES["metro-porto"].descobrir(Cliente()) == ["https://www.metrodoporto.pt/uploads/google_transit_12_2026.zip", "https://x/novo.zip"]


def test_recusa_gtfs_estranhos():
    rede = rt.Rede("Metro", "Op", "lisboa", "metro", "p", "d", "CC BY 4.0", "u", 30, 2, lambda c: [])
    with pytest.raises(gtfs.GtfsInvalido):
        rt.ler_rede(_metro(), date(2026, 12, 14), rede)
    with pytest.raises(gtfs.GtfsInvalido):
        rt.ler_rede(b"isto nao e um zip", date(2026, 12, 14), rede)
