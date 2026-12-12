import json
from datetime import datetime, timezone

from pipeline.auditoria import _atualizado_na_fonte


def test_data_de_atualizacao_na_resposta_da_fonte():
    assert _atualizado_na_fonte(json.dumps({"updated": "2026-12-07T23:00:00+0100"}), "eurostat") == datetime(2026, 12, 7, 22, tzinfo=timezone.utc)
    assert _atualizado_na_fonte(json.dumps([{"DataUltimoAtualizacao": "2026-11-30"}]), "ine") == datetime(2026, 11, 30, tzinfo=timezone.utc)
    assert _atualizado_na_fonte(json.dumps({"value": {}}), "eurostat") is None
    assert _atualizado_na_fonte("não é JSON", "ine") is None
