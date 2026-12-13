"""Testes das fontes acrescentadas em novembro de 2026: OCDE, Weekly Oil Bulletin e Portal da Transparência do SNS.

Os CSV seguem o formato das respostas reais (colunas e códigos SDMX), com poucos valores.
O Excel do Weekly Oil Bulletin é construído aqui com a mesma estrutura do ficheiro real
(folhas "Prices with taxes" e "Prices wo taxes", datas em número de série do Excel).
"""

import io
import zipfile
from datetime import date

import httpx
import pytest

from pipeline import periodos
from pipeline.adapters import Contexto, RespostaInesperada, selecionar
from pipeline.adapters import ocde, petroleo, sns
from pipeline.rede import Cliente, PedidoInvalido


def _cliente(tratar):
    return Cliente(transporte=httpx.MockTransport(tratar), dormir=lambda s: None)


def _ctx():
    return Contexto(pasta_catalogo=None, desde=None)


# --- OCDE ---------------------------------------------------------------------------

OCDE_CSV = (
    "STRUCTURE,STRUCTURE_ID,STRUCTURE_NAME,ACTION,REF_AREA,FREQ,MEASURE,UNIT_MEASURE,TIME_PERIOD,OBS_VALUE,OBS_STATUS,UNIT_MULT\n"
    "DATAFLOW,OECD.ECO.MPD:DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES(1.0),Analytical house prices indicators,I,PRT,Q,HPI_YDH,IX,2026-Q1,150.2,A,0\n"
    "DATAFLOW,OECD.ECO.MPD:DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES(1.0),Analytical house prices indicators,I,PRT,Q,HPI_YDH,IX,2026-Q2,152.9,P,0\n"
    "DATAFLOW,OECD.ECO.MPD:DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES(1.0),Analytical house prices indicators,I,PRT,Q,HPI_YDH,IX,2026-Q3,155.0,E,0\n"
    "DATAFLOW,OECD.ECO.MPD:DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES(1.0),Analytical house prices indicators,I,ESP,Q,HPI_YDH,IX,2026-Q2,121.4,A,0\n"
)


def test_ocde_pedido_e_leitura():
    pedidos = []

    def tratar(req):
        pedidos.append(req)
        return httpx.Response(200, text="﻿" + OCDE_CSV)

    t = ocde.obter(_cliente(tratar), {"fluxo": "OECD.ECO.MPD,DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES,1.0", "chave": "PRT+ESP.Q.HPI_YDH.IX", "inicio": "2000-Q1"}, _ctx())
    assert pedidos[0].url.path == "/public/rest/data/OECD.ECO.MPD,DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES,1.0/PRT+ESP.Q.HPI_YDH.IX"
    assert pedidos[0].url.params["format"] == "csvfile"
    assert pedidos[0].url.params["startPeriod"] == "2000-Q1"
    obs = selecionar(t, {"REF_AREA": "PRT"}, "trimestral")
    # A estimativa (E) não entra; o provisório (P) fica assinalado.
    assert [(o.periodo, o.valor, o.provisorio) for o in obs] == [("2026-Q1", 150.2, False), ("2026-Q2", 152.9, True)]
    assert [o.valor for o in selecionar(t, {"REF_AREA": "ESP"}, "trimestral")] == [121.4]


def test_ocde_exige_fluxo_e_chave():
    with pytest.raises(PedidoInvalido):
        ocde.obter(_cliente(lambda r: pytest.fail("sem pedido")), {"fluxo": "X"}, _ctx())


def test_ocde_resposta_que_nao_e_csv_de_dados():
    with pytest.raises(RespostaInesperada):
        ocde.obter(_cliente(lambda r: httpx.Response(200, text="<html>erro</html>")), {"fluxo": "F", "chave": "K"}, _ctx())


# --- Weekly Oil Bulletin ------------------------------------------------------------

def _excel_serial(d: date) -> int:
    return (d - date(1899, 12, 30)).days


def _folha(prefixo: str, linhas: list[tuple[date, float, float, float, float]]) -> str:
    """Cabeçalho como no ficheiro real: nomes técnicos, nomes longos, unidades e depois os dados."""
    cab = ["Consumer prices", "CTR", f"PT_price_{prefixo}_tax_euro95", f"PT_price_{prefixo}_tax_diesel",
           f"ES_price_{prefixo}_tax_euro95", f"ES_price_{prefixo}_tax_diesel", f"PT_price_{prefixo}_tax_LPG"]
    colunas = "ABCDEFG"

    def texto(ref, t):
        return f'<c r="{ref}" t="inlineStr"><is><t>{t}</t></is></c>'

    xml = ['<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>']
    xml.append('<row r="1">' + "".join(texto(f"{c}1", t) for c, t in zip(colunas, cab)) + "</row>")
    xml.append('<row r="2"><c r="C2" t="s"><v>0</v></c></row>')  # nome longo (texto partilhado)
    xml.append('<row r="3">' + texto("A3", "Date") + texto("C3", "1000 l") + "</row>")
    for i, (dia, *valores) in enumerate(linhas, start=4):
        celulas = f'<c r="A{i}"><v>{_excel_serial(dia)}</v></c>' + texto(f"B{i}", "PT")
        celulas += "".join(f'<c r="{c}{i}"><v>{v}</v></c>' for c, v in zip("CDEF", valores))
        xml.append(f'<row r="{i}">{celulas}</row>')
    xml.append("</sheetData></worksheet>")
    return "".join(xml)


def _excel(com, sem) -> bytes:
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("xl/workbook.xml", (
            '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
            '<sheet name="Prices with taxes" sheetId="1" r:id="rId1"/><sheet name="Prices wo taxes" sheetId="2" r:id="rId2"/>'
            "</sheets></workbook>"))
        z.writestr("xl/_rels/workbook.xml.rels", (
            '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Target="worksheets/sheet1.xml" Type="x"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml" Type="x"/>'
            "</Relationships>"))
        z.writestr("xl/sharedStrings.xml", (
            '<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            "<si><t>Euro-super 95</t></si></sst>"))
        z.writestr("xl/worksheets/sheet1.xml", _folha("with", com))
        z.writestr("xl/worksheets/sheet2.xml", _folha("wo", sem))
    return b.getvalue()


PAGINA_WOB = (
    '<a href="/document/download/abc_en?filename=Weekly%20Oil%20Bulletin%20Weekly%20prices%20with%20Taxes%20-%202026-11-16.xlsx">semana</a>'
    '<a href="/document/download/906e60ca_en?filename=Weekly_Oil_Bulletin_Prices_History_maticni_4web.xlsx">histórico</a>'
)


def test_petroleo_segue_a_ligacao_do_historico_e_le_as_duas_folhas():
    com = [(date(2026, 11, 16), 1887.0, 1802.0, 1650.5, 1580.25), (date(2026, 11, 9), 1922.0, 1830.0, 1660.0, 1590.0)]
    sem = [(date(2026, 11, 16), 915.1, 980.2, 800.0, 850.0), (date(2026, 11, 9), 940.0, 1000.0, 810.0, 860.0)]
    pedidos = []

    def tratar(req):
        pedidos.append(str(req.url))
        if req.url.path.endswith("weekly-oil-bulletin_en"):
            return httpx.Response(200, text=PAGINA_WOB)
        return httpx.Response(200, content=_excel(com, sem))

    t = petroleo.obter(_cliente(tratar), {}, _ctx())
    assert len(pedidos) == 2
    assert "Prices_History" in pedidos[1] and pedidos[1].startswith("https://energy.ec.europa.eu/document/download/906e60ca_en")
    gasolina = selecionar(t, {"pais": "PT", "produto": "euro95", "impostos": "com"}, "semanal", 0.001)
    assert sorted((o.periodo, o.valor) for o in gasolina) == [("2026-11-09", 1.922), ("2026-11-16", 1.887)]
    gasoleo_es = selecionar(t, {"pais": "ES", "produto": "diesel", "impostos": "sem"}, "semanal", 0.001)
    assert sorted((o.periodo, o.valor) for o in gasoleo_es) == [("2026-11-09", 0.86), ("2026-11-16", 0.85)]
    # O GPL e outras colunas não entram.
    assert {l.dimensoes["produto"] for l in t.linhas} == {"euro95", "diesel"}


def test_petroleo_sem_ligacao_para_o_historico():
    with pytest.raises(RespostaInesperada, match="histórico"):
        petroleo.obter(_cliente(lambda r: httpx.Response(200, text="<html>página nova</html>")), {}, _ctx())


def test_petroleo_ficheiro_que_nao_e_excel():
    def tratar(req):
        if req.url.path.endswith("weekly-oil-bulletin_en"):
            return httpx.Response(200, text=PAGINA_WOB)
        return httpx.Response(200, text="<html>erro</html>")

    with pytest.raises(RespostaInesperada, match="Excel"):
        petroleo.obter(_cliente(tratar), {}, _ctx())


def test_petroleo_folha_em_falta():
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("xl/workbook.xml", '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets/></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>')
    with pytest.raises(RespostaInesperada, match="folha"):
        petroleo.ler_folha(b.getvalue(), "Prices with taxes")


# --- frequência semanal ---------------------------------------------------------------

def test_semanal():
    assert periodos.valido("2026-11-16", "semanal")
    assert not periodos.valido("2026-02-30", "semanal")
    assert periodos.seguinte("2026-12-28", "semanal") == "2027-01-04"
    assert periodos.fim("2026-11-16", "semanal") == date(2026, 11, 16)
    # Uma data a meio da semana passa para a segunda-feira dessa semana.
    assert periodos.normalizar("2026-11-18", "semanal") == "2026-11-16"
    # Semanas sem boletim (ex.: Natal) não contam como lacunas.
    assert periodos.lacunas(["2026-12-14", "2027-01-04"], "semanal") == []


# --- SNS (Portal da Transparência) ---------------------------------------------------

SNS_ANTIGO = [
    {"periodo": "2023-12", "aces": "ACES Lisboa Norte", "total_utentes_sem_mdf_atribuido": 100},
    {"periodo": "2023-12", "aces": "ULS Matosinhos", "total_utentes_sem_mdf_atribuido": 50},
    {"periodo": "2024-01", "aces": "CSP da ULS Santa Maria", "total_utentes_sem_mdf_atribuido": 120},
    {"periodo": "2024-01", "aces": "CSP da ULS Matosinhos", "total_utentes_sem_mdf_atribuido": 40},
    {"periodo": "2026-07", "aces": "CSP da ULS Matosinhos", "total_utentes_sem_mdf_atribuido": 999},  # depois de "ate": não entra
]
SNS_NOVO = [
    {"periodo": "2026-07", "regiao": "LVT", "uls": "Santa Maria", "nacionalidade": "Portuguesa", "inscritos_em_csp_elegiveis_s_mdf_atribuido": 80},
    {"periodo": "2026-07", "regiao": "LVT", "uls": "Santa Maria", "nacionalidade": "Estrangeira", "inscritos_em_csp_elegiveis_s_mdf_atribuido": 20},
    {"periodo": "2026-07", "regiao": "Norte", "uls": "Póvoa Varzim / Vila do Conde", "nacionalidade": "Portuguesa", "inscritos_em_csp_elegiveis_s_mdf_atribuido": 7},
    # Agosto chegou incompleto (falta uma ULS): a ULS publicada entra, o total espera.
    {"periodo": "2026-08", "regiao": "LVT", "uls": "Santa Maria", "nacionalidade": "Portuguesa", "inscritos_em_csp_elegiveis_s_mdf_atribuido": 70},
]
SNS_PARAMETROS = {
    "conjuntos": [
        {"id": "utentes-inscritos-em-cuidados-de-saude-primarios", "campo": "total_utentes_sem_mdf_atribuido", "unidade": "aces", "ate": "2026-06"},
        {"id": "inscritoscuidadosdesaudeprimarios", "campo": "inscritos_em_csp_elegiveis_s_mdf_atribuido", "unidade": "uls", "desde": "2026-07"},
    ],
    "nomes": {"Póvoa Varzim / Vila do Conde": "Póvoa Varzim / Vila Conde"},
}


def _sns(req):
    if "utentes-inscritos-em-cuidados" in req.url.path:
        return httpx.Response(200, json=SNS_ANTIGO)
    return httpx.Response(200, json=SNS_NOVO)


def test_sns_soma_as_unidades_e_separa_as_uls():
    pedidos = []

    def tratar(req):
        pedidos.append(req)
        return _sns(req)

    t = sns.obter(_cliente(tratar), SNS_PARAMETROS, _ctx())
    assert pedidos[0].url.path.endswith("/utentes-inscritos-em-cuidados-de-saude-primarios/exports/json")
    assert pedidos[0].url.params["select"] == "periodo,aces,total_utentes_sem_mdf_atribuido"
    total = {o.periodo: o.valor for o in selecionar(t, {"uls": "Continente"}, "mensal")}
    # 2023-12: ACES e ULS somados; 2024-01: só ULS; 2026-07: as duas nacionalidades; 2026-08 incompleto.
    assert total == {"2023-12": 150, "2024-01": 160, "2026-07": 107}
    santa_maria = {o.periodo: o.valor for o in selecionar(t, {"uls": "Santa Maria"}, "mensal")}
    assert santa_maria == {"2024-01": 120, "2026-07": 100, "2026-08": 70}
    # O nome escrito de outra forma num dos conjuntos passa para o nome usado no catálogo.
    assert [o.valor for o in selecionar(t, {"uls": "Póvoa Varzim / Vila Conde"}, "mensal")] == [7]
    # Os ACES (antes de 2024) só entram no total, não como ULS.
    assert not any(l.dimensoes["uls"].startswith("ACES") for l in t.linhas)


def test_sns_campo_desaparecido():
    def tratar(req):
        return httpx.Response(200, json=[{"periodo": "2026-07", "uls": "Santa Maria", "outro_campo": 1}])

    with pytest.raises(RespostaInesperada, match="campos"):
        sns.obter(_cliente(tratar), {"conjuntos": [SNS_PARAMETROS["conjuntos"][1]]}, _ctx())


SNS_HOSPITAIS = [
    # Valores acumulados desde janeiro: só dezembro entra, como total do ano.
    {"tempo": "2025-11", "instituicao": "Unidade Local de Saúde de Braga, EPE", "total_urgencias": 900, "urgencia_psiquiatrica": None},
    {"tempo": "2025-12", "instituicao": "Unidade Local de Saúde de Braga, EPE", "total_urgencias": 1000, "urgencia_psiquiatrica": None},
    {"tempo": "2025-12", "instituicao": "Unidade Local de Saúde da Póvoa de Varzim/Vila do Conde, EPE", "total_urgencias": 300, "urgencia_psiquiatrica": 5},
    {"tempo": "2025-12", "instituicao": "Instituto Português Oncologia  F. Gentil - Porto, E.P.E.", "total_urgencias": 50, "urgencia_psiquiatrica": None},
    {"tempo": "2024-12", "instituicao": "Hospital de Cascais, PPP", "total_urgencias": 1200, "urgencia_psiquiatrica": 7},
]


def test_sns_hospitais_varios_campos_e_ano_pelo_mes_de_dezembro():
    pedidos = []

    def tratar(req):
        pedidos.append(req)
        return httpx.Response(200, json=SNS_HOSPITAIS)

    parametros = {
        "conjuntos": [{"id": "atendimentos-por-tipo-de-urgencia-hospitalar-link", "data": "tempo", "unidade": "instituicao",
                       "campos": ["total_urgencias", "urgencia_psiquiatrica"], "anual": True}],
        "nomes": {"Póvoa de Varzim/Vila do Conde": "Póvoa Varzim / Vila Conde", "Instituto Português Oncologia F. Gentil - Porto": "IPO Porto"},
    }
    t = sns.obter(_cliente(tratar), parametros, _ctx())
    assert pedidos[0].url.params["select"] == "tempo,instituicao,total_urgencias,urgencia_psiquiatrica"
    total = {o.periodo: o.valor for o in selecionar(t, {"uls": "Continente", "medida": "total_urgencias"}, "anual")}
    assert total == {"2024": 1200, "2025": 1350}
    assert {o.periodo: o.valor for o in selecionar(t, {"uls": "Braga", "medida": "total_urgencias"}, "anual")} == {"2025": 1000}
    assert [o.valor for o in selecionar(t, {"uls": "IPO Porto", "medida": "total_urgencias"}, "anual")] == [50]
    assert [o.valor for o in selecionar(t, {"uls": "Hospital de Cascais", "medida": "total_urgencias"}, "anual")] == [1200]
    # Os valores em falta não contam como zero nem como unidade.
    assert {o.periodo: o.valor for o in selecionar(t, {"uls": "Continente", "medida": "urgencia_psiquiatrica"}, "anual")} == {"2024": 7, "2025": 5}


def test_sns_conjunto_com_valores_nacionais_em_formato_longo():
    registos = [
        {"periodo": "2026-05", "indicador": "Chamadas Atendidas", "valor": 500.0},
        {"periodo": "2026-06", "indicador": "Chamadas Atendidas", "valor": 572.0},
        {"periodo": "2026-06", "indicador": "Tempo Médio de Espera (seg)", "valor": 282.5},
    ]
    parametros = {"conjuntos": [{"id": "atividade-operacional-do-sns-24", "campo": "valor", "chave": "indicador"}]}
    t = sns.obter(_cliente(lambda r: httpx.Response(200, json=registos)), parametros, _ctx())
    assert {o.periodo: o.valor for o in selecionar(t, {"indicador": "Chamadas Atendidas"}, "mensal")} == {"2026-05": 500, "2026-06": 572}
    assert not any("uls" in l.dimensoes for l in t.linhas)


def test_sns_conjunto_diario_por_regiao():
    registos = [
        {"periodo": "2026-12-10", "ars": "Portugal Continental", "indicador": "Tempo médio de espera", "valor": 70.4, "unidade": "minuto"},
        {"periodo": "2026-12-11", "ars": "Portugal Continental", "indicador": "Tempo médio de espera", "valor": 65.2, "unidade": "minuto"},
        {"periodo": "2026-12-11", "ars": "ARS Norte", "indicador": "Tempo médio de espera", "valor": 58.0, "unidade": "minuto"},
        {"periodo": "2026-12-11", "ars": "Portugal Continental", "indicador": "Número estimado de episódios de urgência", "valor": 18000.0, "unidade": "episódio"},
        {"periodo": "2026-12-12", "ars": "ARS Algarve", "indicador": "Tempo médio de espera", "valor": None, "unidade": "minuto"},
    ]
    pedidos = []

    def tratar(req):
        pedidos.append(req)
        return httpx.Response(200, json=registos)

    parametros = {"conjuntos": [{"id": "monitorizacao-sazonal-csh", "diario": True, "campo": "valor", "chave": "indicador"}]}
    t = sns.obter(_cliente(tratar), parametros, _ctx())
    # Sem "select": os nomes da data e da região reconhecem-se pelos valores.
    assert "select" not in pedidos[0].url.params
    seletor = {"regiao": "Portugal Continental", "indicador": "Tempo médio de espera"}
    assert {o.periodo: o.valor for o in selecionar(t, seletor, "diaria")} == {"2026-12-10": 70.4, "2026-12-11": 65.2}
    assert [o.valor for o in selecionar(t, {**seletor, "regiao": "ARS Norte"}, "diaria")] == [58.0]
    # Nada é somado nem estimado: os valores em falta ficam de fora.
    assert not any(l.dimensoes["regiao"] == "ARS Algarve" for l in t.linhas)


def test_sns_conjunto_diario_sem_regiao():
    registos = [{"periodo": "2026-12-11", "zona": "Norte", "indicador": "x", "valor": 1.0}]
    with pytest.raises(RespostaInesperada, match="região"):
        sns.obter(_cliente(lambda r: httpx.Response(200, json=registos)), {"conjuntos": [{"id": "monitorizacao-sazonal-csh", "diario": True}]}, _ctx())


def test_sns_nome_curto_das_unidades():
    assert sns.nome_unidade("Unidade Local de Saúde do Alto Minho, EPE", {}) == "Alto Minho"
    assert sns.nome_unidade("Unidade Local de Saúde Castelo Branco, EPE", {}) == "Castelo Branco"
    assert sns.nome_unidade("Área dos CSP da ULS Viseu Dão-Lafões", {}) == "Viseu Dão-Lafões"
    assert sns.nome_unidade("CSP da ULS Santa Maria", {}) == "Santa Maria"


def test_sns_recusa_conjunto_mal_definido():
    with pytest.raises(PedidoInvalido):
        sns.obter(_cliente(lambda r: pytest.fail("sem pedido")), {"conjuntos": [{"id": "x/../y", "campo": "a", "unidade": "uls"}]}, _ctx())


# --- séries publicadas de N em N anos ---------------------------------------------------

def test_intervalo_de_quatro_anos():
    from datetime import date as _d
    from pipeline import agenda
    from pipeline.modelos import Definicao, Observacao
    from pipeline.validacao import validar
    base = {
        "id": "pt.teste.ses", "nome": "Teste", "tema": "emprego-e-rendimentos", "unidade": "euros por hora",
        "tipo_valor": "nivel", "frequencia": "anual", "polaridade": "mais_melhor", "atraso_tipico_dias": 700,
        "fonte": {"adaptador": "eurostat", "entidade": "Eurostat", "citacao": "x", "parametros": {"dataset": "earn_ses_pub2s"},
                  "seletor": {"geo": "PT"}, "url_publica": "https://ec.europa.eu"},
    }
    d4 = Definicao.model_validate({**base, "intervalo": 4})
    d1 = Definicao.model_validate(base)
    # O próximo valor depois de 2022 é o de 2026, não o de 2023.
    assert agenda.proxima_publicacao(d4, "2022") == _d(2026, 12, 31).fromordinal(_d(2026, 12, 31).toordinal() + 700)
    assert agenda.proxima_publicacao(d1, "2022") == _d(2023, 12, 31).fromordinal(_d(2023, 12, 31).toordinal() + 700)
    antigas = [Observacao(periodo=p, valor=v) for p, v in [("2014", 5.0), ("2018", 5.5)]]
    novas = antigas + [Observacao(periodo="2022", valor=6.4)]
    assert validar(d4, novas, antigas).aceite
    assert not validar(d1, novas, antigas).aceite  # numa série anual, 2019-2021 seriam lacunas
