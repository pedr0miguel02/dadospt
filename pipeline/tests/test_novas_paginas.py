"""As recolhas das páginas novas: Portugal no mundo, combustíveis, hospitais do SNS e Diário da República."""

from pipeline import combustiveis, diario_republica, mundo, saude_hospitais


# --- Banco Mundial ------------------------------------------------------------------------------

def test_mundo_ler_ignora_vazios_e_ordena():
    paginas = [[
        {"country": {"id": "PT"}, "date": "2024", "value": 2.1},
        {"country": {"id": "PT"}, "date": "2023", "value": 2.5},
        {"country": {"id": "BR"}, "date": "2024", "value": None},
        {"country": {"id": "EU"}, "date": "2024", "value": 1.0},
        {"country": {"id": ""}, "date": "2024", "value": 9},
    ], None]
    r = mundo.ler(paginas)
    assert list(r) == ["EU", "PT"]
    assert list(r["PT"].items()) == [("2023", 2.5), ("2024", 2.1)]


def test_mundo_ultimos_so_paises_e_referencias():
    linhas = [
        {"country": {"id": "PT"}, "date": "2025", "value": 53145.7},
        {"country": {"id": "EU"}, "date": "2025", "value": 65503.1},
        {"country": {"id": "1W"}, "date": "2025", "value": 25704.0},
        {"country": {"id": "ZH"}, "date": "2025", "value": 4840.3},  # agregado (África Oriental e Austral)
        {"country": {"id": "AW"}, "date": "2024", "value": 51712.0},
        {"country": {"id": "BR"}, "date": "2025", "value": None},
    ]
    r = mundo.ultimos(linhas, {"PT", "AW", "BR"})
    assert r == {"1W": ["2025", 25704.0], "AW": ["2024", 51712.0], "EU": ["2025", 65503.1], "PT": ["2025", 53145.7]}


def test_mundo_classificar_tira_os_agregados():
    lista = [
        {"iso2Code": "PT", "region": {"id": "ECS", "value": "Europe & Central Asia"}, "incomeLevel": {"id": "HIC"}},
        {"iso2Code": "ZH", "region": {"id": "NA", "value": "Aggregates"}, "incomeLevel": {"id": "NA"}},
        {"iso2Code": "AO", "region": {"id": "SSF", "value": "Sub-Saharan Africa "}, "incomeLevel": {"id": "LMC"}},
    ]
    assert mundo.classificar(lista) == {"AO": {"r": "SSF", "i": "LMC"}, "PT": {"r": "ECS", "i": "HIC"}}


# --- Combustíveis (DGEG) ------------------------------------------------------------------------

def test_preco_com_virgula_e_euro():
    assert combustiveis.preco("1,599 €") == 1.599
    assert combustiveis.preco("1.72 €/litro") == 1.72
    assert combustiveis.preco("") is None and combustiveis.preco(None) is None


def test_juntar_um_registo_por_posto():
    linha = {"Id": 7, "Nome": " Posto A ", "Marca": "X", "Municipio": "Lisboa", "Distrito": "Lisboa", "Latitude": 38.7, "Longitude": -9.1}
    r = combustiveis.juntar({
        "gasoleo": [{**linha, "Preco": "1,599 €", "DataAtualizacao": "2026-12-10 08:00"}],
        "gasolina95": [{**linha, "Preco": "1,749 €", "DataAtualizacao": "2026-12-11 09:00"}, {**linha, "Id": 8, "Preco": "", "Latitude": 1, "Longitude": 1}],
    }, lambda mun, dist: "1106" if mun == "Lisboa" else None)
    assert len(r) == 1
    p = r[0]
    assert p["n"] == "Posto A" and p["c"] == "1106"
    assert p["p"] == {"gasoleo": [1.599, "2026-12-10 08:00"], "gasolina95": [1.749, "2026-12-11 09:00"]}


# --- Hospitais do SNS ---------------------------------------------------------------------------

def test_limpar_nome_tira_a_forma_juridica():
    assert saude_hospitais.limpar_nome("Unidade Local de Saúde da Guarda, EPE") == "Unidade Local de Saúde da Guarda"
    assert saude_hospitais.limpar_nome("Hospital de Cascais,  PPP") == "Hospital de Cascais"


def test_ler_registos_do_mes():
    regs = [
        {"fields": {"instituicao": "ULS X, EPE", "regiao": "Região de Saúde do Norte", "localizacao_geografica": [41.1, -8.6], "campo": 87.4}},
        {"fields": {"instituicao": "ULS Y, EPE", "regiao": "Região de Saúde do Centro", "localizacao_geografica": None, "campo": 50}},
        {"fields": {"instituicao": "ULS Z, EPE", "regiao": "Região de Saúde do Centro", "localizacao_geografica": {"lat": 40.2, "lon": -8.4}}},
    ]
    r = saude_hospitais.ler(regs, "campo")
    assert r == {"ULS X": {"r": "Norte", "lat": 41.1, "lon": -8.6, "v": 87.4}}


# --- Diário da República ------------------------------------------------------------------------

RSS = """<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Diário do Dia - Série I</title>
<item><title>Decreto-Lei n.º 227/2026  -  Diário da República n.º 239/2026, Série I de 2026-12-11</title>
<description>Presidência do Conselho de Ministros Altera o Decreto-Lei n.º 59/2022.</description>
<link>https://diariodarepublica.pt/dr/detalhe/decreto-lei/227-2026-1203684952</link></item>
<item><title>Portaria n.º 563-B/2026/1  -  Diário da República n.º 239/2026, Suplemento, Série I de 2026-12-11</title>
<description>Finanças e Ambiente e Energia Procede à revisão das taxas unitárias.</description>
<link>https://diariodarepublica.pt/dr/detalhe/portaria/563-b-2026-1204392185</link></item>
<item><title>Lixo sem formato</title><description>x</description><link>https://example.com/</link></item>
</channel></rss>"""


def test_dr_ler_feed():
    atos = diario_republica.ler(RSS)
    assert len(atos) == 2
    dl, port = atos
    assert dl["tipo"] == "Decreto-Lei" and dl["numero"] == "227/2026" and dl["data"] == "2026-12-11"
    assert dl["emissor"] == "Presidência do Conselho de Ministros" and dl["sumario"].startswith("Altera")
    assert dl["id"] == "227-2026-1203684952" and not dl["suplemento"] and dl["diario"] == "239/2026"
    assert port["emissor"] == "Finanças e Ambiente e Energia" and port["suplemento"]


def test_dr_separar_emissor():
    assert diario_republica.separar("Assembleia da República Recomenda ao Governo o reforço") == ("Assembleia da República", "Recomenda ao Governo o reforço")
    assert diario_republica.separar("Presidência da República Nomeia a ministra") == ("Presidência da República", "Nomeia a ministra")
    assert diario_republica.separar("Aprova o regime")[0] == ""


# --- Taxas do IMT e do imposto do selo ------------------------------------------------------------

from pipeline import taxas_legais  # noqa: E402

_HPP = ("Até 106 346 0 De mais de 106 346 e até 145 470 2 De mais de 145 470 e até 198 347 5 "
        "De mais de 198 347 e até 330 539 7 De mais de 330 539 e até 660 982 8 "
        "De mais de 660 982 e até 1 150 853 6 (taxa única) Superior a 1 150 853 7,5 (taxa única)")
_JOVEM = ("Até 330 539 0 De mais de 330 539 e até 660 982 8 De mais de 660 982 e até 1 150 853 6 (taxa única) "
          "Superior a 1 150 853 7,5 (taxa única)")
_OUTRA = ("Até 106 346 1 De mais de 106 346 e até 145 470 2 De mais de 145 470 e até 198 347 5 "
          "De mais de 198 347 e até 330 539 7 De mais de 330 539 e até 633 931 8 "
          "De mais de 633 931 e até 1 150 853 6 (taxa única) Superior a 1 150 853 7,5 (taxa única)")
_CIMT = (f"Artigo 17.º Taxas 1 - As taxas do IMT são as seguintes: a) Aquisição de prédio urbano destinado exclusivamente a "
         f"habitação própria e permanente: {_HPP} b) Aquisição de prédio urbano por jovens: {_JOVEM} "
         f"c) Aquisição de prédio urbano destinado exclusivamente a habitação: {_OUTRA} "
         "d) Aquisição de prédios rústicos - 5 %; e) Aquisição de outros prédios urbanos e outras aquisições onerosas - 6,5 %. "
         "10 - A taxa é sempre de 7,5 % na aquisição de prédio urbano destinado a habitação por sujeito passivo não residente.")


def test_taxas_escaloes_le_limites_taxas_e_taxa_unica():
    e = taxas_legais.escaloes(_HPP)
    assert [x["ate"] for x in e] == [106346, 145470, 198347, 330539, 660982, 1150853, None]
    assert [x["taxa"] for x in e] == [0, 2, 5, 7, 8, 6, 7.5]
    assert [x["unica"] for x in e] == [False] * 5 + [True, True]


def test_taxas_ler_cimt():
    d = taxas_legais.ler_cimt(_CIMT)
    assert d["hpp_jovem"][0] == {"ate": 330539, "taxa": 0, "unica": False}
    assert d["habitacao"][4] == {"ate": 633931, "taxa": 8, "unica": False}
    assert (d["rusticos"], d["outros_urbanos"], d["nao_residentes"]) == (5, 6.5, 7.5)


def test_taxas_verificar_imt_recusa_tabela_dos_jovens_errada():
    d = taxas_legais.ler_cimt(_CIMT)
    d["hpp_jovem"][0]["ate"] = 198347
    try:
        taxas_legais.verificar_imt(d)
    except ValueError:
        return
    raise AssertionError("devia recusar")


def test_taxas_ler_tgis():
    t = ("1.1 Aquisição onerosa ou por doação do direito de propriedade sobre imóveis 0,8 % "
         "17.1.1 Crédito de prazo inferior a um ano – por cada mês ou fração 0,04 % "
         "17.1.2 Crédito de prazo igual ou superior a um ano 0,5 % 17.1.3 Crédito de prazo igual ou superior a cinco anos 0,6 % "
         "17.2.1 Crédito ao consumo de prazo inferior a um ano – por cada mês 0,141 % 17.2.2 Igual ou superior a um ano 1,76 % "
         "17.2.3 Igual ou superior a cinco anos 1,76 % 17.3.1 Juros cobrados 4 % 17.3.4 Comissões e contraprestações 4 %")
    r = taxas_legais.ler_tgis(t)
    assert r == {"aquisicao_imoveis": 0.8, "credito": {"mes": 0.04, "ano": 0.5, "cinco_anos": 0.6},
                 "credito_consumo": {"mes": 0.141, "ano": 1.76, "cinco_anos": 1.76}, "juros": 4.0, "comissoes": 4.0}
