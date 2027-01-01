"""Contratos públicos do Portal BASE (pipeline/contratos.py).

Os contratos abaixo têm a estrutura dos ficheiros do IMPIC em dados.gov.pt; entidades, NIF,
nomes e valores são FICTÍCIOS.
"""

from __future__ import annotations

import io
import json
import zipfile

from pipeline import contratos as ct


def _c(id_, valor, proc, entidade, vencedores, tipo="Aquisição de serviços", objeto="Serviços"):
    return {
        "idcontrato": id_, "precoContratual": valor, "tipoprocedimento": proc, "tipoContrato": [tipo],
        "objectoContrato": objeto, "dataCelebracaoContrato": "2026-03-01",
        "adjudicante": [{"nifEntContrato": entidade[0], "descEntContrato": entidade[1]}],
        "adjudicatarios": [{"nifEntContrato": n, "descEntContrato": d} for n, d in vencedores],
    }


CONTRATOS = [
    _c("1", 1000.0, "Ajuste Direto Regime Geral", ("501000001", "Município de Vila Fictícia"), [("509000001", "Empresa Alfa, Lda.")]),
    _c("2", 9000.0, "Concurso público", ("501000001", "Município de Vila Fictícia"), [("509000001", "Empresa Alfa, Lda."), ("-", "Beta S.A.")]),
    _c("3", 500.0, "Ajuste Direto Regime Geral", ("600000002", "Hospital Fictício, EPE"), [("212345678", "Nome Pessoa Fictícia")]),
    _c("4", 200.0, "Consulta Prévia", ("600000002", "Hospital Fictício, EPE"), [("-", "Outro Nome Fictício")], tipo="Empreitadas de obras públicas"),
    _c("5", "x", "Concurso público", ("600000002", "Hospital Fictício, EPE"), [("509000002", "Gama Unipessoal Lda")]),
]


def test_contratos_do_json_em_blocos():
    texto = "﻿[" + ",\n".join(json.dumps(c, ensure_ascii=False) for c in CONTRATOS) + "]"
    lidos = list(ct.contratos_do_json(io.BytesIO(texto.encode("utf-8")), tamanho_bloco=37))
    assert [c["idcontrato"] for c in lidos] == ["1", "2", "3", "4", "5"]
    assert list(ct.contratos_do_json(io.BytesIO(b"[]"))) == []


def test_nome_trocado_na_fonte():
    c = _c("7", 10.0, "Consulta Prévia", ("512075506", "Empresa Alfa, S.A."), [("509000001", "Empresa Alfa, Lda.")])
    lido = list(ct.contratos_do_json(io.BytesIO(json.dumps([c]).encode())))[0]
    assert lido["adjudicante"][0]["descEntContrato"] == "Município das Velas"
    assert ct.resumir_ano([lido], 2026)["municipios"][0]["nome"] == "velas"


def test_nome_trocado_nos_contratos_ja_guardados():
    """Os contratos guardados antes da correção também passam a ter o nome certo, em todos os ficheiros."""
    from pipeline import contratos_camaras, contratos_estado, contratos_natal, contratos_recentes, contratos_totais

    trocado, certo = ["600012662", "Direção Fictícia de Uma Unidade"], "Ministério da Defesa Nacional - Marinha"
    assert ct.nome_certo(*trocado) == certo and ct.nome_certo(None, "Outra") == "Outra"
    r = contratos_recentes.registos_guardados({"nomes": [trocado], "locais": [], "contratos": [["1", "2026-12-30", "2026-12-29", 0, -1, 5, "a", "x", [], "79"]]})
    assert r[0][3] == ("600012662", certo)
    assert contratos_camaras.guardados({"nomes": [trocado], "contratos": [["1", "2026-12-30", "2026-12-29", 0, 5, "a", "x", "79"]]})["1"][3] == ("600012662", certo)
    t = contratos_totais.contrato(["1", "2026-12-30", "2026-12-29", 5.0, "Ajuste Direto", [], *trocado, [trocado], "79", ""])
    assert t["adjudicante"][0]["descEntContrato"] == t["adjudicatarios"][0]["descEntContrato"] == certo
    natal = contratos_natal.Natal({"nomes": [trocado], "locais": [], "contratos": [["1", "2026-12-30", "2026-12-29", 2026, 0, 0, -1, 5, "", [], 2026]]})
    assert natal.resumo()["nomes"] == [["600012662", certo]]
    tab = contratos_estado.Tabelas()
    c = {**ct._com_nomes_certos(_c("1", 5.0, "Consulta Prévia", ("509000001", "Empresa Alfa, Lda."), []))}
    linha = contratos_estado.compactar(c, tab)
    nomes = [trocado for _ in tab.nomes]  # o NIF fictício não é válido e não se guarda
    assert contratos_estado.contrato(linha, nomes, tab.textos)["adjudicante"][0]["descEntContrato"] == certo


def test_coletiva():
    assert ct._coletiva("509000001", "Empresa Alfa")
    assert ct._coletiva("600000002", "Hospital")
    assert not ct._coletiva("212345678", "Nome Pessoa")
    assert not ct._coletiva("812345678", "Nome Pessoa")
    assert ct._coletiva("-", "Beta S.A.")
    assert not ct._coletiva("-", "Outro Nome Fictício")


def test_resumir_ano():
    r = ct.resumir_ano(CONTRATOS, 2026)
    assert (r["ano"], r["n"], r["valor"], r["ajuste_n"], r["ajuste_valor"]) == (2026, 5, 10700.0, 2, 1500.0)
    assert r["procedimentos"][0] == {"nome": "Concurso público", "n": 2, "valor": 9000.0}
    ent = {e["nome"]: e for e in r["entidades"]}
    assert ent["Município de Vila Fictícia"] == {"nif": "501000001", "nome": "Município de Vila Fictícia", "n": 2, "valor": 10000.0, "ajuste_n": 1, "ajuste_valor": 1000.0}
    emp = {e["nome"]: e for e in r["empresas"]}
    assert emp["Empresa Alfa, Lda."]["valor"] == 5500.0 and emp["Beta S.A."]["valor"] == 4500.0
    # As pessoas singulares e quem não tem NIF de pessoa coletiva só contam nos totais, sem nome
    assert r["outros_adjudicatarios"] == {"n": 2, "valor": 700.0}
    assert "Fictícia" not in json.dumps(r["empresas"]) and "Pessoa" not in json.dumps(r, ensure_ascii=False)
    assert r["municipios"] == [{"nome": "vila ficticia", "nuts": "", "n": 2, "valor": 10000.0, "ajuste_n": 1, "ajuste_valor": 1000.0}]
    assert [m["id"] for m in r["maiores"]] == ["2", "1", "3", "4"]
    assert r["maiores"][2]["adjudicatarios"] == [] and r["maiores"][2]["outros_adjudicatarios"] == 1


def test_fornecedor_de_outro_pais():
    f = lambda nome, pais="FRA", nif="-": ct.fornecedor({"nifEntContrato": nif, "descEntContrato": nome, "codPaisEntContrato": pais})
    assert f("Redes Fictícias Networks") == "empresa" and f("ESTALEIRO FICTÍCIO B.V.", "NLD") == "empresa" and f("Ficticia SAU", "ESP") == "empresa"
    # Sem forma jurídica não se sabe se é uma pessoa: conta à parte, sem nome
    assert f("Nome Fictício") == "estrangeiro"
    # Em Portugal, sem NIF e sem forma jurídica, é uma pessoa singular
    assert f("Nome Fictício Banco", "PRT") == "singular" and f("Nome Fictício", None) == "singular"
    c = _c("9", 100.0, "Concurso público", ("600000002", "Hospital Fictício, EPE"), [("-", "Nome Fictício")])
    c["adjudicatarios"][0]["codPaisEntContrato"] = "ESP"
    r = ct.resumir_ano([c], 2026)
    assert r["de_outro_pais"] == {"n": 1, "valor": 100.0} and r["outros_adjudicatarios"]["n"] == 0
    assert (r["maiores"][0]["de_outro_pais"], r["maiores"][0]["outros_adjudicatarios"]) == (1, 0)


def test_dias_entre_atualizacoes():
    assert ct._dias("2026-11-01T10:00:00", "2026-12-06T10:00:00") == 35
    assert ct._dias(None, "2026-12-06T10:00:00") == 9999 and ct._dias("2026-12-06", None) == 0


def test_resumir_zip(tmp_path):
    z = tmp_path / "contratos2026.zip"
    with zipfile.ZipFile(z, "w") as f:
        f.writestr("Contratos2026.json", json.dumps(CONTRATOS))
    assert ct.resumir_zip(z, 2026)["n"] == 5
