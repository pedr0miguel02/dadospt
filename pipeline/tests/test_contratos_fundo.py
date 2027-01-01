"""A análise contrato a contrato (contratos_fundo.py), o que se guarda para a refazer (contratos_estado.py), o histórico e os mandatos. Os contratos são FICTÍCIOS."""

from __future__ import annotations

import json
from datetime import date

from pipeline import contratos_estado as est, contratos_fundo as f, contratos_historico as h, contratos_lupa as l, contratos_mandatos as md
from .test_contratos_lupa import EMPRESA, ENTIDADE, contrato

A, B, C, D = EMPRESA, "508426936", "500063052", "500000000"
NOMES = {A: "Papelaria Fictícia, Lda", B: "Fictícia, Lda.", C: "Terceira, S.A.", D: "Quarta, S.A."}


def conc(*nifs: str) -> list[str]:
    return [f"{n}-{NOMES.get(n, 'Maria Fictícia')}" for n in nifs]


def conv(*nifs: str) -> list[dict]:
    return [{"NIPCEntidade": n, "Entidade": NOMES[n]} for n in nifs]


def consulta(i: int, dia: str, **k) -> dict:
    return contrato(i, dia, 5000, tipoprocedimento="Consulta Prévia", fundamentacao="Artigo 20.º, n.º 1, alínea c) do Código dos Contratos Públicos", **k)


def contar(cs: list[dict]):
    nomes: dict[str, str] = {}
    linhas = [x for c in cs if (x := l.linha(c, nomes))]
    return f.contagens(linhas), linhas, nomes


def test_feriados_e_prazo_de_vinte_dias_uteis():
    assert {date(2026, 4, 3), date(2026, 6, 4)} <= l.feriados(2026) and len(l.feriados(2026)) == 12  # a Páscoa foi a 5 de abril
    assert l.fim_do_prazo("2026-12-01") == "2026-12-31"  # com o 8 e o 25 de dezembro
    linha = lambda cel, pub, **k: l.linha(contrato(1, cel, 1000, dataPublicacao=pub, **k))  # noqa: E731
    assert f.atrasado(linha("2026-12-01", "2026-12-31")) == 0 and f.atrasado(linha("2026-12-01", "2027-01-04")) == 34
    assert f.atrasado(linha("2026-12-01", "2026-11-30")) is None  # publicado antes de assinado: erro de registo
    assert f.depois_do_fim(linha("2026-03-01", "2026-03-20", prazoExecucao=10)) == 9 and f.depois_do_fim(linha("2026-03-01", "2026-03-05", prazoExecucao=10)) == 0
    assert f.depois_do_fim(linha("2026-03-01", "2026-03-20")) is None and f.depois_do_fim(linha("2026-03-01", "2026-03-20", prazoExecucao=10, tipoprocedimento="Concurso público")) is None


def test_um_concurso_com_lotes_conta_uma_vez():
    lote = {"tipoprocedimento": "Concurso público", "fundamentacao": "Artigo 20.º, n.º 1, alínea b)", "idprocedimento": "p1", "concorrentes": conc(A)}
    (e, m, _), _, _ = contar([contrato(1, "2026-02-01", 1000, **lote), contrato(2, "2026-02-01", 2000, **lote)])
    assert e[ENTIDADE]["pb"] == [0, 0]  # com dois contratos, o preço-base não se compara
    assert f.Processos([l.linha(contrato(i, "2026-02-01", 1000, **lote)) for i in (1, 2)]).p["p", "p1"]["contratos"] == 2
    (e, m, _), _, _ = contar([contrato(3, "2026-02-01", 990, **{**lote, "concorrentes": conc(A, B, "211111110")}, precoBaseProcedimento=1000)])
    assert e[ENTIDADE]["pb"] == [1, 1]
    assert "211111110" not in m and "Maria" not in json.dumps([m, e], default=list)


def test_mesmas_convidadas_e_quem_nunca_responde():
    tres = [consulta(i, f"2026-0{i}-01", concorrentes=conc(A), entidadesConvidadas=conv(A, B, C)) for i in range(1, 6)]
    (e, m, _), _, _ = contar(tres)
    assert e[ENTIDADE]["cu"] == [5, 5]
    caso = e[ENTIDADE]["mc"]
    assert len(caso) == 1 and (caso[0]["conv"], caso[0]["n"], caso[0]["sozinha"]) == (3, 5, 5)
    assert e[ENTIDADE]["nr"] == [5, 5]
    assert not {A, B, C} & set(json.dumps(e[ENTIDADE]).replace('"', " ").split())  # sem empresas
    # Outra vencedora, uma convidada diferente ou uma que não se sabe quem é: já não é o mesmo grupo
    outra = contrato(9, "2026-09-01", 5000)["adjudicatarios"][0] | {"nifEntContrato": B, "descEntContrato": NOMES[B]}
    assert not contar([*tres[:2], {**tres[2], "adjudicatarios": [outra]}])[0][0][ENTIDADE]["mc"]
    assert not contar([*tres[:2], {**tres[2], "entidadesConvidadas": conv(A, B, D)}])[0][0][ENTIDADE]["mc"]
    assert not contar([{**x, "entidadesConvidadas": [*x["entidadesConvidadas"], {"NIPCEntidade": "-", "Entidade": "Maria Fictícia"}]} for x in tres])[0][0][ENTIDADE]["mc"]


def test_com_quem_concorre():
    cs = [contrato(i, f"2026-0{i}-01", 1000, tipoprocedimento="Concurso público", fundamentacao="Artigo 20.º, n.º 1, alínea b)", concorrentes=conc(A, B)) for i in range(1, 8)]
    (_, m, _), _, _ = contar(cs)
    assert m[A]["par"] == [[B, 7, 7, 0]] and m[B]["par"] == [[A, 7, 0, 7]]


def test_provas_sao_os_contratos_do_sinal():
    cs = [contrato(i, "2026-02-01", 1000 + i, dataPublicacao=f"2026-0{i}-28") for i in range(3, 10)]
    (_, _, processos), linhas, _ = contar(cs)
    p = f.provas(linhas, processos, {ENTIDADE: {"pz"}}, {})[ENTIDADE]["pz"]
    assert [x[0] for x in p] == ["9", "8", "7", "6", "5", "4", "3"] and p[0][4] == (date(2026, 9, 28) - date(2026, 2, 1)).days


def test_o_que_se_guarda_da_a_mesma_analise(tmp_path):
    pessoa = [{"nifEntContrato": "211111110", "descEntContrato": "Maria Fictícia"}]
    cs = [consulta(1, "2026-02-01", concorrentes=conc(A, "211111110"), entidadesConvidadas=conv(A, B, C)), contrato(2, "2026-02-20", 19_999.5, PrecoTotalEfetivo=25_000, CausasAlteraPreco="Mais papel"),
          contrato(3, "2026-02-20", 700, adjudicatarios=pessoa, objectoContrato="Avença com Maria Fictícia"), contrato(4, "2026-02-21", 800, adjudicante=[]),
          contrato(5, "2026-02-21", 900, adjudicatarios=[{"nifEntContrato": "X123", "descEntContrato": "Fictive GmbH"}], prazoExecucao=90, precoBaseProcedimento=1000)]
    estado, direto, guardado = est.Estado(), l.Ano(2026), l.Ano(2026)
    for c in cs:
        estado.juntar(2026, c)
        direto.juntar(c)
    estado.gravar(tmp_path, {2026: "2026-12-26"}, [2026])
    lidos = [c for _, _, c in est.ler(tmp_path)]
    for c in lidos:
        guardado.juntar(c)
    assert sorted(x.name for x in tmp_path.iterdir()) == ["base-2026-02a.json", "base-2026-02b.json"] and guardado.resumo() == direto.resumo()
    for c, x in zip(cs, lidos):
        a, b = l.linha(c), l.linha(x)
        assert a == b or (c["idcontrato"] == "3" and b[l.OBJ] == "" and a[:l.OBJ] == b[:l.OBJ])
    assert "Maria" not in "".join(x.read_text(encoding="utf-8") for x in tmp_path.iterdir())
    # Um ano que sai da janela apaga-se
    est.Estado().gravar(tmp_path, {}, [2027])
    assert not list(tmp_path.iterdir())


def test_historico_fecha_o_ano_que_sai(tmp_path):
    h.gravar(tmp_path, 2023, {"e": {ENTIDADE: [[23, 4, 1000, 0]]}, "m": {}})
    estado = est.Estado()
    for i, c in enumerate((contrato(1, "2024-02-01", 500), contrato(2, "2024-03-01", 700, tipoprocedimento="Concurso público"))):
        estado.juntar(2024, c)
    estado.gravar(tmp_path, {2024: "2026-12-26"}, [2024])
    assert not h.fechar(tmp_path, 2024) and h.fechar(tmp_path, 2025) and not h.fechar(tmp_path, 2025)
    ate, d = h.ler(tmp_path)
    assert ate == 2024 and d["e"][ENTIDADE] == [[23, 4, 1000, 0], [24, 2, 1200, 500]] and d["m"][A] == [[24, 2, 1200, 500]]


def camara(pasta, nif: str, contratos: list[tuple]) -> None:
    """(dia, empresa, valor, procedimento)"""
    from pipeline.contratos_camaras import escrever
    linhas = [(str(i), dia, dia, (e, NOMES[e]), v, g, "Papel", "30") for i, (dia, e, v, g) in enumerate(contratos)]
    (pasta / f"camara-{nif}.json").write_text(json.dumps(escrever(linhas)), encoding="utf-8")


def test_mandatos_e_empresas_novas(tmp_path):
    loule = "502098139"
    antigos = [(f"20{a}-{m:02d}-10", A, 1000, "a") for a in range(18, 22) for m in range(1, 7)]
    # Depois da eleição de 26 de setembro de 2021: vinte contratos sem concurso, metade do valor com uma empresa nova; e um concurso, que não conta
    depois = [(f"2021-{11 + i // 15}-{i % 15 + 10}", A if i % 2 else B, 1000, "a") for i in range(20)] + [("2021-12-20", C, 90_000, "p")]
    camara(tmp_path, loule, [*antigos, ("2021-10-20", D, 1000, "a"), *depois])
    (tmp_path / "camaras.json").write_text(json.dumps({"anos": {"2018": {"ate": "2022-12-31"}}, "camaras": {loule: "Município de Loulé"}}), encoding="utf-8")
    e, m, c, v = md.calcular(tmp_path, ["2017-10-01", "2021-09-26"])
    x = m["municipios"]["0808"]["2021"]
    assert (x["n"], x["valor"], x["novas"], x["novas_valor"], x["empresas"][0][:2]) == (20, 20_000, 1, 10_000, [B, NOMES[B]])
    assert x["meio"] is None  # a meio do mandato anterior não chegou aos vinte contratos
    # Até trinta dias depois da eleição, o contrato ainda é do mandato anterior
    assert md.mandato("2021-10-20", [("2017-10-31", 2017), ("2021-10-26", 2021)]) == 2017
    assert e["empresas"] == {} and c["mercado"]["2021|30"] == {"0808": 21} and c["mercado"]["2017|30"]["0808"] == 25
    # À volta da eleição de 2021: nos 30 dias antes, nenhum; nos 30 a seguir, o de 20 de outubro; de 31 a 60 dias, os 15 de novembro; e o concurso só conta em «todos»
    i = v["anos"].index(2021)
    assert v["eleicoes"] == {"2021": "2021-09-26"} and v["camaras"]["0808"]["t"][i][5:9] == [0, 1, 15, 6] and v["camaras"]["0808"]["s"][i][5:9] == [0, 1, 15, 5]


def test_um_periodo_so_conta_quando_os_contratos_ja_estao_publicados():
    seus = [("1", "2026-09-15", "2026-09-10", 0, 1000, "a"), ("2", "2026-10-15", "2026-10-10", 0, 1000, "p")]
    r = md.por_periodos(seus, {2026: "2026-10-01"}, "2026-12-31")
    assert r["t"][0][5:8] == [1, 1, None] and r["s"][0][5:8] == [1, 0, None]
    assert md.por_periodos(seus, {2026: "2026-10-01"}, "2026-12-20")["t"][0][6] is None


def test_nomes_das_camaras_dao_o_concelho():
    nomes = {"1": "Município de Cuba - Câmara Municipal", "2": "MUNICÍPIO - VILA DO CORVO", "3": "MUNICÍPIO - HORTA", "4": "Câmara Municipal da Praia da Vitória", "5": "Município de Vila do Conde"}
    assert md.codigos(nomes) == {"1": "0207", "2": "4901", "3": "4701", "4": "4302", "5": "1316"}


def test_prazos_minimos_para_concorrer():
    from pipeline.contratos_anuncios import prazos_curtos

    def anuncio(i: int, dia: int, fim: str, **k) -> dict:
        return {"nAnuncio": f"{i}/2026", "tipoActo": "Anúncio de procedimento", "modeloAnuncio": "Concurso público", "tiposContrato": ["Aquisição de bens móveis"], "nifEntidade": D,
                "dataPublicacao": f"2026-03-{dia:02d}", "DataLimitePropostas": fim, "descricaoAnuncio": "Papel", "url": "https://files.diariodarepublica.pt/x.pdf", **k}

    curtos = [anuncio(i, i, f"2026-03-{i + 7:02d}") for i in range(1, 11)]
    quantos, casos = prazos_curtos({2026: [*curtos, anuncio(20, 1, "2026-03-20"), anuncio(21, 1, "2026-03-02", tipoActo="Anúncio de alteração"), anuncio(22, 1, "2026-03-05", nifEntidade=B)]})
    assert quantos == {D: [10, 11], B: [1, 1]} and list(casos) == [D] and len(casos[D]) == 8
    assert casos[D][0] == ["10/2026", "2026-03-10", 7, "Papel", "https://files.diariodarepublica.pt/x.pdf"]
