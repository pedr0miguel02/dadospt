"""Meteorologia (pipeline/meteorologia.py): avisos, perigo de incêndio e precipitação do IPMA.

Os dados abaixo têm a estrutura dos ficheiros do IPMA; os valores são FICTÍCIOS.
"""

from __future__ import annotations

import pytest

from pipeline import meteorologia as m


def test_avisos():
    lista = [
        {"idAreaAviso": "BGC", "awarenessTypeName": "Nevoeiro", "awarenessLevelID": "yellow", "startTime": "2026-12-12T02:00:00", "endTime": "2026-12-14T12:00:00", "text": "Persistência  superior a 48 horas."},
        {"idAreaAviso": "LSB", "awarenessTypeName": "Vento", "awarenessLevelID": "green", "startTime": "2026-12-12T00:00:00", "endTime": "2026-12-13T00:00:00", "text": ""},
        {"idAreaAviso": "MCN", "awarenessTypeName": "Agitação Marítima", "awarenessLevelID": "orange", "startTime": "2026-07-01T10:00:00", "endTime": "2026-07-01T20:00:00", "text": ""},
        {"idAreaAviso": "XYZ", "awarenessTypeName": "Vento", "awarenessLevelID": "red", "startTime": "2026-12-12T00:00:00", "endTime": "2026-12-13T00:00:00", "text": ""},
    ]
    r = m.avisos(lista)
    assert [(a["area"], a["regiao"], a["nivel"]) for a in r] == [("MCN", "30", "laranja"), ("BGC", "04", "amarelo")]
    # Hora de Lisboa → UTC (inverno: igual; verão: menos uma hora)
    assert r[1]["inicio"] == "2026-12-12T02:00:00Z" and r[0]["inicio"] == "2026-07-01T09:00:00Z"
    assert r[1]["texto"] == "Persistência superior a 48 horas."


def test_perigo_incendio():
    d = {"dataPrev": "2026-12-12", "local": {f"{k:04d}": {"data": {"rcm": 1 + k % 5}, "dico": f"{k:04d}"} for k in range(101, 400)}}
    r = m.perigo_incendio(d)
    assert r["data"] == "2026-12-12" and r["valores"]["0101"] == 2 and len(r["valores"]) == 299
    with pytest.raises(ValueError):
        m.perigo_incendio({"local": {}})


def test_precipitacao_acumula():
    csv = (
        "time,zname,zid,mean_maxprate,mean_tp\n"
        "2026-12-10 00:00:00+00:00,Águeda,0101,3.6,0.32\n"
        "2026-12-11 00:00:00+00:00,Águeda,0101,1.6,12.06\n"
        "2026-12-11 00:00:00+00:00,Lisboa,1106,1.6,4\n"
    )
    novo = m.precipitacao(csv)
    assert novo == {"2026-12-10": {"0101": 0.3}, "2026-12-11": {"0101": 12.1, "1106": 4.0}}
    antigo = {"datas": ["2026-12-09", "2026-12-10"], "concelhos": {"0101": [5.0, 9.9], "1106": [1.0, None]}}
    s = m.juntar_precipitacao(antigo, novo)
    assert s["datas"] == ["2026-12-09", "2026-12-10", "2026-12-11"]
    assert s["concelhos"]["0101"] == [5.0, 0.3, 12.1]  # o dia que o IPMA voltou a publicar substitui o antigo
    assert s["concelhos"]["1106"] == [1.0, None, 4.0]


def test_precipitacao_so_ultimos_dias():
    antigo = {"datas": [f"2026-10-{d:02d}" for d in range(1, 31)], "concelhos": {"0101": [1.0] * 30}}
    s = m.juntar_precipitacao(antigo, {"2026-11-01": {"0101": 2.0}}, dias_guardados=10)
    assert s["datas"][0] == "2026-10-22" and s["datas"][-1] == "2026-11-01" and len(s["concelhos"]["0101"]) == 10


def test_previsao_uv_mar_sismos():
    from pipeline import meteorologia as m

    assert m.regiao_do_local(1110600) == "11" and m.regiao_do_local(2310300) == "30" and m.regiao_do_local(3420300) == "20"
    locais = [{"globalIdLocal": 1110600, "local": "Lisboa", "latitude": "38.7", "longitude": "-9.1"}]
    p = m.previsao(locais, {"1110600": [
        {"forecastDate": "2026-12-12", "tMin": "6.2", "tMax": "14.5", "precipitaProb": "0.0", "idWeatherType": 1, "classWindSpeed": 1, "predWindDir": "NE"},
        {"forecastDate": "2026-12-13", "tMin": -99, "tMax": "15", "precipitaProb": "80", "idWeatherType": 9, "classWindSpeed": 2, "predWindDir": "S"},
    ]})
    assert p["datas"] == ["2026-12-12", "2026-12-13"] and p["locais"][0]["regiao"] == "11"
    assert p["valores"]["1110600"] == [[6.2, 14.5, 0.0, 1, 1, "NE"], [None, 15.0, 80.0, 9, 2, "S"]]
    assert m.indice_uv([{"data": "2026-12-12", "globalIdLocal": 1110600, "iUv": "1.8"}, {"data": "2026-12-12", "globalIdLocal": 1, "iUv": "-99"}]) == {"2026-12-12": {"1110600": 1.8}}
    mar = m.estado_do_mar([{"globalIdLocal": 1110526, "local": "Lisboa, costa", "latitude": "38.6", "longitude": "-9.3"}],
                          [{"forecastDate": "2026-12-12", "data": [{"globalIdLocal": 1110526, "waveHighMin": "0.6", "waveHighMax": "1.0", "wavePeriodMin": "5", "wavePeriodMax": "7", "predWaveDir": "NW", "sstMin": "15", "sstMax": "16"}]}])
    assert mar["valores"]["1110526"] == [[0.6, 1.0, 5.0, 7.0, "NW", 15.0, 16.0]]
    s = m.sismos({7: [{"time": "2026-12-12T06:40:25", "magnitud": "2.5", "obsRegion": "W  Cascais", "lat": "38.7", "lon": "-9.6", "magType": "L", "depth": 10, "sensed": True, "degree": "II", "local": "Cascais (Lisboa)"},
                      {"time": "2026-12-11T06:40:25", "magnitud": "-99", "obsRegion": "x"}]})
    assert len(s) == 1 and s[0]["sentido"] and s[0]["intensidade"] == "II" and s[0]["area"] == "Continente e Madeira"


def test_temperatura():
    csv = (
        "time,zname,zid,mean_maxt2m,mean_meant2m,mean_mint2m\n"
        "2026-12-10 00:00:00+00:00,Águeda,0101,15.24,9.9,6.13\n"
        "2026-12-11 00:00:00+00:00,Águeda,0101,14,9,-1.26\n"
        "2026-12-11 00:00:00+00:00,Lisboa,1106,,12,10\n"
        "2026-12-11 00:00:00+00:00,Porto,1312,3,5,8\n"
    )
    r = m.temperatura(csv)
    assert r == {"2026-12-10": {"0101": [6.1, 15.2]}, "2026-12-11": {"0101": [-1.3, 14.0]}}
    serie = m.juntar_precipitacao({"datas": ["2026-12-09"], "concelhos": {"0101": [[1.0, 2.0]]}}, r, 2)
    assert serie == {"datas": ["2026-12-10", "2026-12-11"], "concelhos": {"0101": [[6.1, 15.2], [-1.3, 14.0]]}}


def _jsonstat(regioes: list[str], anos: list[int]) -> dict:
    meses = [f"{a}-{k:02d}" for a in anos for k in range(1, 13)]
    d = {"id": ["freq", "indic_nrg", "geo", "time"], "size": [1, 2, len(regioes), len(meses)], "updated": "2026-05-08T11:00:00+0200", "value": {},
         "dimension": {"freq": {"category": {"index": {"M": 0}}}, "indic_nrg": {"category": {"index": {"HDD": 0, "CDD": 1}}},
                       "geo": {"category": {"index": {g: i for i, g in enumerate(regioes)}}}, "time": {"category": {"index": {x: i for i, x in enumerate(meses)}}}}}
    for m_ in range(2):
        for g in range(len(regioes)):
            for t in range(len(meses)):
                d["value"][str(m_ * len(regioes) * len(meses) + g * len(meses) + t)] = 1000 * m_ + 10 * g + t / 100
    return d


def test_clima_graus_dia():
    from pipeline import clima

    regioes = ["PT"] + [f"PT{c}" for c in clima.SUB_REGIOES]
    d = _jsonstat(regioes, list(range(1980, 2025)))
    d["value"].pop("0")
    r = clima.ler(d)
    assert r["anos"][0] == "1980" and len(r["regioes"]) == 25 and len(r["regioes"]["PT"]["CDD"]) == 45 * 12
    assert r["regioes"]["PT"]["HDD"][0] is None and r["regioes"]["111"]["CDD"][0] == 1010.0
    with pytest.raises(ValueError):
        clima.ler(_jsonstat(["PT"], list(range(1980, 2025))))
