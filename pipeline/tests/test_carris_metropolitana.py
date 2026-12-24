import io
import json
import zipfile
from datetime import date, datetime, timezone

import pytest

from pipeline import carris_metropolitana as cm


def test_codificar_como_a_google():
    # O exemplo da documentação do "encoded polyline" (latitude e longitude × 100 000)
    assert cm.codificar([(3850000, -12020000), (4070000, -12095000), (4325200, -12645300)]) == "_p~iF~ps|U_ulLnnqC_mqNvxq`@"


def test_simplificar_tira_os_pontos_alinhados():
    reta = [(x, 0) for x in range(100)]
    assert cm.simplificar(reta) == [(0, 0), (99, 0)]
    curva = [(0, 0), (50, 40), (100, 0)]
    assert cm.simplificar(curva) == curva


def test_nome_paragem():
    assert cm.nome_paragem("BELA VISTA (R AFONSO ALBUQUERQUE 9)", "Bela Vista ( Rua Afonso Albuquerque 9 )") == "Bela Vista (R Afonso Albuquerque 9)"
    # O nome para leitura em voz alta tem acentos só de pronúncia: não se usa
    assert cm.nome_paragem("Bº ESTEVAL (R EÇA QUEIROZ)R J GOMES FERR", "Bairro Estevál ( Rua Eça Queiroz ) Rua J Gomes Ferreira") == "Bº Esteval (R Eça Queiroz) R J Gomes Ferr"
    assert cm.nome_paragem("Av.  D. João II", "Avenida") == "Av. D. João II"


def test_dia_de_referencia_e_a_proxima_quarta_com_horarios():
    datas = {"20261216", "20261223"}
    assert cm.dia_de_referencia(datas, date(2026, 12, 14)) == "20261216"
    assert cm.dia_de_referencia(datas, date(2026, 12, 17)) == "20261223"
    assert cm.dia_de_referencia(set(), date(2026, 12, 14)) is None


def _csv(cabecalho, linhas):
    return "\n".join([",".join(cabecalho)] + [",".join(str(c) for c in l) for l in linhas]) + "\n"


def _gtfs(n_linhas=310, n_paragens=5010, metros=False):
    z = io.BytesIO()
    with zipfile.ZipFile(z, "w") as f:
        f.writestr("feed_info.txt", _csv(["feed_version"], [["v1"]]))
        f.writestr("stops.txt", _csv(
            ["stop_id", "stop_lat", "stop_lon", "stop_name", "tts_stop_name", "location_type", "municipality_name"],
            [[f"{k:06d}", 38.7 + (k % 50) / 1000, -9.1 - (k // 50) / 1000, f"Paragem {k}", "", 0, "Lisboa" if k % 2 else "Almada"] for k in range(n_paragens)]))
        f.writestr("routes.txt", _csv(["route_id", "route_short_name", "route_long_name", "route_color"],
                                      [[f"R{k}", f"{1000 + k}", f"A - B{k}", "C61D23"] for k in range(n_linhas)]))
        f.writestr("calendar_dates.txt", _csv(["service_id", "date", "exception_type"], [["DU", "20261216", 1], ["FDS", "20261219", 1]]))
        viagens = []
        for k in range(n_linhas):
            viagens += [[f"R{k}", "DU", f"T{k}a", f"S{k}", f"P{k}", 0], [f"R{k}", "DU", f"T{k}b", f"S{k}", f"P{k}", 0], [f"R{k}", "FDS", f"T{k}c", f"S{k}", f"P{k}", 0]]
        f.writestr("trips.txt", _csv(["route_id", "service_id", "trip_id", "shape_id", "pattern_id", "direction_id"], viagens))
        formas = []
        for k in range(n_linhas):
            for s in range(3):
                formas.append([f"S{k}", 38.70 + s / 100, -9.10, s + 1, (s * 1500 if metros else s * 1.5)])
        f.writestr("shapes.txt", _csv(["shape_id", "shape_pt_lat", "shape_pt_lon", "shape_pt_sequence", "shape_dist_traveled"], formas))
        f.writestr("stop_times.txt", _csv(["trip_id", "stop_id", "stop_sequence", "departure_time"],
                                          [[f"T{k}{v}", f"{(k * 3 + j) % n_paragens:06d}", j, f"{8 + (v == 'b') * 4}:{j * 3:02d}:00"]
                                           for k in range(n_linhas) for v in "abc" for j in range(3)]))
    return z.getvalue()


@pytest.mark.parametrize("metros", [False, True])
def test_ler_gtfs(metros):
    resumo, tracados, percursos = cm.ler_gtfs(_gtfs(metros=metros), date(2026, 12, 14))
    assert resumo["versao"] == "v1" and resumo["dia_referencia"] == "2026-12-16"
    assert len(resumo["linhas"]) == 310 and len(resumo["paragens"]["ids"]) == 5010
    # [número, nome, cor, extensão em km, viagens no dia de referência, paragens]
    assert resumo["linhas"][0] == ["1000", "A - B0", "#C61D23", 3.0, 2, 3]
    assert [m[:2] for m in resumo["municipios"]] == [["1106", "Lisboa"], ["1503", "Almada"]]
    assert resumo["paragens"]["linhas"][0] == 1
    assert len(tracados["linhas"]["1000"]["t"]) == 1 and tracados["linhas"]["1000"]["p"] == [0, 1, 2]
    # Percursos de quarta-feira: as duas viagens fazem o mesmo percurso; 3 minutos entre paragens
    assert percursos["dia_referencia"] == "2026-12-16"
    assert percursos["percursos"][0] == ["1000", 2, [0, 1, 2], [0, 3, 6]]


def test_recusa_respostas_estranhas():
    with pytest.raises(cm.RespostaInvalida):
        cm.ler_gtfs(_gtfs(n_linhas=10), date(2026, 12, 14))
    with pytest.raises(cm.RespostaInvalida):
        cm.ler_gtfs(_gtfs(n_paragens=100), date(2026, 12, 14))


def test_recolher_grava_os_dois_ficheiros(tmp_path, monkeypatch):
    monkeypatch.setattr(cm, "SAIDA", tmp_path / "cm.json")
    monkeypatch.setattr(cm, "SAIDA_TRACADOS", tmp_path / "tracados.json")
    monkeypatch.setattr(cm, "SAIDA_PERCURSOS", tmp_path / "percursos.json")
    conteudo = _gtfs()

    class Cliente:
        def obter(self, url, **k):
            assert url == cm.GTFS
            return type("R", (), {"conteudo": conteudo})()

    # Dia fixo: os horários de exemplo só têm a quarta-feira 16 dez. 2026 (com o dia real, o teste deixava de
    # passar depois dessa data)
    agora = datetime(2026, 12, 14, 12, 0, tzinfo=timezone.utc)
    assert cm.recolher(forcar=True, cliente=Cliente(), agora=agora) is True
    d = json.loads((tmp_path / "cm.json").read_text(encoding="utf-8"))
    assert d["licenca"] == "CC BY 4.0" and d["verificado"] == d["atualizado"]
    assert "1000" in json.loads((tmp_path / "tracados.json").read_text(encoding="utf-8"))["linhas"]
    assert json.loads((tmp_path / "percursos.json").read_text(encoding="utf-8"))["percursos"]
    assert cm.recolher(forcar=True, cliente=Cliente(), agora=agora) is False
