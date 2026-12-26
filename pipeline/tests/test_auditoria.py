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


def test_uma_fonte_que_nao_responde_deixa_de_ser_perguntada(monkeypatch, tmp_path):
    from types import SimpleNamespace

    from pipeline import auditoria

    feitas = []
    definicoes = [SimpleNamespace(id=f"s{i}", slug=f"s{i}", por_confirmar=False, fonte=SimpleNamespace(adaptador="ine" if i % 2 else "eurostat", parametros={})) for i in range(20)]

    def uma(d, _raiz, _cliente, _origem=None):
        feitas.append(d.id)
        falhou = d.fonte.adaptador == "ine"
        return auditoria.Linha(slug=d.slug, id=d.id, fonte=d.fonte.adaptador, url="x", periodo_site=None, valor_site=None, resultado="erro" if falhou else "ok")

    monkeypatch.setattr(auditoria.catalogo, "carregar", lambda _f: definicoes)
    monkeypatch.setattr(auditoria, "_auditar_uma", uma)
    linhas = auditoria.auditar(tmp_path, {"ine", "eurostat"}, cliente=object())
    assert len(linhas) == 20
    assert len([x for x in feitas if int(x[1:]) % 2]) == auditoria.FALHAS_SEGUIDAS
    assert len([x for x in feitas if not int(x[1:]) % 2]) == 10


def test_escalas_do_ine_diferentes_para_os_mesmos_valores(tmp_path):
    """O INE publica uma versão nova de um indicador sem a escala dos milhares: a auditoria avisa."""
    from pipeline.auditoria import escalas_ine

    pasta = tmp_path / "data" / "ine"
    pasta.mkdir(parents=True)

    def gravar(codigo, potencia, valor, nuts):
        doc = {"codigo": codigo, "meta": {"IndicadorNome": f"Despesa em investigação (€) por Localização geográfica (NUTS - {nuts}); Anual - INE", "UnidadeMedida": "Euro (€)", "Potencia10": str(potencia)},
               "valores": [{"Dados": {"2023": [{"geocod": "PT", "valor": str(valor)}]}}]}
        (pasta / f"{codigo}.json").write_text(json.dumps(doc), encoding="utf-8")

    gravar("9900001", 3, 4541043.9, 2013)
    gravar("9900002", 3, 4541043.9, 2024)
    assert escalas_ine(tmp_path) == []
    gravar("9900002", 0, 4541043.9, 2024)
    assert len(escalas_ine(tmp_path)) == 1


def test_escalas_do_ine_nos_dados_do_site():
    from pathlib import Path

    from pipeline.auditoria import escalas_ine

    assert escalas_ine(Path(__file__).resolve().parents[2]) == []
