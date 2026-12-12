"""Trabalhadores, contas de gerência e FFD das câmaras (pipeline/autarquias_dgal.py).

As linhas abaixo têm a disposição das folhas de Excel da DGAL; os valores são FICTÍCIOS.
"""

from __future__ import annotations

from pipeline import autarquias_dgal as a
from pipeline.financas_locais import Municipios

M = Municipios()


def test_trabalhadores():
    linhas = [
        ["NÚMERO DE TRABALHADORES"], [],
        ["MUNICÍPIOS", "2024", None, None, "2025", None, None],
        [None, "H", "M", "Total", "H", "M", "Total"],
        *[[n, "10", "20", "30", "11", "21", "32"] for n in [f"X{k}" for k in range(1)]],
    ]
    # 300 municípios reais, para passar a verificação de cobertura
    nomes = [n for c, n in M.ref.items() if M.codigo(n.upper()) == c][:300]
    linhas += [[n.upper(), "10", "20", "30", "11", "21", "32"] for n in nomes]
    linhas += [["Total Geral", "1000", "2000", "3000", "1100", "2100", "3200"]]
    r = a.ler_trabalhadores(linhas, M)
    assert r["anos"] == [2024, 2025] and r["total"] == [[1000, 2000], [1100, 2100]]
    assert len(r["municipios"]) == 300 and next(iter(r["municipios"].values())) == [[10, 20], [11, 21]]


def test_conta():
    cab = [None, None, "Municipio", None, None, None, None, "Economica", None, "0100000000", None, "0102020000"]
    nomes = [(c, n) for c, n in M.ref.items() if M.codigo(n.upper()) == c][:295]
    linhas = [["DEMONSTRAÇÃO"], cab, [None, None, "Designação", "NIF"]]
    linhas += [[None, None, n.upper(), "501234567", None, "01/01/2026", None, "", None, "1000.4", None, "250.00"] for _, n in nomes]
    r = a.ler_conta(linhas, {"impostos_diretos": "0100000000", "imi": "0102020000"}, M)
    assert r[nomes[0][0]] == [1000, 250] and len(r) == 295


def test_ligacoes_contas():
    pagina = (
        '<b>Contas de Gerência 2025\xa0</b>(informação disponível) '
        '<a href="/ficheiros/?a=1">Demonstração de Execução Orçamental da Receita</a> <a href="/ficheiros/?a=2">Demonstração de Execução Orçamental da Receita</a>'
        '<a href="/ficheiros/?a=3">Demonstração de Execução Orçamental da Despesa</a>'
        '<b>Contas de Gerência 2019</b> (informação) <a href="/ficheiros/?a=9">Receita Liquidada</a>'
    )
    r = a.ligacoes_contas(pagina)
    assert list(r) == [2025] and r[2025]["receita"].endswith("a=1") and r[2025]["despesa"].endswith("a=3")


def test_ffd():
    linhas = [
        [], ["LOE/2026 | Fundo"], [], ["46023", None, "(euros)"],
        ["Município", "2026", None, "Duodécimos 2026 (Jan-Nov)", None],
        [None, "Pessoal", "Transportes", "Pessoal", "Transportes"],
        ["ABRANTES", "1000", "200", "83", "17"],
        ["LAGOA", "10", "0", "1", "0"],
        ["Total", "1010", "200", "84", "17"],
    ]
    assert a.ler_ffd(linhas, M) == {"0806": 10, "1401": 1200}
    assert a.area_ffd("FFD Ação Social - duodécimos de 2026") == "Ação social"
    assert a.area_ffd("FFD_Saúde_2026") == "Saúde"
    texto = "Em 2026 , o montante global do FFD encontra-se fixado até ao valor total de € 1 455 329 381 pela Lei - Saúde, até ao valor de € 157 297 748 ; - Ação social, até ao valor de € 96 552 297 ."
    g = a.globais_ffd(texto)
    assert g["total"] == 1455329381 and g["areas"] == {"Saúde": 157297748, "Ação social": 96552297}


def test_detalhe_e_gravacao(tmp_path):
    cab = [None, None, "Municipio", None, None, None, None, "Economica", None, "0100000000", None, "0102000000", "0102020000"]
    desc = [None] * 7 + ["Descrição Economica", None, "Impostos diretos", None, "Outros", "Imposto  municipal sobre imóveis"]
    nomes = [(c, n) for c, n in M.ref.items() if M.codigo(n.upper()) == c][:295]
    linhas = [["DEMONSTRAÇÃO"], cab, desc]
    linhas += [[None, None, n.upper(), "501234567", None, "", None, "", None, "1000.4", None, "250", "0"] for _, n in nomes]
    nomes_r, valores = a.ler_detalhe(linhas, M)
    c0 = nomes[0][0]
    assert nomes_r["0102020000"] == "Imposto municipal sobre imóveis"
    assert valores[c0] == {"0100000000": 1000, "0102000000": 250}  # os zeros ficam de fora
    # Gravar e voltar a ler dá o mesmo, com os anos em colunas
    anos = {"2024": {"r": {c0: {"0100000000": 5}}, "d": {}}, "2025": {"r": valores, "d": {c0: {"0100000000": 7}}}}
    a.gravar_detalhe(tmp_path, {"r": nomes_r, "d": {"0100000000": "Despesas com o pessoal"}}, anos, {"2025": {"receita": "u"}}, {"fonte": "DGAL"})
    n2, anos2, rec2 = a.ler_detalhe_gravado(tmp_path)
    assert (tmp_path / "contas_receita.json").exists() and (tmp_path / "contas_despesa.json").exists()
    assert anos2["2024"]["r"][c0] == {"0100000000": 5} and anos2["2025"]["r"][c0] == valores[c0]
    assert anos2["2025"]["d"][c0] == {"0100000000": 7} and rec2 == {"2025": {"receita": "u"}}
    assert "0102020000" not in n2["r"]  # só os nomes das rubricas com valores
