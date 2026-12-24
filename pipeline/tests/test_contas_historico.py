"""Contas das câmaras de 2003 a 2019, balanço e transferências do Orçamento do Estado (DGAL)."""

import io
import json
import zipfile
from pathlib import Path

import pytest

from pipeline import autarquias_balanco as bal
from pipeline import contas_historico as ch

DADOS = Path(__file__).resolve().parents[2] / "data" / "autarquias"


def _ods(linhas):
    """Um ODS mínimo com uma folha: cada célula é texto, número ou (valor, repetições)."""
    def cel(x):
        x, n = x if isinstance(x, tuple) else (x, 1)
        rep = f' table:number-columns-repeated="{n}"' if n > 1 else ""
        if x is None:
            return f"<table:table-cell{rep}/>"
        if isinstance(x, (int, float)):
            return f'<table:table-cell{rep} office:value="{x}"><text:p>arredondado</text:p></table:table-cell>'
        return f"<table:table-cell{rep}><text:p>{x}</text:p></table:table-cell>"
    corpo = "".join("<table:table-row>" + "".join(cel(c) for c in l) + "</table:table-row>" for l in linhas)
    xml = (
        '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" '
        'xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">'
        f"<office:body><table:table>{corpo}</table:table></office:body></office:document-content>"
    )
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("content.xml", xml)
    return b.getvalue()


def test_folhas_ods_abre_repetidas_e_usa_o_valor_exato():
    folha = ch.folhas_ods(_ods([["LISBOA", 12.5, (None, 2), (0, 3)], [("x", 1), (None, 16000)]]))[0]
    assert folha[0] == ["LISBOA", "12.5", None, None, "0", "0", "0"]
    assert folha[1] == ["x"]


@pytest.mark.parametrize("nome", ["VILA PRAIA DA VITÓRIA", "VILA DA PRAIA DA VITÓRIA", "PRAIA DA VITÓRIA"])
def test_praia_da_vitoria_tem_varios_nomes(nome):
    from pipeline.financas_locais import Municipios

    assert Municipios().codigo(nome) == "4302"


def test_colunas_da_despesa_corrente_nas_duas_formas():
    antiga = ["pessoal / 01.01 remuneracoes", "total despesas com pessoal", "total bens e servicos", "total juros e outros encargos",
              "total transferencias correntes", "05 subsidios", "06 outras despesas correntes", "total despesas correntes"]
    nova = ["01.01 / remuneracoes", "01 / despesas com o pessoal", "02 / aquisicao de bens e servicos", "03 / juros e outros encargos",
            "04 / transferencias correntes", "05 / subsidios", "06 / outras despesas correntes", "despesas correntes"]
    assert ch.colunas("dcorr", antiga) == ch.colunas("dcorr", nova) == {
        "pessoal": 1, "bens_servicos": 2, "juros": 3, "transf_correntes": 4, "subsidios": 5, "outras_correntes": 6, "total": 7}


def test_ano_com_soma_que_nao_fecha_fica_sem_valores():
    cab_c = ["01 / despesas com o pessoal", "02 / aquisicao de bens e servicos", "03 / juros e outros encargos", "04 / transferencias correntes",
             "05 / subsidios", "06 / outras despesas correntes", "despesas correntes"]
    cab_k = ["07 / aquisicao bens de capital", "08 / transferencias de capital", "09 / ativos financeiros", "10 / passivos financeiros",
             "11 / outras despesas de capital", "despesas de capital"]
    longas = ch.LONGAS
    try:
        ch.LONGAS = {}
        contas, _, _, avisos = ch.ler_ano(2010, {
            "dcorr": (cab_c, {"0101": [1.0, 2, 3, 4, 5, 6, 21], "0102": [1.0, 2, 3, 4, 5, 6, 99]}),
            "dcap": (cab_k, {"0101": [1.0, 1, 1, 1, 1, 5], "0102": [1.0, 1, 1, 1, 1, 5]}),
            "rcorr": (["impostos directos", "impostos indirectos", "04 taxas, multas e outras penalidades", "rendimentos da propriedade",
                       "06 transferencias correntes", "07 venda de bens e servicos correntes", "08 outras receitas correntes", "receitas correntes"], {}),
            "rcap": (["09 venda de bens de investimento", "10 transferencias de capital", "11 ativos financeiros", "12 passivos financeiros",
                      "13 outras receitas de capital", "receitas de capital"], {}),
            "rfis": (["imi", "imposto unico de circulacao", "imt", "derrama"], {}),
        })
    finally:
        ch.LONGAS = longas
    assert list(contas["despesas"]) == ["0101"]
    assert contas["despesas"]["0101"] == [1, 2, 3, 4, 5, 6, 1, 1, 1, 1, 1]
    assert len(avisos) == 1 and "0102" in avisos[0]


def test_historico_gravado_fecha_com_os_capitulos():
    d = json.loads((DADOS / "contas_historico.json").read_text(encoding="utf-8"))
    assert list(d["anos"]) == [str(a) for a in range(2003, 2020)]
    assert d["receitas"] == list(ch.RECEITAS) and d["despesas"] == list(ch.DESPESAS)
    for a, v in d["anos"].items():
        assert len(v["receitas"]) >= 305 and len(v["despesas"]) >= 305, a
    r = json.loads((DADOS / "contas_historico_rubricas.json").read_text(encoding="utf-8"))
    # Em cada ano, o investimento por tipo de bem mais a locação financeira é o capítulo do investimento
    i = d["despesas"].index("investimento")
    for k, a in enumerate(r["anos"]):
        fora = set(r["sem_investimento"].get(a, []))
        for c, vs in d["anos"][a]["despesas"].items():
            if c in fora:
                continue
            rs = r["camaras"][c]
            soma = sum((rs.get(x) or [0] * len(r["anos"]))[k] or 0 for x in ("0701000000", "0702000000", "0703000000"))
            assert abs(soma - vs[i]) <= 3, (a, c)


def test_mapa12_le_a_linha_e_os_dois_concelhos_lagoa():
    from pipeline.financas_locais import Municipios

    v = "9 453 477,00   1 050 386,00   1 529 808,00     0,00   1 739 537,00   1 739 537,00   368 993,00   787 789,00"
    lido = bal.ler_mapa12([f"  ÁGUEDA      {v}", f"LAGOA (ALGARVE)   {v}", f"LAGOA (SÃO MIGUEL)   {v}", "Página 5 de 5"], Municipios())
    assert set(lido) == {"0101", "0806", "4201"}
    assert lido["0101"] == [9453477, 1050386, 1529808, 0, 1739537, 1739537, 368993]


def test_balanco_gravado_fecha():
    d = json.loads((DADOS / "balanco.json").read_text(encoding="utf-8"))
    for k, a in enumerate(d["anos"]):
        maus = [c for c, v in d["camaras"].items() if abs((v["AT1"][k] or 0) - (v["PL1P1"][k] or 0)) > 5]
        assert len(maus) <= 1, (a, maus)
