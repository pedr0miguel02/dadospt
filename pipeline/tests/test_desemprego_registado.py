"""Desemprego registado do IEFP por concelho. Os valores são fictícios."""

import io
import json
from xml.sax.saxutils import escape
import zipfile
from pathlib import Path

import pytest

from pipeline import desemprego_registado as m
from pipeline.adapters import Contexto
from pipeline.adapters import iefp


def xlsx(folhas: dict[str, list[list]]) -> bytes:
    """Um XLSX mínimo, com texto em linha (o leitor do módulo só precisa disto)."""
    def celula(r, c, v):
        ref = f"{chr(65 + c)}{r + 1}"
        if v is None:
            return ""
        if isinstance(v, (int, float)):
            return f'<c r="{ref}"><v>{v}</v></c>'
        return f'<c r="{ref}" t="inlineStr"><is><t>{escape(str(v))}</t></is></c>'

    ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        sheets, rels = [], []
        for k, (nome, linhas) in enumerate(folhas.items(), start=1):
            sheets.append(f'<sheet name="{nome}" sheetId="{k}" r:id="rId{k}"/>')
            rels.append(f'<Relationship Id="rId{k}" Target="worksheets/sheet{k}.xml" Type="x"/>')
            corpo = "".join(f'<row r="{r + 1}">' + "".join(celula(r, c, v) for c, v in enumerate(l)) + "</row>" for r, l in enumerate(linhas))
            z.writestr(f"xl/worksheets/sheet{k}.xml", f"<worksheet {ns}><sheetData>{corpo}</sheetData></worksheet>")
        z.writestr("xl/workbook.xml", f"<workbook {ns}><sheets>{''.join(sheets)}</sheets></workbook>")
        z.writestr("xl/_rels/workbook.xml.rels", f'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">{"".join(rels)}</Relationships>')
    return b.getvalue()


def quadros(mes="202610"):
    cab = [None, f"Ano Mês: {mes}"]
    q1 = [[], cab, [],
          [None, None, "Região", "Concelho", "Género", None, "Tempo de Inscrição", None, "Situação face emprego", None, "Total"],
          [None, None, None, None, "Homens", "Mulheres", "< 1 Ano", "1 Ano E +", "1º Emprego", "Novo Emprego", None],
          [None, 1, "Norte", "ALIJÓ", 10, 20, 18, 12, 5, 25, 30],
          [None, 1, None, "FREIXO ESPADA À CINTA", 4, 6, 7, 3, 1, 9, 10],
          [None, None, "Total", "Norte", 14, 26, 25, 15, 6, 34, 40],
          [None, 2, "Centro", "ALIJÓ", 1, 0, 1, 0, 0, 1, 1],
          [None, "Continente", None, None, 15, 26, 26, 15, 6, None, 41]]
    q2 = [[], cab, [],
          [None, "Região", "Concelho", None, "Grupo Etário", None, "Grupo Etário", None, "Grupo Etário", None, "Grupo Etário", "Total"],
          [None, None, None, 0, "< 25 Anos", 25, "25 - 34 Anos", 35, "35 - 54 Anos", 55, "55 Anos e +", None],
          [None, "Norte", "ALIJÓ", None, 3, None, 7, None, 12, None, 8, 30],
          [None, None, "FREIXO ESPADA À CINTA", None, None, None, 2, None, 5, None, 3, 10],
          [None, "Centro", "ALIJÓ", None, 1, None, 0, None, 0, None, 0, 1]]
    q3 = [[], cab, [],
          [None, "Região", "Concelho", "Nível Escolar.", None, None, None, None, None, "Total"],
          [None, None, None, "< 1º Ciclo EB", "1º Ciclo EB", "2º Ciclo EB", "3º Ciclo EB", "Secundário", "Superior", None],
          [None, "Norte", "ALIJÓ", 1, 4, 5, 6, 9, 5, 30],
          [None, None, "FREIXO ESPADA À CINTA", 1, 1, 2, 2, 3, 1, 10],
          [None, "Centro", "ALIJÓ", 0, 0, 0, 1, 0, 0, 1]]
    q4 = [[], cab, [],
          [None, "Região", None, "Concelho", "Desempregados", "Inscritos", None, "Colocações", None, None],
          [None, None, None, None, "Homens", "Mulheres", "Total", "Homens", "Mulheres", "Total"],
          [None, "Norte", None, "ALIJÓ", 2, 3, 5, 1, 0, 1],
          [None, None, None, "FREIXO ESPADA À CINTA", 1, 1, 2, 0, 0, 0]]
    q5 = [[], cab, [],
          [None, "Região", "Concelho", "Motivos de Inscrição", None, None, None, None, None, None, "Total"],
          [None, None, None, "Ex-Inactivos", "Despedido", "Despediu-se", "Despedim. mút. acordo", "Fim trab. não permanente",
           "Trabalh. conta própria", "Outros motivos", None],
          [None, "Norte", "ALIJÓ", 1, 1, 0, 0, 2, 0, 1, 5]]
    return {"Quadro I": q1, "Quadro II": q2, "Quadro III": q3, "Quadro IV": q4, "Quadro V": q5}


@pytest.fixture
def dois_concelhos(monkeypatch):
    monkeypatch.setattr(m, "continente", lambda: {"ALIJO": "1701", "FREIXO DE ESPADA A CINTA": "0404", "FREIXO ESPADA CINTA": "0404"})


def test_le_o_mes_soma_linhas_repetidas_e_completa_partes(dois_concelhos):
    d = m.ler_mes(xlsx(quadros()), "2026-10")
    assert set(d) == {"1701", "0404"}
    # Alijó aparece em duas regiões: as linhas somam-se
    assert d["1701"]["total"] == [31] and d["1701"]["sexo"] == [11, 20]
    assert d["1701"]["idade"] == [4, 7, 12, 8]
    # Uma célula vazia é zero
    assert d["0404"]["idade"] == [0, 2, 5, 3]
    assert d["1701"]["novos"] == [2, 3] and d["1701"]["colocacoes"] == [1]
    # Freixo não aparece no quadro V: os motivos ficam a zero
    assert d["0404"]["motivos"] == [0] * 7


def test_recusa_outro_mes_e_totais_que_nao_batem(dois_concelhos):
    with pytest.raises(m.FicheiroInvalido):
        m.ler_mes(xlsx(quadros()), "2026-09")
    q = quadros()
    q["Quadro II"][5][4] = 99
    with pytest.raises(m.FicheiroInvalido):
        m.ler_mes(xlsx(q), "2026-10")


def test_le_o_quadro_3_nos_dois_formatos():
    novo = [[], [None, "Quadro 3 -  DESEMPREGO REGISTADO,   POR  REGIÕES"], [None, "Situação no fim do mês"],
            [None, None, "OUTUBRO 2026", "%", "SETEMBRO 2026", "%"],
            [None, "PORTUGAL", 1000, 100, 990, 100], [None, "CONTINENTE", 960, 96, 950, 96],
            [None, "Açores", 15, 1.5, 15, 1.5], [None, "Madeira", 25, 2.5, 25, 2.5]]
    assert m.ler_pais(xlsx({"q3-4": novo}), "2026-10") == {"portugal": 1000, "continente": 960, "acores": 15, "madeira": 25}
    antigo = [[], [None, "QUADRO III - DESEMPREGO REGISTADO POR REGIÕES"], [None, "Situação no fim dos meses"],
              [None, None, 2012, None, None, None, 2013],
              [None, None, "JANEIRO", "%", "DEZEMBRO", "%", "JANEIRO", "%"],
              [None, "PORTUGAL", 1, 0, 2, 0, 1000], [None, "CONTINENTE", 1, 0, 2, 0, 960],
              [None, "Açores", 0, 0, 0, 0, 15], [None, "Madeira", 0, 0, 0, 0, 25]]
    assert m.ler_pais(xlsx({"QIII-QIV": antigo}), "2013-01")["portugal"] == 1000
    errado = [l[:] for l in novo]
    errado[4][2] = 1001
    with pytest.raises(m.FicheiroInvalido):
        m.ler_pais(xlsx({"q3-4": errado}), "2026-10")


def test_ods_nao_expande_repeticoes():
    t = "urn:oasis:names:tc:opendocument:xmlns:table:1.0"
    o = "urn:oasis:names:tc:opendocument:xmlns:office:1.0"
    tx = "urn:oasis:names:tc:opendocument:xmlns:text:1.0"
    conteudo = (f'<office:document-content xmlns:office="{o}" xmlns:table="{t}" xmlns:text="{tx}"><office:body><office:spreadsheet>'
                '<table:table table:name="Quadro_I">'
                '<table:table-row><table:table-cell office:value-type="string"><text:p>ALIJÓ</text:p></table:table-cell>'
                '<table:table-cell table:number-columns-repeated="2" office:value-type="float" office:value="7"/>'
                '<table:table-cell table:number-columns-repeated="16000"/></table:table-row>'
                '<table:table-row table:number-rows-repeated="1000000"><table:table-cell/></table:table-row>'
                '</table:table><table:table table:name="Outra"><table:table-row><table:table-cell/></table:table-row></table:table>'
                '</office:spreadsheet></office:body></office:document-content>')
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("content.xml", conteudo)
    folhas = m._folhas(b.getvalue(), lambda n: "quadro" in n.lower())
    g = folhas["Quadro_I"]
    assert list(folhas) == ["Quadro_I"]
    assert g.linha(0)[:3] == ["ALIJÓ", 7.0, 7.0] and g.n_col <= m.MAX_COLUNAS and g.n_lin == 2


def test_ligacoes_da_pagina():
    pub = {"monthly": [{"publicationId": "287082", "releases": [{"year": 2026, "months": [
        {"month": "out", "odsLink": "https://x/c-out.ods"}, {"month": "nov"}]}]},
        {"publicationId": "287013", "releases": [{"year": 2026, "months": [{"month": "out", "odsLink": "https://x/p-out.ods"}]}]}]}
    pagina = f"<script>var publications = {json.dumps(pub)};\nvar outra = 1;</script>"
    assert m.ligacoes(pagina) == {"2026-10": "https://x/c-out.ods"}
    assert m.ligacoes(pagina, m.PUBLICACAO_PAIS) == {"2026-10": "https://x/p-out.ods"}


def test_adaptador_le_os_totais_do_pais(tmp_path: Path):
    (tmp_path / "catalogo").mkdir()
    pasta = tmp_path / "data" / "autarquias"
    pasta.mkdir(parents=True)
    (pasta / "desemprego-registado.json").write_text(json.dumps({
        "pagina": "https://x", "atualizado": "2026-12-01T00:00:00Z",
        "pais": {"2026-09": {"portugal": 990, "continente": 950, "acores": 15, "madeira": 25},
                 "2026-10": {"portugal": 1000, "continente": 960, "acores": 15, "madeira": 25}}}), encoding="utf-8")
    t = iefp.obter(None, {"zona": "portugal"}, Contexto(pasta_catalogo=tmp_path / "catalogo"))
    pt = [(l.periodo_bruto, l.valor) for l in t.linhas if l.dimensoes["zona"] == "portugal"]
    assert pt == [("2026-09", 990.0), ("2026-10", 1000.0)]
