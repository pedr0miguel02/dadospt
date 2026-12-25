"""As ofertas de eletricidade da ERSE: leitura do ficheiro do simulador e escolha do quadro de tarifas em vigor."""

import csv
import io
import json
import zipfile

import pytest

from pipeline import luz

CAMPOS = ["COM", "COD_Proposta", "NomeProposta", "TxTOferta", "Segmento", "Fornecimento", "Data ini", "Data fim", "DuracaoContrato", "CustoServicos_c/IVA (€/ano)", "ReembFixo (€/ano)", "ReembTF_ELE (%)", "ReembTW_ELE (%)",
          "ReembW_ELE (€/kWh)", "DescontNovoCliente_c/IVA (€/ano)", "Desc. TF_ELE (%) - Novo Cliente", "Desc. TW_ELE (%) - Novo Cliente", "Desc. W_ELE (€/kWh) - Novo Cliente", "ConsFim_ELE", "ConsIni_ELE", "FiltroFidelização",
          "FiltroRenovavel_ELE", "FiltroRestrições", "FiltroPrecosIndex_ELE", "FiltroPagamento", "Filtrofaturacao", "TxTRestricoesAdic", "TxTServicoAdic", "FiltroServicosAdic", "LinkOfertaCom", "LinkCOM", "ContactoComercialTel"]


def condicao(com, cod, **mais):
    return {**dict.fromkeys(CAMPOS, ""), "COM": com, "COD_Proposta": cod, "NomeProposta": cod, "Segmento": "Dom", "Fornecimento": "ELE", "Data ini": "01/01/2026", "Data fim": "31/12/2026", **mais}


def preco(com, cod, pot, contagem, tf, *energia):
    e = [*energia, "", "", ""]
    return {"COM": com, "COD_Proposta": cod, "Pot_Cont": pot, "Contagem": str(contagem), "ORD": "", "TF": tf, "TV|TVFV|TVP": e[0], "TVV|TVC": e[1], "TVVz": e[2]}


def test_valores_e_datas():
    assert luz.valor("0,1711") == 0.1711 and luz.valor("2E-05") == 0.00002 and luz.valor("-") == 0 and luz.valor(None) == 0
    assert luz.dia("24/12/2026") == "2026-12-24" and luz.dia("") is None
    assert luz.limpo(" a\u00a0 b ") == "a b" and luz.limpo("-") == ""


def test_zip_do_simulador():
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for nome, linhas in (("20261224\\CondComerciais.csv", [condicao("GALP", "A")]), ("20261224\\Precos_ELEGN.csv", [preco("GALP", "A", "3,45", 1, "0,2", "0,15")])):
            t = io.StringIO()
            w = csv.DictWriter(t, linhas[0].keys(), delimiter=";")
            w.writeheader()
            w.writerows(linhas)
            z.writestr(nome, "\ufeff" + t.getvalue())
    condicoes, precos = luz.tabelas(b.getvalue())
    assert condicoes[0]["COM"] == "GALP" and precos[0]["Pot_Cont"] == "3,45"


def test_so_entram_as_ofertas_de_casa_em_vigor():
    c = [condicao("GALP", "A"), condicao("GALP", "GAS", Fornecimento="GN"), condicao("GALP", "EMP", Segmento="Ndom"), condicao("GALP", "VELHA", **{"Data fim": "01/12/2026"}), condicao("GALP", "FUTURA", **{"Data ini": "01/02/2027"}), condicao("GALP", "SEMPRECO")]
    p = [preco("GALP", x, "3,45", 1, "0,2", "0,15") for x in ("A", "GAS", "EMP", "VELHA", "FUTURA")] + [preco("GALP", "A", "6,9", 1, "0,3", "0,16"), preco("GALP", "A", "41,4", 1, "1", "0,1"), preco("GALP", "A", "3,45", 2, "0,2", "0,2", "0,1")]
    lista, quem = luz.ofertas(c, p, "2026-12-24")
    assert [o["id"] for o in lista] == ["A"] and quem["GALP"]["nome"] == "Galp"
    t = lista[0]["p"]
    assert t["1"]["f"][luz.POTENCIAS.index(3.45)] == 0.2 and t["1"]["f"][0] is None
    # A energia guarda-se só nas potências em que muda; a bi-horária traz dois preços
    assert t["1"]["e"] == [[2, 0.15], [5, 0.16]] and t["2"]["e"] == [[2, 0.2, 0.1]]


def test_quadro_em_vigor_e_o_dos_precos_do_simulador():
    regulada = {"p": {"1": {"f": [0.1] * 10, "e": [[0, 0.15], [2, 0.16]]}}}
    q = lambda f, a, b: {"regulada": {"fixo": [f] * 10, "baixa": [a], "alta": [b]}}  # noqa: E731
    certo = q(0.1, 0.15, 0.16)
    assert luz.em_vigor([q(0.11, 0.15, 0.16), certo], regulada) is certo
    with pytest.raises(ValueError):
        luz.em_vigor([q(0.1, 0.15, 0.17)], regulada)


def test_ficheiro_guardado():
    d = json.loads(luz.SAIDA.read_text(encoding="utf-8"))
    luz.conferir(d)
    assert d["potencias"] == luz.POTENCIAS and all(o["c"] in d["comercializadores"] for o in d["ofertas"])
    # A tarifa de acesso às redes é uma parte da regulada: tem de ser mais baixa
    assert all(a < r for a, r in zip(d["tarifas"]["acesso"]["fixo"], d["tarifas"]["regulada"]["fixo"], strict=True))
