"""As votações da ONU: a leitura do ficheiro da Assembleia Geral, dos votos do Conselho de Segurança e os títulos em português."""
import json
import re
from pathlib import Path

import pytest

from pipeline import titulos_onu as t
from pipeline import votos_onu as v

DADOS = Path(__file__).resolve().parents[2] / "data" / "organizacoes"
CABECA = "undl_id,ms_code,ms_name,ms_vote,date,session,resolution,draft,committee_report,meeting,title,agenda_title,subjects,total_yes,total_no,total_abstentions,total_non_voting,total_ms,undl_link"


def linha(uid, codigo, nome, voto, res, titulo, conta=",,"):
    return f'{uid},{codigo},{nome},{voto},2025-12-0{uid},80,{res},,,,"{titulo}",,,{conta},,,'


def test_edicao_e_a_mais_recente():
    assert v.edicao('a href="2025_02_19_votes_ga.csv" b 2026_10_15_votes_ga.csv') == "2026_10_15_votes_ga.csv"
    assert v.edicao("nada") is None


def test_assembleia_uma_letra_por_pais():
    texto = "\n".join([CABECA, linha(1, "PRT", "PORTUGAL", "Y", "A/RES/80/1", "Question of Palestine : resolution / adopted by the General Assembly", "2,0,1"), linha(1, "FRA", "FRANCE", "A", "A/RES/80/1", "x", "2,0,1"),
                       linha(1, "USA", "UNITED STATES", "", "A/RES/80/1", "x", "2,0,1"), linha(2, "FRA", "FRANCE", "N", "A/RES/80/2", "Oceans", "0,1,0")])
    d = v.ler_assembleia(texto)
    p = {c: "".join(x[-1][i] for x in d["votos"]) for i, c in enumerate(d["paises"])}
    assert p == {"PT": "Y-", "FR": "AN", "US": "X-"} and d["votos"][0][:7] == ["2025-12-01", "A/RES/80/1", 0, 2, 0, 1, 1]
    assert d["titulos"][0][0] == "Question of Palestine"
    with pytest.raises(ValueError, match="por reconhecer"):
        v.ler_assembleia("\n".join([CABECA, linha(1, "ZZZ", "ATLANTIS", "Y", "A/RES/80/1", "x")]))


def test_resolucoes_do_conselho():
    def r(n, codigo, voto):
        return {"resolution": f"S/RES/{n} (2012)", "ms_code": codigo, "ms_vote": voto, "date": 1328313600000, "description": "on the situation in Timor-Leste", "agenda": "", "undl_id": 9}
    a, b, c = v.resolucoes([r(1, "PRT", "Y"), r(1, "CHN", "A"), r(2, "PRT", "X"), r(2, "CHN", "X"), r(3, "PRT", "Y"), r(3, "CHN", "Y")])
    assert (a[4], a[6], a[8]) == ("M", ["CN"], ["CN", "PT"]) and (b[4], b[7]) == ("S", []) and c[4] == "U"


def test_projetos_que_nao_passaram():
    projetos = [{"date": 1328313600000, "yes": "Portugal", "no": "China, Russian Federation", "abstain": "", "draft": "S/2012/77", "topic": "Syria", "agenda_item": "", "outcome": "Not adopted (veto)"},
                {"date": 1328313600000, "yes": "France", "no": "", "abstain": "Togo", "draft": "S/2013/1", "topic": "Syria", "agenda_item": "", "outcome": "Not adopted"},
                {"date": 1328313600000, "yes": "France", "no": "", "abstain": "", "draft": "S/2013/2", "topic": "Syria", "agenda_item": "", "outcome": "Adopted by majority"}]
    x = v.chumbados(projetos, [])
    assert [(a[1], a[4], a[5], a[6]) for a in x] == [("S/2012/77", "V", ["CN", "RU"], []), ("S/2013/1", "F", [], ["TG"])]


def test_titulos_com_regras():
    assert t.limpar("Oceans : resolution / adopted by the General Assembly") == "Oceans"
    assert t.pais("Algeria") == "Argélia"
    assert t.da_assembleia("Admission of the Republic of South Sudan to membership in the United Nations") == "Novo membro da ONU: Sudão do Sul"
    assert t.da_assembleia("Programme budget for the biennium 2012-2013") == "Orçamento da ONU para 2012\u20112013"
    assert t.do_conselho("on extension of the mandate of the UN Integrated Mission in Timor-Leste (UNMIT)") == "Timor\u2011Leste: prolongamento da missão da ONU (UNMIT)"


def test_os_ficheiros_das_votacoes():
    a, c = (json.loads((DADOS / f"onu-{x}.json").read_text(encoding="utf-8")) for x in ("assembleia", "conselho"))
    pt, n = a["paises"].index("PT"), len(a["paises"])
    assert len(a["votos"]) >= 5730 and len(set(a["paises"])) == n and a["edicao"] >= "2026-10-15"
    for dia, res, i, sim, nao, abst, registo, letras in a["votos"]:
        assert len(letras) == n and set(letras) <= set("YNAX-") and 0 <= i < len(a["titulos"]) and registo > 0, res
        # Antes de 14 de dezembro de 1955, Portugal não era membro
        assert (letras[pt] == "-") == (dia < "1955-12-14"), (dia, res)
    # As contas da ONU batem certo com os votos país a país em quase todas; as exceções vêm assim da fonte
    mal = sum((x[3], x[4], x[5]) != tuple(x[7].count(k) for k in "YNA") for x in a["votos"])
    assert mal / len(a["votos"]) < 0.05, mal
    assert sum(1 for x in a["titulos"] if not x[1]) / len(a["titulos"]) < 0.03
    # O Conselho: todas as resoluções, da primeira à última, sem faltar nenhuma
    assert [int(x[1]) for x in c["resolucoes"]] == list(range(1, len(c["resolucoes"]) + 1)) and len(c["resolucoes"]) >= 2829
    for x in [*c["resolucoes"], *c["chumbados"]]:
        assert x[4] in "UMSVF" and re.fullmatch(r"\d{4}-\d\d-\d\d", x[0]) and (not x[8] or set(x[5] + x[6] + x[7]) <= set(x[8])), x[1]
    # Os títulos não falam do que já se disse que não entra no site nem trazem restos de inglês
    assert not [x[1] for x in a["titulos"] if x[1] and re.search(r"\b(the|of|and|resolution)\b", x[1])]
