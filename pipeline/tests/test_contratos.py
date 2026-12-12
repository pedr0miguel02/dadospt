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


def test_resumir_zip(tmp_path):
    z = tmp_path / "contratos2026.zip"
    with zipfile.ZipFile(z, "w") as f:
        f.writestr("Contratos2026.json", json.dumps(CONTRATOS))
    assert ct.resumir_zip(z, 2026)["n"] == 5
