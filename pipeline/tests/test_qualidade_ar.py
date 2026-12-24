import io
import struct
from datetime import datetime, timezone

import pyarrow as pa
import pyarrow.parquet as pq

from pipeline import qualidade_ar as q


def dbf(linhas, campos=(("codigo_est", 20), ("nome_estac", 30), ("data_fim", 8), ("latitude", 19), ("longitude", 19), ("rede_nome", 30))):
    cabeca = 32 + 32 * len(campos) + 1
    tamanho = 1 + sum(t for _, t in campos)
    b = bytearray(struct.pack("<BBBBIHH", 3, 126, 12, 13, len(linhas), cabeca, tamanho) + b"\0" * 20)
    for nome, t in campos:
        b += nome.encode().ljust(11, b"\0") + b"C" + b"\0" * 4 + bytes([t, 0]) + b"\0" * 14
    b += b"\x0d"
    for linha in linhas:
        b += b" " + b"".join(str(linha.get(nome, "")).encode().ljust(t) for nome, t in campos)
    return bytes(b)


def test_le_a_tabela_das_estacoes():
    linhas = q.ler_dbf(dbf([{"codigo_est": "STA-PT01053", "nome_estac": "Avintes", "latitude": "4.10981870000e+01", "longitude": "-8.55435100000e+00", "rede_nome": "Norte"}]))
    assert linhas[0]["nome_estac"] == "Avintes" and float(linhas[0]["latitude"]) == 41.098187


def test_estacao_do_ponto():
    assert q.estacao_do_ponto("SPO-PT01024_00008_100.parquet") == "PT01024"
    assert q.estacao_do_ponto("PT/SPO-PT01024_00008_100") == "PT01024"


def test_medicoes_em_utc_e_so_validas():
    t = pa.table({
        "Start": [datetime(2026, 12, 13, 15), datetime(2026, 12, 13, 16), datetime(2026, 12, 13, 17)],
        "Value": [10.0, None, 30.0],
        "Unit": ["ug.m-3", "ug.m-3", "ug.m-3"],
        "Validity": [1, 1, -1],
        "AggType": ["hour", "hour", "hour"],
    })
    buf = io.BytesIO()
    pq.write_table(t, buf)
    m = q.medicoes(buf.getvalue(), datetime(2026, 12, 13, 0, tzinfo=timezone.utc))
    # 15h na Europa Central são 14h UTC; o valor vazio e o inválido ficam de fora
    assert m == [("2026-12-13T14", 10.0)]


def horas_de(dias):
    return {f"2026-03-{d:02d}T{h:02d}": v for d, vs in dias.items() for h, v in enumerate(vs)}


def test_conta_os_dias_acima_do_limite():
    h = horas_de({1: [60.0] * 24, 2: [48.0] * 24, 3: [10.0] * 24, 4: [90.0] * 10})  # o dia 4 tem poucas horas: não conta
    c = q.conta_do_ano("PM10", h, 90)
    assert (c["d50"], c["d45"]) == (1, 2)
    assert q.conta_do_ano("PM10", h, 200) is None  # menos de 75 % das horas


def test_ozono_pela_media_de_oito_horas():
    # Sete horas a 200 no meio de um dia a 60: a média de oito horas chega a 182,5; uma só hora alta não chega a 120
    dia = [60.0] * 10 + [200.0] * 7 + [60.0] * 7
    c = q.conta_do_ano("O3", horas_de({1: dia, 2: [60.0] * 12 + [200.0] + [60.0] * 11}), 48)
    assert c == {"d120": 1, "h180": 8, "h240": 0}


def test_horas_de_azoto_acima_de_200():
    assert q.conta_do_ano("NO2", horas_de({1: [201.0] + [30.0] * 23}), 24)["h200"] == 1
