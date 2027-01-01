"""Contratos à lupa (pipeline/contratos_lupa.py). Os contratos abaixo têm a estrutura dos do BASE; são FICTÍCIOS."""

from __future__ import annotations

from collections import Counter

from pipeline import contratos_lupa as l

ENTIDADE, EMPRESA = "500000000", "501442600"


def contrato(i: int, dia: str, valor: float, **outros) -> dict:
    return {
        "idcontrato": str(i), "idprocedimento": f"p{i}", "tipoprocedimento": "Ajuste Direto Regime Geral", "tipoContrato": ["Aquisição de bens móveis"],
        "fundamentacao": "Artigo 20.º, n.º 1, alínea d) do Código dos Contratos Públicos", "regime": "Código dos Contratos Públicos",
        "objectoContrato": "Papel", "precoContratual": valor, "PrecoTotalEfetivo": 0, "dataCelebracaoContrato": dia, "dataPublicacao": dia, "CausasAlteraPreco": "",
        "adjudicante": [{"nifEntContrato": ENTIDADE, "descEntContrato": "Câmara Fictícia", "NUTsCod": "PT11A"}],
        "adjudicatarios": [{"nifEntContrato": EMPRESA, "descEntContrato": "Papelaria Fictícia, Lda"}],
        "CPV": [{"cpvID": "30197630-1"}], "concorrentes": None, **outros,
    }


def test_nif_valido():
    assert l.nif_valido("500000000") and l.nif_valido("501442600")
    assert not l.nif_valido("501442601") and not l.nif_valido("999999999") and not l.nif_valido("-") and not l.nif_valido(None)


def test_limites_por_epoca():
    assert l.limite(("AD", "20"), "2017-12-31") == 75000
    assert l.limite(("AD", "20"), "2026-09-30") == 20000
    assert l.limite(("AD", "20"), "2026-10-01") == 75000
    assert l.limite(("CP", "19"), "2026-10-01") == 1000000


def test_pelo_valor_e_razao():
    c = contrato(1, "2026-01-05", 1000)
    assert l.pelo_valor(c) == ("AD", "20")
    assert l.pelo_valor({**c, "fundamentacao": "Artigo 24.º, n.º 1, alínea c) do Código dos Contratos Públicos"}) is None
    assert l.pelo_valor({**c, "tipoprocedimento": "Consulta Prévia", "fundamentacao": "Artigo 20.º, n.º 1, alínea c) do Código dos Contratos Públicos"}) == ("CP", "20")
    # Os Açores e a Madeira têm limites próprios
    assert l.pelo_valor({**c, "adjudicante": [{"NUTsCod": "PT200"}]}) is None
    assert l.razao("Artigo 24.º, n.º 1, alínea c) do Código dos Contratos Públicos") == "urgencia"
    assert l.razao("Artigo 24.º, n.º 1, alínea e), subalínea ii) do Código dos Contratos Públicos") == "exclusivo"
    assert l.razao("Artigo 24.º, n.º 1, alínea a) do Código dos Contratos Públicos") == "deserto"
    assert l.razao("") == "sem" and l.razao("Artigo 20.º, n.º 1, alínea d) do Código") == "valor"


def _sinais(contratos: list[dict], ano: int = 2026) -> dict:
    return l.sinais([x for c in contratos if (x := l.linha(c))], ano)["janela"]


def test_repetidos_so_depois_de_atingir_o_limite():
    base = [contrato(1, "2024-03-01", 12000), contrato(2, "2025-03-01", 9000), contrato(3, "2026-03-01", 5000)]
    r = _sinais(base)["repetidos"]
    assert r["n"] == 1 and r["lista"][0]["id"] == "3" and r["lista"][0]["acumulado"] == 21000 and r["lista"][0]["limite"] == 20000
    # Com o limite novo, o mesmo acumulado já não chega
    assert _sinais([*base[:2], contrato(3, "2026-10-02", 5000)])["repetidos"]["n"] == 0
    # Contratos do mesmo procedimento contam uma vez
    lotes = [contrato(1, "2026-03-01", 15000), contrato(2, "2026-03-02", 15000, idprocedimento="p1")]
    assert _sinais(lotes)["repetidos"]["n"] == 0


def test_seguidos():
    cs = [contrato(1, "2026-02-01", 9000), contrato(2, "2026-02-10", 7000), contrato(3, "2026-02-20", 6000), contrato(4, "2026-06-01", 9000)]
    s = _sinais(cs)["seguidos"]
    assert s["n"] == 1 and s["lista"][0]["valor"] == 22000 and len(s["lista"][0]["contratos"]) == 3
    # Um só procedimento com vários contratos não conta
    assert _sinais([{**c, "idprocedimento": "p"} for c in cs[:3]])["seguidos"]["n"] == 0


def test_ano():
    a = l.Ano(2026)
    concurso = {"tipoprocedimento": "Concurso público", "fundamentacao": "Artigo 20.º, n.º 1, alínea b)"}
    a.juntar(contrato(1, "2026-02-01", 19999))
    a.juntar(contrato(2, "2026-10-05", 74000))
    a.juntar(contrato(3, "2026-02-01", 50000, **concurso, concorrentes=["a"], PrecoTotalEfetivo=60000))
    a.juntar(contrato(4, "2026-02-01", 50000, **concurso, idprocedimento="p3", concorrentes=["a", "b"], PrecoTotalEfetivo=5000000))
    r = a.resumo()
    assert r["limites"]["bens"][19] == 1 and r["limites_nova"]["bens"][74] == 1
    assert r["concorrentes"][:3] == [0, 1, 0] and r["concursos"] == 1
    assert r["fecho"]["mais"] == 1 and r["fecho"]["fora"] == 1
    assert sum(r["dias"]) == 4 and len(r["dias"]) == 365 and r["dias"][31] == 3


def test_ano_respostas_e_publicacao():
    a = l.Ano(2026)
    consulta = {"tipoprocedimento": "Consulta Prévia", "idprocedimento": "c1"}
    a.juntar(contrato(1, "2026-02-02", 900, **consulta, concorrentes=["a"], dataPublicacao="2026-03-02", prazoExecucao=30))  # vinte dias úteis, certos
    a.juntar(contrato(2, "2026-02-02", 900, **consulta, concorrentes=["a"], dataPublicacao="2026-03-03", prazoExecucao=10))
    a.juntar(contrato(3, "2026-02-02", 900, tipoprocedimento="Consulta Prévia", concorrentes=["a", "b", "c"]))
    r = a.resumo()
    assert r["respostas"][:3] == [1, 0, 1] and r["tarde"] == [1, 3] and r["fim"] == [1, 2] and r["concursos"] == 0


def test_pessoas_singulares_sem_nome():
    a = l.Ano(2026)
    pessoa = [{"nifEntContrato": "211111110", "descEntContrato": "Maria Fictícia"}]
    c = contrato(1, "2026-02-01", 5000, adjudicatarios=pessoa)
    a.juntar(c)
    assert "Maria" not in str(a.resumo()) and "Maria" not in str(l.sinais([l.linha(c)], 2026))


def test_nome_da_entidade():
    assert l.nome_da_entidade(Counter({"Universidade Fictícia - Reitoria": 5, "Universidade Fictícia - Faculdade de Letras": 3})) == "Universidade Fictícia"
    assert l.nome_da_entidade(Counter({"ISCTE - Instituto Universitário": 5})) == "ISCTE - Instituto Universitário"


def test_municipio_com_traco_no_nome():
    assert l.nome_da_entidade(Counter({"MUNICÍPIO - HORTA": 5, "MUNICÍPIO  - HORTA (FAIAL)": 1})) == "MUNICÍPIO - HORTA"


def test_rede():
    linhas = [x for c in (contrato(1, "2026-02-01", 9000), contrato(2, "2026-02-10", 7000, tipoprocedimento="Concurso público"),
                          contrato(3, "2026-03-01", 5000, adjudicatarios=[{"nifEntContrato": "211111110", "descEntContrato": "Maria Fictícia"}])) if (x := l.linha(c))]
    r = l.sinais(linhas, 2026)["rede"]
    assert len(r["todos"]["e"]) == 1 and len(r["todos"]["m"]) == 1 and r["todos"]["l"] == [[0, 0, 2, 16000]]
    assert r["sem"]["l"] == [[0, 0, 1, 9000]] and r["todos"]["total"]["pares"] == 1
    assert "Maria" not in str(r)


def test_recentes():
    from pipeline.contratos_recentes import POR_LOCAL, Recentes

    r = Recentes()
    pessoa = [{"nifEntContrato": "211111110", "descEntContrato": "Maria Fictícia"}]
    cpv = [{"cpvID": "79110000-8", "cpvdescricao": "Serviços jurídicos"}]
    r.juntar(contrato(1, "2026-12-01", 5000, dataPublicacao="2026-12-10", localExecucao=["Portugal, Lisboa, Loures", "Portugal"]), "2026-12-20")
    r.juntar(contrato(2, "2026-12-01", 700, dataPublicacao="2026-12-09", adjudicatarios=pessoa, objectoContrato="Avença com Maria Fictícia", CPV=cpv), "2026-12-20")
    r.juntar(contrato(3, "2026-01-01", 900, dataPublicacao="2026-01-10"), "2026-12-20")  # antigo e sem concelho: não entra
    r.juntar(contrato(4, "2026-01-01", 900, dataPublicacao="2027-01-10"), "2026-12-20")  # data no futuro: erro de registo
    for i in range(10, 10 + POR_LOCAL + 3):
        r.juntar(contrato(i, "2025-01-01", 900, dataPublicacao=f"2025-02-{i - 9:02d}", localExecucao=["Portugal, Beja, Barrancos"]), "2026-12-20")
    x = r.resumo()
    assert x["ate"] == "2026-12-10" and x["locais"] == ["Lisboa|Loures", "Beja|Barrancos"]
    assert [c[0] for c in x["contratos"][:3]] == ["1", "2", str(9 + POR_LOCAL + 3)] and len(x["contratos"]) == 2 + POR_LOCAL
    assert "Maria" not in str(x) and x["contratos"][1][4] == -1 and x["contratos"][1][7] == "Serviços jurídicos"


def test_apelidos_que_parecem_empresas():
    from pipeline.contratos import _coletiva

    for nome in ("PEDRO FICTICIO CAMARA LOPES", "Ana Fictícia Câmara", "JOAO FICTICIO SA", "Rui Fictício Sá"):
        assert not _coletiva("", nome)
    for nome in ("Ficticia, SA", "Ficticia S.A.", "Câmara Municipal de Fictícia", "Ficticia Lda", "Universidad de Ficticia", "Ficticia GmbH"):
        assert _coletiva("", nome)
