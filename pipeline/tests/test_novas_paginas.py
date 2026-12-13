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
