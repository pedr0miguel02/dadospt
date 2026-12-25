"""Os eurodeputados e as votações nominais do Parlamento Europeu."""

from collections import Counter

from pipeline import parlamento_europeu as pe


def _item(i, titulo="", rotulo=None, pais=()):
    return {"id": i, "activity_label": {"pt": titulo, "en": titulo}, "inverse_consists_of": [{"id": p} for p in pais],
            **({"structuredLabel": {"pt": rotulo}} if rotulo else {})}


def _voto(i, ref, item, favor=(), contra=(), abst=(), n=1, ok=True, autor=None):
    p = lambda xs: [f"person/{x}" for x in xs]  # noqa: E731
    return {"id": i, "notation_votingId": str(n), "activity_label": {"pt": f"A10-0001/2025 – Alguém – {ref}"}, "referenceText": {"en": ref, "pt": ref},
            "inverse_consists_of": [item], "had_voter_favor": p(favor), "had_voter_against": p(contra), "had_voter_abstention": p(abst),
            "decision_outcome": "def/ep-statuses/ADOPTED" if ok else "def/ep-statuses/REJECTED", **({"responsible_organization_label": {"en": autor, "pt": autor}} if autor else {})}


def test_titulo_sobe_do_ponto_ao_texto():
    itens = [_item("texto", "Pescas ***I", "<title>Pescas ***I</title><label>Relatório: Fulano (A10-0001/2025)</label>", ("eli/dl/proc/2025-0001",)), _item("ponto", "§ 3", pais=("texto",))]
    v = pe.votacoes([_voto("a", "§ 3", "ponto", "12", "3", autor="The Left")], itens, ["1", "9"], {"1": "PPE", "2": "PPE", "3": "PPE"})[0]
    assert (v["titulo"], v["doc"], v["proc"], v["ref"], v["autor"]) == ("Pescas", "A10-0001/2025", "2025-0001", "§ 3", "The Left")
    assert (v["f"], v["c"], v["a"], v["ok"], v["pos"], v["leal"], v["final"], v["passo"], v["grupos"][0]) == (2, 1, 0, 1, "F-", "1-", False, "P", [2, 1, 0])


def test_so_a_ultima_votacao_do_conjunto_e_final():
    itens = [_item("t", "Texto", "<label>B10-0002/2025</label>")]
    vs = pe.votacoes([_voto("a", "Commission proposal", "t", "1", "2", n=1), _voto("b", "Provisional agreement", "t", "12", "3", n=2), _voto("c", "Request for referral back (as a whole)", "t", "1", "2", n=3)],
                     itens, ["1"], {"1": "PPE", "2": "S&D", "3": "NI"})
    assert [v["final"] for v in vs] == [False, True, False]
    assert vs[1]["grupos"][:2] == [[1, 0, 0], [1, 0, 0]] and vs[1]["grupos"][-1] == [0, 1, 0] and vs[0]["grupos"] is None


def test_passos_de_um_texto():
    itens = [_item("t", "Derrogação", "<label>C10-0003/2026</label>")]
    refs = ["Pedido de decisão urgente", "Proposta de rejeição", "Artigo 1", "Decisão de encetar negociações interinstitucionais", "Pedido de adiamento da votação"]
    vs = pe.votacoes([_voto(str(i), r, "t", "1", "2", n=i) for i, r in enumerate(refs)], itens, ["1"], {"1": "PPE", "2": "S&D"})
    assert [v["passo"] for v in vs] == ["U", "R", "", "M", "D"]
    assert not any(v["final"] for v in vs) and vs[2]["grupos"] is None and vs[1]["grupos"][0] == [1, 0, 0]


def test_sem_passo_nenhum_fica_o_ultimo_ponto():
    itens = [_item("t", "Texto", "<label>B10-0004/2026</label>")]
    vs = pe.votacoes([_voto(str(i), r, "t", "1", "2", n=i) for i, r in enumerate(["§ 1", "§ 2"])], itens, ["1"], {"1": "PPE"})
    assert [v["passo"] for v in vs] == ["", "P"] and vs[0]["grupos"] is None


def test_rotulo_por_traduzir():
    ponto = lambda r: pe._referencia({"referenceText": r})  # noqa: E731
    assert ponto({"en": "Proposal for rejection"}) == "Proposta de rejeição" and ponto({"en": "Paragraph 2", "pt": "§ 2 ***I"}) == "§ 2"
    assert ponto({"pt": "Pedido do Grupo S&amp;D <i>Freedom</i>"}) == "Pedido do Grupo S&D Freedom" and ponto({"fr": "Autre"}) == "Autre"


def test_censura_e_maioria_absoluta():
    itens = [_item("t", "Moção de censura à Comissão", "<label>Moção (Requerida a maioria de dois terços dos votos expressos, representando a maioria dos deputados que compõem o Parlamento)</label>")]
    v = pe.votacoes([_voto("a", "Vote", "t", "1", "23", ok=False)], itens, ["1"], {"1": "PfE"})[0]
    assert (v["final"], v["abs"], v["ok"]) == (True, 1, 0)


def test_maioria_e_empate():
    assert pe.maioria(Counter("FFC")) == "F" and pe.maioria(Counter("FC")) == "=" and pe.maioria(Counter()) == "-"
    assert pe.posicao_partidos("FFC-A", {"PS": [0, 1, 2], "PSD": [3], "CH": [1, 2], "IL": [4]}) == {"PS": "F", "IL": "A"}


def _v(pos, leal="", f=300, c=200, ok=1, absoluta=0, final=False, autor="", data="2025-07-01", comissao=None):
    return {"data": data, "pos": pos, "leal": leal or "1" * len(pos), "f": f, "c": c, "a": 0, "ok": ok, "abs": absoluta, "final": final, "autor": autor, "comissao": comissao}


def test_resultado_que_mudaria_sem_os_portugueses():
    assert pe.decidiram(_v("FFF", f=301, c=300)) and not pe.decidiram(_v("FFF", f=310, c=300))
    assert pe.decidiram(_v("CCF", f=300, c=300, ok=0)) and not pe.decidiram(_v("FFF", f=300, c=301, ok=0))
    assert not pe.decidiram(_v("FFC", f=289, c=289, ok=1))       # um empate dado como aprovado: não se conta
    assert not pe.decidiram(_v("FFF", f=340, c=223, absoluta=1))  # passou com a maioria simples
    # Com maioria absoluta exigida: 345 a favor não chegam, com ou sem os portugueses; 362 deixam de chegar
    assert not pe.decidiram(_v("FFF", f=345, c=237, ok=0, absoluta=1)) and pe.decidiram(_v("FFF", f=362, c=237, absoluta=1))


def test_contas_por_partido_e_por_pessoa():
    meps = [{"id": "1", "partido": "PS", "desde": "2024-07-16"}, {"id": "2", "partido": "PSD", "desde": "2025-07-01"}]
    votos = [_v("FF", final=True), _v("FC", "10", autor="PfE", comissao="PECH"), _v("F-", "1-", data="2024-08-01"), _v("CC", ok=1)]
    sessoes = [{"data": "2024-08-01", "pos": "1-"}, {"data": "2025-07-01", "pos": "1e"}]
    r = pe.contas(meps, sessoes, votos, "2025-06-03")
    assert r["pares"] == {"PS|PSD": [0, 1, 0, 0, 0, 1]} and r["unanimes"] == 2       # as iguais em tudo ficam de fora
    assert r["comissoes"] == {"PECH": {"PS|PSD": [0, 1]}} and r["autores"] == {"PfE": {"PS": [1, 1], "PSD": [0, 1]}}
    assert r["venceu"] == {"PS": [1, 1], "PSD": [1, 1]}
    assert meps[0]["sessoes"] == [2, 2, 0] and meps[1]["sessoes"] == [0, 1, 1]
    assert meps[0]["votos"] == [4, 4] and meps[1]["votos"] == [3, 3] and meps[1]["leal"] == [2, 3]


def test_ficha_com_partido_e_cargo_mais_alto():
    def m(org, tipo, papel="MEMBER", ini="2024-07-16", **k):
        return {"organization": org, "membershipClassification": f"def/ep-entities/{tipo}", "role": f"def/ep-roles/{papel}", "memberDuring": {"startDate": ini, **k}}
    p = {"identifier": "7", "givenName": "Ana", "familyName": "Sá", "hasMembership": [
        {"organization": "org/ep-10", "role": "def/ep-roles/MEMBER_PARLIAMENT", "memberDuring": {"startDate": "2024-07-16"}},
        {"organization": "org/ep-9", "role": "def/ep-roles/MEMBER_PARLIAMENT", "memberDuring": {"startDate": "2019-07-02", "endDate": "2024-07-15"}},
        m("org/1", "NATIONAL_POLITICAL_GROUP"), m("org/2", "COMMITTEE_PARLIAMENTARY_STANDING"), m("org/2", "COMMITTEE_PARLIAMENTARY_STANDING", "CHAIR_VICE"),
        m("org/3", "COMMITTEE_PARLIAMENTARY_STANDING", endDate="2025-01-01"), m("org/4", "EU_POLITICAL_GROUP")]}
    orgaos = {"org/1": {"label": "PS", "prefLabel": {"pt": "Partido Socialista"}}, "org/2": {"label": "PECH", "prefLabel": {"pt": "Comissão das Pescas"}, "altLabel": {"pt": "Pescas"}},
              "org/3": {"label": "AGRI", "prefLabel": {"pt": "Agricultura"}}, "org/4": {"label": "S&D", "prefLabel": {"pt": "Grupo"}}}
    f = pe.ficha(p, orgaos, "2026-01-01")
    assert (f["nome"], f["partido"], f["mandatos"], f["desde"]) == ("Ana Sá", "PS", 2, "2024-07-16")
    assert f["cargos"] == [{"orgao": "PECH", "nome": "Comissão das Pescas", "curto": "Pescas", "tipo": "comissao", "papel": "vice-presidente"}]
    assert pe.grupo_em(p, "2025-01-01", {"org/4": "S&D"}) == "S&D" and pe.grupo_em(p, "2023-01-01", {"org/4": "S&D"}) is None


def test_nome_com_as_ligacoes_em_minusculas():
    assert pe._nome({"givenName": "João", "familyName": "Cotrim De Figueiredo"}) == "João Cotrim de Figueiredo"


def test_intervalos_e_documentos():
    assert pe._intervalos([3, 1, 2, 7, 7]) == "1-3,7" and pe._dos_intervalos("1-3,7") == {1, 2, 3, 7} and pe._dos_intervalos("") == set()
    assert pe._doc_curto("A-10-2025-0260") == "A10-0260/2025"
