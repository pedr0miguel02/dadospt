"""Subvenções, benefícios fiscais e emissões: a leitura dos ficheiros oficiais e a proteção das pessoas singulares."""
import io
import json
import zipfile
from pathlib import Path

from pipeline import emissoes, folhas, subvencoes

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas"


def test_natureza_pelo_nif():
    assert subvencoes.natureza("501442600") == "c"
    assert subvencoes.natureza("600000001") == "c"
    assert subvencoes.natureza("212345678") == "s"
    assert subvencoes.natureza("E12345") == "e"
    assert subvencoes.natureza("740000000") == "s"


def test_valor_nas_varias_formas():
    assert subvencoes.valor("19706.849999999999") == 19706.849999999999
    assert subvencoes.valor("1.234,56") == 1234.56
    assert subvencoes.valor("1.234.567") == 1234567
    assert subvencoes.valor("") is None


def test_tipo_de_quem_da():
    assert subvencoes.tipo_de("MUNICÍPIO DE LISBOA") == "camaras"
    assert subvencoes.tipo_de("JUNTA DE FREGUESIA DE ARROIOS") == "freguesias"
    assert subvencoes.tipo_de("INSTITUTO DA SEGURANÇA SOCIAL DOS AÇORES I.P.R.A") == "regioes"
    assert subvencoes.tipo_de("SECRETARIA REGIONAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA") == "regioes"
    assert subvencoes.tipo_de("FUNDO AMBIENTAL") == "estado"


def _xlsx() -> bytes:
    b = io.BytesIO()
    m = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    r = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("xl/workbook.xml", f'<workbook xmlns="{m}" xmlns:r="{r}"><sheets><sheet name=" Um " sheetId="1" r:id="a"/></sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="a" Target="worksheets/sheet1.xml"/></Relationships>')
        z.writestr("xl/sharedStrings.xml", f'<sst xmlns="{m}"><si><t>Olá</t></si><si><r><t>do</t></r><r><t>is</t></r></si></sst>')
        z.writestr("xl/worksheets/sheet1.xml", f'<worksheet xmlns="{m}"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1"><v>2.5</v></c></row><row r="2"><c r="B2" t="s"><v>1</v></c></row></sheetData></worksheet>')
    return b.getvalue()


def test_folhas_em_corrente():
    livro = folhas.Livro(_xlsx())
    assert list(livro.folhas) == ["Um"]
    assert list(livro.linhas("Um")) == [["Olá", None, 2.5], [None, "dois"]]


def test_chave_sem_palavras_comuns():
    assert emissoes.chave("Fábrica de Cimento de Souselas, S.A.") == {"cimento", "souselas"}


def test_os_dados_guardados_batem_certo():
    d = json.loads((DADOS / "subvencoes.json").read_text(encoding="utf-8"))
    for ano, x in d["anos"].items():
        assert abs(sum(x["tipos"].values()) - x["total"]) < 10, ano
        assert abs(sum(x["natureza"].values()) - x["total"]) < 10, ano
        assert not any("CONTRAGARANTIA" in q[0].upper() for q in x["dadores"]), ano
    e = json.loads((DADOS / "emissoes.json").read_text(encoding="utf-8"))
    assert all(len(i["v"]) == len(e["anos"]) for i in e["instalacoes"])
    c = json.loads((DADOS / "contas-estado.json").read_text(encoding="utf-8"))
    k = len(c["anos"]) - 1
    r = {q: (v["e"][k] or 0) for q, v in c["receitas"].items()}
    assert abs(r["D2REC"] + r["D5REC"] + r["D61REC"] + r["P11_P12_P131"] + r["D4REC"] + r["D39REC"] + r["D7REC"] + r["D9REC"] - r["TR"]) < 1


def test_piramides_em_grupos_de_cinco():
    from pipeline import maquina
    idades = ["TOTAL", "Y_LT1", *[f"Y{a}" for a in range(1, 100)], "Y_OPEN", "UNK"]
    n = len(idades)
    j = {"id": ["age", "sex", "time"], "size": [n, 2, 1], "value": {},
         "dimension": {"age": {"category": {"index": {a: i for i, a in enumerate(idades)}}}, "sex": {"category": {"index": {"M": 0, "F": 1}}}, "time": {"category": {"index": {"2020": 0}}}}}
    for i, a in enumerate(idades):
        for s in (0, 1):
            j["value"][str(i * 2 + s)] = 101 if a == "TOTAL" else 0 if a == "UNK" else 1
    p = maquina.piramides(j)
    assert p["anos"] == [2020] and len(p["grupos"]) == 18
    assert p["h"][0] == [5] * 17 + [16]


def test_causas_de_morte_somam_o_total():
    d = json.loads((DADOS / "causas-morte.json").read_text(encoding="utf-8"))
    for sexo in ("M", "F", "anos"):
        for i, t in enumerate(d["total"][sexo]):
            assert abs(sum(g[sexo][i] for g in d["grupos"]) - t) <= 5, (sexo, i)
