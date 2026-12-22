import io
import json
from pathlib import Path

import openpyxl
import pytest

from pipeline import agua

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "agua.json"


def test_numeros_como_vem_nos_ficheiros():
    assert agua.valor("1.234,5") == 1234.5 and agua.valor("0.34") == 0.34 and agua.valor(7) == 7.0
    assert agua.valor("NA") is None and agua.valor("NR ") is None and agua.valor(None) is None


def test_ano_no_nome_do_ficheiro():
    p = '<a href="https://x/d/Relatorio_Dados_Indicadores_13.xlsx">2013</a><a href="https://x/d/Relatório_Indicadores_Dados_2019.xlsx">2019</a><a href="https://x/d/r_2017.XLSX">2017</a>'
    l = agua.ligacoes(p)
    assert sorted(l) == [2013, 2017, 2019] and "%C3%B3" in l[2019]


def livro(cab, linhas):
    w = openpyxl.Workbook()
    w.active.title = "Indicadores_2023"
    f = w.create_sheet("Dados_2023")
    f.append(cab)
    for l in linhas:
        f.append(l)
    b = io.BytesIO()
    w.save(b)
    return b.getvalue()


def test_ficheiro_com_as_colunas_dos_dois_formatos():
    novo = livro(["Empresa", "Periodo", "RamoAtividade", "Tipo Sistema", "Codigo Variavel", "Variavel", "Valor"], [
        ["CM de A", 2023, "AA", "Baixa", "dAA104b", "Encargo anual com tarifário geral", 100.456], ["CM de A", 2023, "AA", "Baixa", "dAA105b", "Encargo anual com tarifário social", "NA"],
        ["CM de A", 2023, "AA", "Baixa", "dAA048b", "Água entrada no sistema", 10], ["EPAL", 2023, "AA", "Alta", "dAA104a", "Encargo anual com tarifário geral", 1]])
    d = agua.ler_ficheiro(novo, True)
    assert d["encargo"]["AA"] == {"CM de A": 100.46} and d["extra"]["AA"]["CM de A"] == {"social": None, "entrada": 10.0}
    velho = livro(["Empresa", "Periodo", "RamoAtividade", "TipoSistema", "CodigoDado", "Variavel", "ValorRegulador"], [["CM de A", 2011, "RU", "Baixa", "dRU39b", "Encargo médio com o serviço de gestão de resíduos urbanos", "50,5"]])
    assert agua.ler_ficheiro(velho, False)["encargo"]["RU"] == {"CM de A": 50.5}


def test_a_entidade_num_ano_antigo():
    v = {"CM de Manteigas": 1.0, "SM de Abrantes": 2.0, "CM de Abrantes": 3.0, "Águas do Marco": 4.0}
    assert agua.nome_no_ficheiro("Águas Públicas em Altitude", "Manteigas", v) == "CM de Manteigas"
    assert agua.nome_no_ficheiro("Outra", "Abrantes", v) is None                       # duas possíveis: não se escolhe
    assert agua.nome_no_ficheiro("Companhia da Água Marco", "Marco de Canaveses", v) == "Águas do Marco"


def test_balanco_que_nao_fecha_nao_se_mostra():
    assert agua.fecha({"entrada": 100, "medida": 60, "fugas": 38}) and not agua.fecha({"entrada": 100, "medida": None}) and not agua.fecha({})


def test_dados_guardados():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    agua.conferir(d)
    assert set(d["segura"]["2024"]["concelhos"]) >= {"1106", "4901"} and {v[1] for v in d["valores"]["AA08b"].values()} <= {0, 1, 2, 3}
    with pytest.raises(ValueError, match="balanço"):
        agua.conferir({**d, "balanco": {**d["balanco"], "fugas": 0}})
