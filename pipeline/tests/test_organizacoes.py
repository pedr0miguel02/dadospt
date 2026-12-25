"""Portugal na NATO e na ONU: a leitura das tabelas em Excel e dos dados abertos, e os ficheiros que o site usa."""
import io
import json
import re
from pathlib import Path

import openpyxl
import pytest

from pipeline import organizacoes as o

WEB = Path(__file__).resolve().parents[2] / "web"
DADOS = Path(__file__).resolve().parents[2] / "data" / "organizacoes"


def test_tabela_le_os_dois_blocos_e_ignora_as_notas():
    f = openpyxl.Workbook().active
    f.append(["Table 6"]); f.append([None, *range(2014, 2025), "2025e"]); f.append(["Portugal*", *[1.0] * 12]); f.append(["NATO Europe and Canada†", *[2.0] * 11, None])
    f.append([None, *range(2014, 2025), "2025e"]); f.append(["Portugal", *[300.4567] * 12]); f.append(["Notas: Portugal", "x"])
    anos, a = o.tabela(f)
    assert anos == list(range(2014, 2026)) and a["PT"] == [1.0] * 12 and a["aliados"][-1] is None
    assert o.tabela(f, 1)[1] == {"PT": [300.457] * 12}


def test_votos_juntam_as_adotadas_e_as_chumbadas():
    adotadas = [
        {"resolution": "S/RES/446 (1979)", "ms_vote": "Y", "date": 291081600000, "agenda": "Territories occupied by Israel", "description": "", "total_no": 0, "total_abstentions": 3},
        {"resolution": "S/RES/1160 (1998)", "ms_vote": "Y", "date": 891302400000, "agenda": "Kosovo", "description": "", "total_no": 0, "total_abstentions": 1},
        {"resolution": "S/RES/1200 (1998)", "ms_vote": "X", "date": 904521600000, "agenda": "sem votação", "description": "", "total_no": 0, "total_abstentions": 0},
    ]
    projetos = [
        {"date": 891302400000, "yes": "Portugal, France", "no": "", "abstain": "China", "resolution": "1160 (1998)", "draft": "S/1998/284", "topic": "Kosovo", "agenda_item": "", "outcome": "Adopted by majority"},
        {"date": 1328313600000, "yes": "Portugal", "no": "China, Russian Federation", "abstain": "", "resolution": None, "draft": "S/2012/77", "topic": "Syria", "agenda_item": "", "outcome": "Not adopted (veto)"},
        {"date": 1328313600000, "yes": "France", "no": "", "abstain": "", "resolution": None, "draft": "S/2013/1", "topic": "", "agenda_item": "", "outcome": "Not adopted"},
    ]
    v = o.votos(adotadas, projetos)
    assert [x[1] for x in v] == ["446", "1160", "S/2012/77"]
    assert [x[3] for x in v] == ["M", "M", "V"] and v[1][6] == ["China"] and v[2][5] == ["China", "Russian Federation"]


def test_missoes_somam_homens_e_mulheres_por_mes():
    antes = [{"Date": 957139200000, "Mission": "UNTAET", "Troops": 700, "Observers": None, "Civilian_Police": 41}]
    depois = [{"last_reporting_date": 1790726400000, "mission_acronym": "MINUSCA", "male_personnel": 100, "female_personnel": 20}, {"last_reporting_date": 1790726400000, "mission_acronym": "MINUSCA", "male_personnel": 5, "female_personnel": None}]
    d = o.missoes(antes, depois)
    assert d["meses"] == ["2000-05", "2026-09"] and d["series"] == {"UNTAET": [741, 0], "MINUSCA": [0, 125]}


def test_quota_reparte_as_escalas_pelos_anos():
    livro = openpyxl.Workbook(); f = livro.active
    f.append(["Member State", 1956, 2025]); f.append([None, 1957, 2026]); f.append([None, None, 2027]); f.append([None, None, None]); f.append(["Portugal", 0.25, 0.328])
    b = io.BytesIO(); livro.save(b)
    assert o.quota(b.getvalue()) == [[1956, 0.25], [1957, 0.25], [2025, 0.328], [2026, 0.328], [2027, 0.328]]


def test_quadro_de_honra():
    html = "<tr><td>8</td><td>Portugal</td><td>10,500,804</td><td>9-Jan-26</td></tr>"
    assert o.pago(html) == {"dolares": 10500804, "dia": "2026-01-09"}
    assert o.pago("<td>Spain</td>") is None


def test_uma_fonte_avariada_nao_estraga_a_outra(tmp_path, monkeypatch):
    monkeypatch.setattr(o, "PASTA", tmp_path)
    monkeypatch.setattr(o, "nato", lambda c, h: (_ for _ in ()).throw(ValueError("mudou")))
    monkeypatch.setattr(o, "onu", lambda c, h: {"votos": []})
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
    assert all(v[4] in "YNA" and v[3] in "UMVF" and int(v[0][:4]) in c["anos"] for v in u["votos"])
    assert all(len(s) == len(u["paz"]["meses"]) for s in u["paz"]["series"].values()) and sum(u["vetos"]["por"].values()) >= u["vetos"]["total"]


def test_a_pagina_da_nato_bate_certo():
    t = (WEB / "lib" / "nato.ts").read_text(encoding="utf-8")
    adesoes = [re.findall(r'"([A-Z]{2})"', p) for p in re.findall(r'ano: \d{4}, paises: \[([^\]]+)\]', t)]
    todos = [p for a in adesoes for p in a]
    assert len(adesoes[0]) == 12 and "PT" in adesoes[0] and len(todos) == len(set(todos)) == 32
    n = json.loads((DADOS / "nato.json").read_text(encoding="utf-8"))
    assert set(todos) - {"IS"} == {k for k in n["pib"] if len(k) == 2}
    # De 1971 a 2013, um ano a seguir ao outro; os dados do Excel continuam em 2014
    antes = [tuple(map(float, x)) for x in re.findall(r"\[(\d{4}), ([\d.]+), ([\d.]+), ([\d.]+)\]", t)]
    assert [int(a[0]) for a in antes] == list(range(1971, 2014)) and n["anos"][0] == 2014
    assert all(1 < v < 8 for a in antes for v in a[1:])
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
