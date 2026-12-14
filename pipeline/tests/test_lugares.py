import json
from datetime import datetime, timezone

import pytest

from pipeline import lugares as lg


def _b(item, nome, tipo, links, lon=-9.16, lat=38.76):
    return {"i": {"value": f"http://www.wikidata.org/entity/{item}"}, "l": {"value": nome}, "k": {"value": tipo},
            "links": {"value": str(links)}, "c": {"value": f"Point({lon} {lat})"}}


CAIXA = (-9.5, 38.4, -8.4, 39.1)


def test_ler_junta_os_tipos_e_filtra_os_pouco_conhecidos():
    r = {"results": {"bindings": [
        _b("Q1", "Estádio José Alvalade", "Monumento", 39), _b("Q1", "Estádio José Alvalade", "Estádio", 39),
        _b("Q2", "Igreja pequena", "Monumento", 2), _b("Q3", "Museu do Azulejo", "Museu", 17),
        _b("Q4", "Longe", "Museu", 5, lon=-7.0), _b("Q5", "Jardim", "Parque", 1),
    ]}}
    l = lg.ler(r, CAIXA)
    # Um lugar com dois tipos fica com o preferido; monumentos com menos de 3 páginas e parques com 1 ficam de fora
    assert l == [["Estádio José Alvalade", "Estádio", -9.16, 38.76, 39], ["Museu do Azulejo", "Museu", -9.16, 38.76, 17]]


def test_ler_recusa_respostas_estranhas():
    with pytest.raises(lg.RespostaInvalida):
        lg.ler({"erro": 1}, CAIXA)


def test_recolher_grava_cada_regiao(tmp_path, monkeypatch):
    monkeypatch.setattr(lg, "PASTA", tmp_path)
    monkeypatch.setattr(lg, "REGIOES", {"lisboa": {"caixa": CAIXA, "minimo": 2}})

    class Cliente:
        def obter(self, url, params=None, cabecalhos=None, **k):
            assert url == lg.SPARQL and "wikibase:box" in params["query"] and params["format"] == "json"
            corpo = {"results": {"bindings": [_b("Q1", "Estádio da Luz", "Estádio", 49), _b("Q3", "Museu", "Museu", 3)]}}
            return type("R", (), {"texto": json.dumps(corpo)})()

    agora = datetime(2026, 12, 14, tzinfo=timezone.utc)
    assert lg.recolher(forcar=True, cliente=Cliente(), agora=agora) is True
    d = json.loads((tmp_path / "lugares-lisboa.json").read_text(encoding="utf-8"))
    assert d["licenca"] == "CC0 1.0" and d["lugares"][0][0] == "Estádio da Luz"
    assert lg.recolher(forcar=True, cliente=Cliente(), agora=agora) is False
    assert lg.recolher(forcar=False, cliente=Cliente(), agora=agora) is False
