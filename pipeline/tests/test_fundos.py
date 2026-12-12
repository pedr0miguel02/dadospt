"""Fundos europeus (pipeline/fundos.py): leitura de XLSX e totais do PRR e do Portugal 2030.

Os ficheiros abaixo têm a estrutura dos publicados em dados.gov.pt; códigos, nomes e valores são FICTÍCIOS.
"""

from __future__ import annotations

import zipfile
from xml.sax.saxutils import escape

from pipeline import fundos as f

NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'


def _letra(i: int) -> str:
    s = ""
    i += 1
    while i:
        i, r = divmod(i - 1, 26)
        s = chr(65 + r) + s
    return s


def _xlsx(caminho, linhas, partilhados=True):
    """Um XLSX mínimo: textos partilhados (como no PRR) ou em linha (como no Portugal 2030)."""
    textos: list[str] = []
    xml_linhas = []
    for n, linha in enumerate(linhas, start=1):
        cels = []
        for i, v in enumerate(linha):
            ref = f"{_letra(i)}{n}"
            if v is None:
                continue
            if isinstance(v, (int, float)):
                cels.append(f'<c r="{ref}"><v>{v}</v></c>')
            elif partilhados:
                textos.append(v)
                cels.append(f'<c r="{ref}" t="s"><v>{len(textos) - 1}</v></c>')
            else:
                cels.append(f'<c r="{ref}" t="inlineStr"><is><t>{escape(v)}</t></is></c>')
        xml_linhas.append(f'<row r="{n}">{"".join(cels)}</row>')
    with zipfile.ZipFile(caminho, "w") as z:
        z.writestr("xl/worksheets/sheet1.xml", f'<worksheet {NS}><sheetData>{"".join(xml_linhas)}</sheetData></worksheet>')
        if partilhados:
            si = "".join(f"<si><t>{escape(t)}</t></si>" for t in textos)
            z.writestr("xl/sharedStrings.xml", f'<sst {NS}>{si}</sst>')
    return caminho


def test_ler_xlsx(tmp_path):
    p = _xlsx(tmp_path / "a.xlsx", [["a", "b", "c"], ["x", None, 3], ["y", "z", 4.5]])
    assert list(f.tabela(p)) == [{"a": "x", "b": None, "c": "3"}, {"a": "y", "b": "z", "c": "4.5"}]
    q = _xlsx(tmp_path / "b.xlsx", [["a", "b"], ["Ação & cia", 1]], partilhados=False)
    assert list(f.tabela(q)) == [{"a": "Ação & cia", "b": "1"}]


def test_codigos():
    assert f._codigo_investimento("RE-C01-i01") == "C01-i01"
    assert f._codigo_investimento("C03-i04-RAA") == "C03-i04"
    assert f._codigo_investimento("C05-i06.02") == "C05-i06"
    assert f._dico("14", "1413") == "1413"
    assert f._dico("04", "02") == "0402"
    assert f._dico("-", "-") is None


def test_prr(tmp_path):
    proj = _xlsx(tmp_path / "p.xlsx", [
        ["cd_projeto", "dt_referencia", "valor_aprovado", "valor_pago", "cd_investimento", "dt_efetiva_conclusao"],
        *[[f"P{k}", "2026-12-10", 1000, 500, "C02-i01", None] for k in range(1000)],
        ["N1", "2026-12-10", 4000, 4000, "C05-i06.02", "2025-01-01"],
    ])
    loc = _xlsx(tmp_path / "l.xlsx", [
        ["cd_projeto", "cd_distrito", "cd_concelho", "perc_valor_aprovado", "perc_valor_pago"],
        ["P0", "11", "1106", 60, 50],
        ["P0", "13", "1312", 40, 50],
        ["N1", "-", "-", 100, 100],
    ])
    contr = _xlsx(tmp_path / "c.xlsx", [
        ["Código do Contrato", "Montante Contratualizado", "Montante Subvenção", "Montante Empréstimos", "Valor Transferido"],
        ["C02-i01", 2000000, 2000000, 0, 1500000],
    ])
    r = f.resumir_prr(f.tabela(proj), f.tabela(loc), f.tabela(contr), {"C02": "Habitação"}, {"C02-i01": "Apoio à habitação"})
    assert (r["projetos"], r["concluidos"], r["aprovado"], r["pago"]) == (1001, 1, 1004000, 504000)
    assert r["componentes"][0] == {"codigo": "C02", "nome": "Habitação", "projetos": 1000, "aprovado": 1000000, "pago": 500000}
    assert [i["codigo"] for i in r["investimentos"]] == ["C02-i01"]  # sem nome conhecido, não entra
    assert r["concelhos"]["1106"] == {"projetos": 1, "aprovado": 600, "pago": 300}
    assert r["sem_concelho"] == {"projetos": 1, "aprovado": 4000, "pago": 4000}
    assert r["contratualizado"]["montante"] == 2000000 and r["data"] == "2026-12-10"


def test_pt2030(tmp_path):
    cab = ["Data", "Código da Operação", "Designação do Programa", "Sigla do Fundo", "Designação do Fundo", "Área Temática",
           "Fundo Aprovado", "Fundo Executado", "Fundo Pago", "Designação do estado da Operação"]
    ops = _xlsx(tmp_path / "o.xlsx", [cab, *[
        ["2026-10-31", f"OP{k}", "Programa Regional do Norte", "FEDER", "Fundo Europeu de Desenvolvimento Regional", "PME",
         100, 40, 50, "Em Execução"] for k in range(1000)
    ]], partilhados=False)
    reg = _xlsx(tmp_path / "r.xlsx", [
        ["Código da Operação", "Código do Distrito da Operação", "Código do Concelho da Operação", "Fundo Aprovado", "Fundo Executado", "Fundo Pago"],
        ["OP0", "03", "08", 70, 28, 35],
        ["OP0", "13", "12", 30, 12, 15],
    ], partilhados=False)
    r = f.resumir_pt2030(f.tabela(ops), f.tabela(reg))
    assert (r["operacoes"], r["aprovado"], r["executado"], r["pago"]) == (1000, 100000, 40000, 50000)
    assert r["fundos"][0]["sigla"] == "FEDER" and r["programas"][0]["operacoes"] == 1000
    assert r["concelhos"]["0308"] == {"operacoes": 1, "aprovado": 70, "executado": 28, "pago": 35}
    assert r["estados"] == {"Em Execução": 1000} and r["data"] == "2026-10-31"
