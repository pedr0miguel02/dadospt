"""Agenda da AR e comissões (pipeline/parlamento_agenda.py). Estrutura da AR, valores FICTÍCIOS."""

from __future__ import annotations

import json
from datetime import date, datetime, timezone

import pytest

from pipeline import parlamento_agenda as pa


def _evento(seccao, dia, hora="15:00:00", titulo="Plenário", sub="Reunião n.º 1", texto=None, **extra):
    return {"Section": seccao, "EventStartDate": dia, "EventStartTime": hora, "EventEndTime": "23:59:00", "Title": titulo,
            "Subtitle": sub, "InternetText": texto, "Id": 1, "Local": "Plenário", "PostPlenary": False, **extra}


ORDEM = (
    "&lt;p&gt;ORDEM DO DIA&lt;/p&gt;&lt;p&gt;15:00&lt;/p&gt;&lt;p&gt;Interpelação ao Governo n.º 7/XVII/2.ª (L)&lt;/p&gt;"
    "&lt;p&gt;A influência dos casinos&lt;/p&gt;&lt;p&gt;DEBATE&lt;/p&gt;&lt;p&gt;PSD&lt;/p&gt;&lt;p&gt;17 m 30&lt;/p&gt;"
    "&lt;p&gt;Total&lt;/p&gt;&lt;p&gt;Nota:&lt;/p&gt;&lt;p&gt;Texto que não entra&lt;/p&gt;"
)


def test_pontos_do_plenario():
    assert pa.pontos_do_plenario(ORDEM) == ["Interpelação ao Governo n.º 7/XVII/2.ª (L)", "A influência dos casinos"]
    # "Debate setorial com a presença…" é um ponto; "DEBATE" sozinho não
    texto = "&lt;p&gt;Debate setorial com a presença do Ministro da Saúde&lt;/p&gt;&lt;p&gt;Debate setorial com os ministros&lt;/p&gt;"
    assert pa.pontos_do_plenario(texto) == ["Debate setorial com a presença do Ministro da Saúde"]
    assert pa.pontos_do_plenario(None) == []


def test_agenda_filtra_e_ordena():
    eventos = [
        _evento("Plenário", "17/12/2026", texto=ORDEM),
        _evento("Comissões Parlamentares", "17/12/2026", "14:00:00", "Comissão de Saúde", "Reunião n.º 26", texto="Audição de uma pessoa"),
        _evento("Visitas ao Palácio de S. Bento", "17/12/2026", "10:00:00", "Escola X"),
        _evento("Plenário", "01/12/2026"),  # mais de uma semana antes: sai
    ]
    r = pa.agenda(eventos, date(2026, 12, 13))
    assert [e["tipo"] for e in r] == ["comissao", "plenario"]
    assert r[1]["pontos"][0].startswith("Interpelação")
    # Das comissões não sai a ordem de trabalhos (pode ter nomes de particulares)
    assert "pontos" not in r[0] and "Audição" not in str(r[0])
    assert r[0]["inicio"] == "14:00" and r[0]["fim"] is None


def _membro(nome, gp, tipo="Efetivo", ativo=True, cargo=None):
    return {"depNomeParlamentar": nome, "depGP": [{"gpSigla": gp, "gpDtFim": None, "gpDtInicio": "2025-06-03"}],
            "depSituacao": [{"sioTipMem": tipo, "sioDes": "Ativo" if ativo else "Inativo", "sioDtFim": None}],
            "depCargo": [{"carDes": cargo, "carDtFim": None}] if cargo else None}


def test_comissoes():
    orgaos = {"Comissoes": [{
        "DetalheOrgao": {"idOrgao": 1.0, "nomeSigla": "Comissão de Saúde ", "numeroOrgao": 9.0},
        "HistoricoComposicao": [_membro("A", "PSD", cargo="Presidente"), _membro("B", "PS", cargo="Vice-Presidente"), _membro("C", "PSD"),
                                _membro("D", "CH", tipo="Suplente"), _membro("E", "CH", ativo=False)],
        "Reunioes": [{"reuDataHora": "2026-12-10 15:00"}, {"reuDataHora": "2026-12-17 14:00"}],
    }, {
        "DetalheOrgao": {"idOrgao": 2.0, "nomeSigla": "Comissão Parlamentar de Inquérito ao Exemplo", "numeroOrgao": 16.0},
        "HistoricoComposicao": [_membro("F", "IL")], "Reunioes": [],
    }]}
    r = pa.comissoes(orgaos, date(2026, 12, 13))
    s = r[0]
    assert s["nome"] == "Comissão de Saúde" and s["tipo"] == "permanente"
    assert s["membros"] == {"PSD": 2, "PS": 1} and s["suplentes"] == 1
    assert s["presidente"] == {"nome": "A", "grupo": "PSD"} and s["vices"] == [{"nome": "B", "grupo": "PS"}]
    assert s["reunioes"] == 1 and s["ultima"] == "2026-12-10" and s["proxima"] == "2026-12-17 14:00"
    assert r[1]["tipo"] == "inquerito"


def test_uma_parte_a_falhar_nao_impede_a_outra(monkeypatch):
    lidas = []

    def falha(*_):
        raise ValueError("agenda recusada")

    monkeypatch.setattr(pa, "_recolher_agenda", falha)
    monkeypatch.setattr(pa, "_recolher_comissoes", lambda *_: lidas.append(1) or True)
    with pytest.raises(ValueError, match="agenda recusada"):
        pa.recolher(cliente=object())
    assert lidas == [1]


def test_agenda_sem_alteracoes_grava_so_o_dia_da_leitura(monkeypatch, tmp_path):
    saida = tmp_path / "agenda.json"
    monkeypatch.setattr(pa, "SAIDA_AGENDA", saida)
    monkeypatch.setattr(pa, "_ficheiro", lambda *a, **k: (None, [{}]))
    monkeypatch.setattr(pa, "agenda", lambda *_: [{"id": 1}])
    dia1, dia2 = (datetime(2026, 12, d, 9, tzinfo=timezone.utc) for d in (21, 22))
    assert pa._recolher_agenda(None, dia1, dia1.date()) is True
    assert pa._recolher_agenda(None, dia2, dia2.date()) is False
    d = json.loads(saida.read_text(encoding="utf-8"))
    assert (d["atualizado"][:10], d["lido"][:10]) == ("2026-12-21", "2026-12-22")
