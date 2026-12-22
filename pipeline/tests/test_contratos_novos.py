"""Os concursos abertos e as alterações a contratos."""
import json

from pipeline import contratos_alteracoes as alt
from pipeline import contratos_anuncios as anu


def contrato(i, preco, **mais):
    return {"idcontrato": i, "adjudicante": [{"nifEntContrato": "506901173", "descEntContrato": "Município A", "NUTsCod": "PT1A0", "NUTsDesc": "Grande Lisboa"}],
            "adjudicatarios": [{"nifEntContrato": "500697256", "descEntContrato": "Obras, S.A."}], "objectoContrato": "Escola nova", "precoContratual": preco,
            "dataCelebracaoContrato": "2025-01-10", "prazoExecucao": 100, "tipoContrato": ["Empreitadas de obras públicas"],
            "CPV": [{"cpvID": "45000000-7", "cpvdescricao": "Construção"}], "localExecucao": ["Portugal, Lisboa, Loures"], **mais}


def mod(i, preco, dia, fundamento="Trabalhos Complementares (art. 370.º do CCP)", prazo="100"):
    return {"idcontrato": i, "modifContratoFundamento": fundamento, "modifContratoTipoAto": "Acordo entre as partes", "modifContratoData": f"{dia} 00:00:00",
            "modifContratoPrecoAlterado": preco, "modifPrazoExecucao": prazo, "modifDataPublicacao": f"{dia} 00:00:00", "Ano": 2025}


def test_a_diferenca_conta_se_para_o_preco_anterior():
    a = alt.Alteracoes([mod("1", 130.0, "01/06/2026"), mod("1", 110.0, "01/03/2026"), mod("1", 110.0, "01/03/2026"), mod("2", 9e9, "02/06/2026")])
    a.juntar(contrato("1", 100.0))
    a.juntar(contrato("2", 1000.0))
    ls = {(x["i"], x["k"]): x for x in a.linhas()}
    # O registo repetido conta uma vez; a segunda alteração compara com a primeira
    assert len(ls) == 3
    assert (ls[("1", 1)]["antes"], ls[("1", 1)]["v"]) == (100.0, 110.0)
    assert (ls[("1", 2)]["antes"], ls[("1", 2)]["v"]) == (110.0, 130.0)
    # Um preço muitas vezes acima fica por confirmar e não entra nas somas
    assert ls[("2", 1)]["duvida"] and not ls[("1", 1)]["duvida"]
    r = alt.resumo(a, a.linhas())
    assert r["doze"]["mais"] == 30 and r["doze"]["duvida"] == 1 and r["doze"]["contratos"] == 2
    assert r["maiores"][0][6] == 100.0 and r["maiores"][0][8] == 130.0 and len(r["maiores"][0][10]) == 3


def test_motivos_das_alteracoes():
    assert alt.grupo("Trabalhos Complementares (art. 370.º do CCP) e Trabalhos a Menos (art. 379.º)") == "complementares"
    assert alt.grupo("Trabalhos a menos (Art. 379.º do CCP)") == "menos"
    assert alt.grupo("Alteração anormal e imprevisível das circunstâncias (Art. 312.º, al. a) do CCP)") == "imprevisto"
    assert alt.grupo("Prorrogação de Prazo contratual (art.º 4.º do D.L. n.º 36/2022, 20-05)") == "prazo"
    assert alt.grupo("Revisão Ordinária de Preços") == "precos"
    assert alt.grupo("Uma razão nova") == "outros"


def test_pessoa_singular_nas_alteracoes_fica_sem_nome():
    c = contrato("1", 100.0, adjudicatarios=[{"nifEntContrato": "-", "descEntContrato": "Maria Exemplo", "codPaisEntContrato": "PRT"}], objectoContrato="Aulas de Maria Exemplo")
    f = alt.ficha(c)
    assert f["emp"] == -1 and f["obj"] == "Construção"


def test_trimestres_guardam_o_contrato_para_a_vez_seguinte(tmp_path):
    a = alt.Alteracoes([mod("1", 110.0, "01/03/2026")])
    a.juntar(contrato("1", 100.0))
    for t, d in alt.trimestres(a.linhas()).items():
        (tmp_path / f"alteracoes-{t}.json").write_text(json.dumps(d), encoding="utf-8")
    b = alt.Alteracoes([mod("1", 110.0, "01/03/2026"), mod("3", 5.0, "01/04/2026")])
    b.conhecidos(tmp_path)
    assert b.fichas["1"]["ent"] == ("506901173", "Município A") and b.fichas["1"]["onde"] == ["Lisboa|Loures"]
    assert b.em_falta() == {2025: 1}


def anuncio(n, limite, **mais):
    return {"nAnuncio": n, "dataPublicacao": "2026-12-01", "DataLimitePropostas": limite, "nifEntidade": "506901173", "designacaoEntidade": "Município A", "descricaoAnuncio": "Escola",
            "tipoActo": "Anúncio de procedimento", "tiposContrato": ["Empreitadas de obras públicas"], "PrecoBase": "1000.00", "CPVs": ["45000000-7 - Construção"], "modeloAnuncio": "Concurso público",
            "PrazoPropostas": 20, "url": "https://files.diariodarepublica.pt/x.pdf", "PecasProcedimento": "https://www.acingov.pt/x", "Lotes": [], "anuncioAnterior": None, **mais}


def test_concursos_abertos(tmp_path):
    muitos = [anuncio(f"{k}/2026", "2026-12-30") for k in range(100, 220)]
    lote = {"numLot": "LOT-0001", "designacaoLote": "Lote 1", "valorBaseLote": 400.0, "criterioLotePercentagem": 60.0, "criterioAquisicaoTipoFator": "Preço"}
    casos = [
        anuncio("1/2026", "2026-12-10"),  # já fechou
        anuncio("2/2026", "2026-12-28"),  # foi alterado: só conta o que o altera
        anuncio("3/2026", "2027-01-05", tipoActo="Anúncio de Alteração", anuncioAnterior=[{"antNAnuncio": "2/2026", "antDataPublicacao": "2026-12-01"}], PrecoBase="Inexistente",
                Lotes=[lote, {**lote, "criterioLotePercentagem": 40.0, "criterioAquisicaoTipoFator": "Qualidade"}], PecasProcedimento="javascript:alert(1)"),
    ]
    entrada, saida = tmp_path / "entrada", tmp_path / "saida"
    entrada.mkdir()
    (entrada / "anuncios2026.json").write_text(json.dumps(muitos + casos + [casos[0]]), encoding="utf-8")
    lig = anu.Ligacoes()
    lig.juntar(contrato("1", 900.0, nAnuncio="100/2026", dataCelebracaoContrato="2026-12-15", tipoprocedimento="Concurso público", precoBaseProcedimento=1000.0, idprocedimento="7", concorrentes=["a", "b"]))
    anu.recolher(None, saida, {"atualizado": "2026-12-20T00:00:00Z"}, lig, entrada, hoje="2026-12-20")
    d = json.loads((saida / "concursos.json").read_text(encoding="utf-8"))
    abertos = {x["n"]: x for x in d["abertos"]}
    assert "1/2026" not in abertos and "2/2026" not in abertos and len(abertos) == 121
    x = abertos["3/2026"]
    assert x["a"] == ["2/2026", "2026-12-01"] and x["v"] is None and x["s"] is None and x["k"] == [["Preço", 60.0], ["Qualidade", 40.0]]
    assert x["r"] == "Área Metropolitana de Lisboa"
    assert d["anos"][0]["n"] == 122 and d["anos"][0]["alteracoes"] == 1
    assert json.loads((saida / "concursos-lotes.json").read_text(encoding="utf-8"))["lotes"] == {"3/2026": [["1", "Lote 1", 400.0]]}


def test_do_anuncio_ao_contrato():
    lig = anu.Ligacoes()
    v = []
    for k in range(600):
        v.append(anuncio(f"{k}/2026", "2026-02-01", dataPublicacao="2026-01-01"))
        if k < 300:
            lig.juntar(contrato(str(k), 900.0, nAnuncio=f"{k}/2026", dataCelebracaoContrato="2026-02-10", tipoprocedimento="Concurso público", precoBaseProcedimento=1000.0, idprocedimento=str(k), concorrentes=["a"]))
    d = anu.desfecho({2026: v}, lig, "2026-06-30")
    pontos = {p[0]: p[2] / p[1] for p in d["curvas"]["o"]["pontos"]}
    assert pontos[30] == 0 and pontos[45] == 0.5
    assert d["concorrentes"] == [[1, 300, 90.0, 90.0, 90.0]]
