"""Portugal na NATO e na ONU: a leitura das tabelas em Excel e dos dados abertos, e os ficheiros que o site usa."""
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import pytest

from pipeline import organizacoes as o

WEB = Path(__file__).resolve().parents[2] / "web"
DADOS = Path(__file__).resolve().parents[2] / "data" / "organizacoes"


def test_tabela_le_os_dois_blocos_e_ignora_as_notas():
    # Como as dá pipeline.folhas: os números com casas decimais e as linhas só até à última célula preenchida
    cabeca = [None, *map(float, range(2014, 2025)), "2025e"]
    f = [["Table 6"], cabeca, ["Portugal*", *[1.0] * 12], ["NATO Europe and Canada†", *[2.0] * 11], cabeca, ["Portugal", *[300.4567] * 12], ["Notas: Portugal", "x"]]
    anos, a = o.tabela(f)
    assert anos == list(range(2014, 2026)) and a["PT"] == [1.0] * 12 and a["aliados"][-1] is None
    assert o.tabela(f, 1)[1] == {"PT": [300.457] * 12}


def test_missoes_somam_homens_e_mulheres_por_mes():
    antes = [{"Date": 957139200000, "Mission": "UNTAET", "Troops": 700, "Observers": None, "Civilian_Police": 41}]
    depois = [{"last_reporting_date": 1790726400000, "mission_acronym": "MINUSCA", "male_personnel": 100, "female_personnel": 20}, {"last_reporting_date": 1790726400000, "mission_acronym": "MINUSCA", "male_personnel": 5, "female_personnel": None}]
    d = o.missoes(antes, depois)
    assert d["meses"] == ["2000-05", "2026-09"] and d["series"] == {"UNTAET": [741, 0], "MINUSCA": [0, 125]}


def test_quota_reparte_as_escalas_pelos_anos():
    assert o.quota([["Member State", 1956.0, 2025.0], [None, 1957.0, 2026.0], [None, None, 2027.0], ["Portugal", 0.25, 0.328]]) == [[1956, 0.25], [1957, 0.25], [2025, 0.328], [2026, 0.328], [2027, 0.328]]


def test_quotas_reconhece_os_nomes_da_tabela():
    linhas = [["Member State", None, 2025.0, 2026.0], [None, None, 1.0, 1.0], ["Germany a/", None, 5.0, 5.692], ["United Kingdom of Great Britain and Northern Ireland", None, 3.0, 3.991], ["Netherlands (Kingdom of the)", None, 1.0, 1.298], ["Total", None, 100.0, 100.0]]
    assert o.quotas(linhas, 2026) == {"ano": 2026, "paises": [["DE", 5.692], ["GB", 3.991], ["NL", 1.298]]}
    assert o.quotas(linhas, 2030)["ano"] == 2026


def test_quadro_de_honra():
    html = "<tr><td>8</td><td>Portugal</td><td>10,500,804</td><td>9-Jan-26</td></tr>"
    assert o.pago(html) == {"dolares": 10500804, "dia": "2026-01-09"}
    assert o.pago("<td>Spain</td>") is None


def test_uma_fonte_avariada_nao_estraga_a_outra(tmp_path, monkeypatch):
    monkeypatch.setattr(o, "PASTA", tmp_path)
    monkeypatch.setattr(o, "nato", lambda c, h: (_ for _ in ()).throw(ValueError("mudou")))
    monkeypatch.setattr(o, "onu", lambda c, h: {"quota": []})
    monkeypatch.setattr(o, "votacoes", lambda c, h: {"lido": "hoje"})
    with pytest.raises(ValueError, match="nato: mudou"):
        o.recolher(forcar=True, cliente=object())
    assert (tmp_path / "onu.json").exists() and not (tmp_path / "nato.json").exists()


def test_os_ficheiros_do_site():
    n, u = (json.loads((DADOS / f"{x}.json").read_text(encoding="utf-8")) for x in ("nato", "onu"))
    assert len(n["anos"]) >= 13 and all(len(v) == len(n["anos"]) for v in n["pib"].values()) and len([k for k in n["pib"] if len(k) == 2]) == 31
    # A Islândia não tem forças armadas e não entra nas tabelas: 31 dos 32 aliados
    for k in range(len(n["anos"])):
        soma = [n["fatias"][f][k] for f in ("equipamento", "pessoal", "infraestruturas", "outros")]
        assert None in soma or abs(sum(soma) - 100) < 0.2, n["anos"][k]
    c = u["conselho"]
    assert all(len(m) == 15 and sum(p for _, p in m) == 5 for m in c["mesas"].values())
    assert {int(d[:4]) for d in c["presidencias"]} <= set(c["anos"])
    assert len(u["quotas"]["paises"]) == 193 and abs(sum(v for _, v in u["quotas"]["paises"]) - 100) < 0.05 and dict(u["quotas"]["paises"])["PT"] == dict(map(tuple, u["quota"]))[u["quotas"]["ano"]]
    assert all(len(s) == len(u["paz"]["meses"]) for s in u["paz"]["series"].values()) and sum(u["vetos"]["por"].values()) >= u["vetos"]["total"]


def test_a_pagina_da_nato_bate_certo():
    t = (WEB / "lib" / "nato.ts").read_text(encoding="utf-8")
    adesoes = [re.findall(r'"([A-Z]{2})"', p) for p in re.findall(r'ano: \d{4}, paises: \[([^\]]+)\]', t)]
    todos = [p for a in adesoes for p in a]
    assert len(adesoes[0]) == 12 and "PT" in adesoes[0] and len(todos) == len(set(todos)) == 32
    n = json.loads((DADOS / "nato.json").read_text(encoding="utf-8"))
    assert set(todos) - {"IS"} == {k for k in n["pib"] if len(k) == 2}
    # De 1971 a 2013, um ano a seguir ao outro; os dados do Excel continuam em 2014
    a = json.loads((DADOS / "nato-antes.json").read_text(encoding="utf-8"))
    assert a["anos"] == list(range(1971, 2014)) and n["anos"][0] == 2014 and set(a["pib"]) <= set(n["pib"])
    assert all(len(v) == len(a["anos"]) and all(x is None or 0.3 < x < 8 for x in v) for v in a["pib"].values())
    # Só estes valores são de antes da adesão: a NATO publicou‑os, e o site não os mostra
    entrou = {p: int(ano) for ano, ps in re.findall(r'ano: (\d{4}), paises: \[([^\]]+)\]', t) for p in re.findall(r'"([A-Z]{2})"', ps)}
    assert {c for c, v in a["pib"].items() if len(c) == 2 for ano, x in zip(a["anos"], v) if x is not None and ano < entrou[c]} == {"ES", "ME", "MK"}
    # Quem dirige: cada um começa no ano em que o anterior acaba, ou no seguinte
    fita = [(int(a), None if b == "null" else int(b)) for a, b in re.findall(r"de: (\d{4}), ate: (\d{4}|null)", t)]
    assert len(fita) == 14 and fita[-1][1] is None and all(0 <= b[0] - a[1] <= 1 for a, b in zip(fita, fita[1:]))


def test_os_recortes_das_sedes():
    for f in ("nato", "onu"):
        p = WEB / "lib" / f"{f}.ts"
        if not p.exists():
            continue
        i, larg, alt = re.search(r'id: "(\w+)", nome: "Sede.*?recorte: \[(\d+), (\d+)\]', p.read_text(encoding="utf-8")).groups()
        d = (WEB / "public" / "maquetes" / f"{i}-recorte.webp").read_bytes()
        assert (int(larg), int(alt)) == tuple(int.from_bytes(d[k:k + 3], "little") + 1 for k in (24, 27)), i


def test_a_onu_atualiza_o_que_responde_e_guarda_o_que_recusa(tmp_path, monkeypatch):
    monkeypatch.setattr(o, "PASTA", tmp_path)
    recusa = lambda *a: (_ for _ in ()).throw(ValueError("HTTP 403"))  # noqa: E731
    monkeypatch.setattr(o, "contribuicoes", recusa)
    monkeypatch.setattr(o.votos_onu, "assembleia", recusa)
    monkeypatch.setattr(o.votos_onu, "conselho", lambda c, linhas, antes: {"resolucoes": [["2026-12-20"]], "chumbados": []})
    mesa = [{"year": a, "security_council_member": "Portugal", "category": "Elected"} for a in (1979, 1997, 2011, 2027)]
    vetos = [{"date": 1790726400000, **dict.fromkeys(o.PERMANENTES, 0)}] * 270
    monkeypatch.setattr(o, "_linhas", lambda c, nome, *a: {"DPPA-SCMembership": mesa, "DPPA-SCVETOES": vetos}.get(nome, []))
    monkeypatch.setattr(o, "missoes", lambda a, b: {})
    hoje = datetime(2026, 12, 27, tzinfo=timezone.utc)
    with pytest.raises(ValueError, match="403"):  # sem nada guardado, a falha tem de se ver
        o.onu(object(), hoje)
    (tmp_path / "onu.json").write_text(json.dumps({"atualizado": "2026-12-25", "quota": [[2026, 0.328]], "quotas": {"ano": 2026}, "pago": None}), encoding="utf-8")
    (tmp_path / "onu-assembleia.json").write_text(json.dumps({"edicao": "2026-10-15", "votos": [["2026-09-17"]]}), encoding="utf-8")
    d = o.onu(object(), hoje)
    assert d["quota"] == [[2026, 0.328]] and d["quotasLidas"] == "2026-12-25" and d["vetos"]["total"] == 270
    v = o.votacoes(object(), hoje)
    assert v["conselho"]["ultima"] == "2026-12-20" and v["assembleia"]["edicao"] == "2026-10-15"
    # Uma parte recusada não conta como lida: volta-se a tentar na execução seguinte
    assert d["recusou"] and v["recusou"]
    monkeypatch.setattr(o, "nato", lambda c, h: {})
    assert o.recolher(forcar=True, cliente=object(), agora=hoje)
    u = json.loads((tmp_path / "onu.json").read_text(encoding="utf-8"))
    assert u["lido"] == "" and "recusou" not in u and json.loads((tmp_path / "nato.json").read_text(encoding="utf-8"))["lido"]
