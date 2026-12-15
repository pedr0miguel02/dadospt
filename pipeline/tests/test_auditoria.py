import json
from datetime import datetime, timezone

from pipeline.auditoria import _atualizado_na_fonte


def test_data_de_atualizacao_na_resposta_da_fonte():
    assert _atualizado_na_fonte(json.dumps({"updated": "2026-12-07T23:00:00+0100"}), "eurostat") == datetime(2026, 12, 7, 22, tzinfo=timezone.utc)
    assert _atualizado_na_fonte(json.dumps([{"DataUltimoAtualizacao": "2026-11-30"}]), "ine") == datetime(2026, 11, 30, tzinfo=timezone.utc)
    assert _atualizado_na_fonte(json.dumps({"value": {}}), "eurostat") is None
    assert _atualizado_na_fonte("não é JSON", "ine") is None


def test_semana_do_eurostat_e_a_segunda_feira_do_site():
    """Nas séries semanais, o Eurostat escreve 2026-W40 e o site a segunda-feira (2026-09-28): é o mesmo período."""
    import json

    from pipeline.auditoria import _eurostat

    doc = {
        "id": ["time"], "size": [2],
        "dimension": {"time": {"category": {"index": {"2026-W39": 0, "2026-W40": 1}}}},
        "value": {"0": 2010, "1": 2057},
    }
    periodo, valor, nota = _eurostat(json.dumps(doc), "2026-09-28")
    assert (periodo, valor, nota) == ("2026-09-28", 2057.0, "")
    # Uma semana mais recente na fonte continua a contar como mais recente
    doc["dimension"]["time"]["category"]["index"]["2026W41"] = 2
    doc["value"]["2"] = 2100
    doc["size"] = [3]
    assert _eurostat(json.dumps(doc), "2026-09-28")[:2] == ("2026-10-05", 2100.0)
