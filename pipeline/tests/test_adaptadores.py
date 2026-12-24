"""Testes dos adaptadores com respostas de EXEMPLO.

As respostas do INE são excertos reais, recolhidos na Fase 0 (out. 2026).
As das outras fontes foram construídas a partir da documentação, com valores
fictícios; à medida que cada fonte for confirmada, passam a excertos reais.
"""

import json
from datetime import datetime, timezone

import httpx
import pytest

from pipeline.adapters import Contexto, RespostaInesperada, Tabela, Linha, para_numero, periodos_estimados, selecionar
from pipeline.adapters import bce, bpstat, eurostat, ine, jsonstat, manual
from pipeline.rede import Cliente, FonteIndisponivel, PedidoInvalido

# --- amostras -------------------------------------------------------------

JSONSTAT_EUROSTAT = {
    "version": "2.0",
    "class": "dataset",
    "updated": "2026-09-17T11:00:00+0200",
    "id": ["freq", "unit", "coicop", "geo", "time"],
    "size": [1, 1, 1, 2, 3],
    "dimension": {
        "freq": {"category": {"index": {"M": 0}}},
        "unit": {"category": {"index": {"RCH_A": 0}}},
        "coicop": {"category": {"index": {"CP00": 0}}},
        "geo": {"category": {"index": {"ES": 0, "PT": 1}}},
        "time": {"category": {"index": {"2026-06": 0, "2026-07": 1, "2026-08": 2}}},
    },
    # ES: 1.1, 1.2, 1.3 | PT: 2.1, (vazio), 2.3
    "value": {"0": 1.1, "1": 1.2, "2": 1.3, "3": 2.1, "5": 2.3},
    "status": {"5": "p"},
}

# Excerto REAL do INE (indicador 0014648, IPC, variação homóloga), recolhido a
# 6 out. 2026 com Dim1=S3A202607,S3A202608&Dim2=PT&Dim3=T. Só se encurtou o nome.
INE_DADOS_REAL = [
    {
        "IndicadorCod": "0014648",
        "IndicadorDsg": "Índice de preços no consumidor (Taxa de variação homóloga - Base 2025 - %) ...",
        "MetaInfUrl": "https://www.ine.pt/bddXplorer/htdocs/minfo.jsp?var_cd=0014648&lingua=PT",
        "DataExtracao": "2026-10-06T21:30:55.367+01:00",
        "DataUltimoAtualizacao": "2026-09-10",
        "UltimoPref": "Agosto de 2026",
        "Dados": {
            "Julho de 2026": [
                {"geocod": "PT", "geodsg": "Portugal", "dim_3": "T", "dim_3_t": "Total", "ind_string": "3,04", "valor": "3.04"}
            ],
            "Agosto de 2026": [
                {"geocod": "PT", "geodsg": "Portugal", "dim_3": "T", "dim_3_t": "Total", "ind_string": "3,30", "valor": "3.3"}
            ],
        },
        "Sucesso": {"Verdadeiro": [{"Msg": "OK"}]},
    }
]

# Resposta REAL do INE a um código inexistente (HTTP 200, erro no corpo).
INE_ERRO_REAL = [
    {
        "Sucesso": {
            "Falso": [
                {
                    "IndicadorCod": "0008351",
                    "Lingua": "PT",
                    "DataExtracao": "2026-10-06T21:29:23.984+01:00",
                    "Msg": "(PT) O código do indicador não existe. / (EN) The indicator code does not exist.",
                    "Cod": "1",
                }
            ]
        }
    }
]

# Avaria passageira do INE (out. 2026): HTTP 200 com o erro "jdbc/conexaoBDDDS" no corpo.
# A mensagem é a que o INE devolveu; o resto segue a estrutura de INE_ERRO_REAL.
INE_AVARIA = [{"Sucesso": {"Falso": [{"IndicadorCod": "0001293", "Lingua": "PT", "Msg": "jdbc/conexaoBDDDS", "Cod": "1"}]}}]

_MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho",
          "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]


def _codigos_mensais(ano: int, mes: int, n: int) -> list[str]:
    codigos = []
    for _ in range(n):
        codigos.append(f"S3A{ano}{mes:02d}")
        ano, mes = (ano + 1, 1) if mes == 12 else (ano, mes + 1)
    return codigos


def _rotulo(codigo: str) -> str:
    return f"{_MESES[int(codigo[7:9]) - 1]} de {codigo[3:7]}"


def _ine_meta(codigos: list[str], atualizado: str = "2026-09-10") -> list[dict]:
    """Metadados com a estrutura REAL de pindicaMeta.jsp (dimensões do IPC)."""
    categorias = {
        f"Dim_Num1_{c}": [{"dim_num": "1", "cat_id": c, "categ_cod": c, "categ_dsg": _rotulo(c),
                           "categ_ord": f"{c[3:]}01", "categ_nivel": "1"}]
        for c in reversed(codigos)  # a ordem cronológica vem de categ_ord, não da posição
    }
    categorias["Dim_Num2_PT"] = [{"dim_num": "2", "cat_id": "PT", "categ_cod": "PT", "categ_dsg": "Portugal",
                                  "categ_ord": "1", "categ_nivel": "1"}]
    categorias["Dim_Num3_T"] = [{"dim_num": "3", "cat_id": "T", "categ_cod": "T", "categ_dsg": "Total",
                                 "categ_ord": "1", "categ_nivel": "1"}]
    return [{
        "IndicadorCod": "0014648",
        "Periodic": "Mensal",
        "DataUltimaAtualizacao": atualizado,
        "Dimensoes": {
            "Descricao_Dim": [
                {"dim_num": "1", "abrv": "Período de referência dos dados (Mês)", "versao": "XXXXX"},
                {"dim_num": "2", "abrv": "Localização geográfica", "versao": "03250"},
                {"dim_num": "3", "abrv": "Agregados especiais", "versao": "05733"},
            ],
            "Categoria_Dim": [categorias],
        },
        "Sucesso": {"Verdadeiro": [{"Msg": "OK"}]},
    }]


def _ine_fonte(meta: list[dict], dados=None, pedidos: list | None = None):
    """Simula o INE: metadados num endereço, dados no outro.

    Sem `dados`, responde com um valor por período pedido em Dim1.
    """
    def tratar(req):
        if pedidos is not None:
            pedidos.append(req)
        if req.url.path.endswith("pindicaMeta.jsp"):
            return httpx.Response(200, json=meta)
        if dados is not None:
            return httpx.Response(200, json=dados)
        codigos = req.url.params["Dim1"].split(",")
        corpo = [{
            "IndicadorCod": "0014648",
            "DataUltimoAtualizacao": meta[0].get("DataUltimaAtualizacao"),
            "Dados": {_rotulo(c): [{"geocod": "PT", "geodsg": "Portugal", "dim_3": "T", "dim_3_t": "Total",
                                    "ind_string": "1,00", "valor": "1.0"}] for c in codigos},
            "Sucesso": {"Verdadeiro": [{"Msg": "OK"}]},
        }]
        return httpx.Response(200, json=corpo)
    return tratar

BCE_CSV = (
    "KEY,FREQ,REF_AREA,CURRENCY,PROVIDER_FM,INSTRUMENT_FM,PROVIDER_FM_ID,DATA_TYPE_FM,TIME_PERIOD,OBS_VALUE,OBS_STATUS\n"
    "FM.M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA,M,U2,EUR,RT,MM,EURIBOR3MD_,HSTA,2026-07,1.5,A\n"
    "FM.M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA,M,U2,EUR,RT,MM,EURIBOR3MD_,HSTA,2026-08,1.6,A\n"
)


def _cliente(tratar):
    return Cliente(transporte=httpx.MockTransport(tratar), dormir=lambda s: None)


def _ctx(tmp_path, desde=None):
    return Contexto(pasta_catalogo=tmp_path, desde=desde)


# --- utilitários ------------------------------------------------------------------

@pytest.mark.parametrize(
    "texto,esperado",
    [("2.4", 2.4), ("2,4", 2.4), ("1.234,5", 1234.5), ("1,234.5", 1234.5), ("..", None), ("x", None), ("", None), (None, None), (3, 3.0)],
)
def test_para_numero(texto, esperado):
    assert para_numero(texto) == esperado


def test_selecionar_exige_seletor_suficiente():
    t = Tabela(linhas=[Linha({"geo": "PT"}, "2026-01", 1.0), Linha({"geo": "ES"}, "2026-01", 2.0)])
    with pytest.raises(RespostaInesperada, match="não chega"):
        selecionar(t, {}, "mensal")
    assert selecionar(t, {"geo": "ES"}, "mensal")[0].valor == 2.0


def test_periodos_estimados_da_serie_pedida():
    t = Tabela(linhas=[
        Linha({"geo": "FR"}, "2015", 516.0),
        Linha({"geo": "FR"}, "2016", 553.0, estimativa=True),
        Linha({"geo": "FR"}, "2017", 558.0, estimativa=True),
        Linha({"geo": "FR"}, "2024", 501.0, quebra=True),
        Linha({"geo": "PT"}, "2016", 500.0, estimativa=True),
    ])
    assert periodos_estimados(t, {"geo": "FR"}, "anual") == {"2016", "2017"}
    assert [o.periodo for o in selecionar(t, {"geo": "FR"}, "anual")] == ["2015", "2024"]


def test_selecionar_periodo_repetido_pela_fonte():
    # Caso real: INE 0009797 devolve dois valores (-5,6 e -3,2) para 2000-Q1,
    # com as mesmas dimensões. Não escolhemos: o período fica de fora.
    t = Tabela(linhas=[
        Linha({"geocod": "PT"}, "4.º Trimestre de 1999", -3.0),
        Linha({"geocod": "PT"}, "1.º Trimestre de 2000", -5.6),
        Linha({"geocod": "PT"}, "1.º Trimestre de 2000", -3.2),
        Linha({"geocod": "PT"}, "2.º Trimestre de 2000", -3.4),
        Linha({"geocod": "PT"}, "2.º Trimestre de 2000", -3.4),  # repetição exata: aceita-se uma vez
    ])
    obs = selecionar(t, {"geocod": "PT"}, "trimestral")
    assert [(o.periodo, o.valor) for o in obs] == [("1999-Q4", -3.0), ("2000-Q2", -3.4)]


def test_selecionar_aplica_escala():
    t = Tabela(linhas=[Linha({}, "2026", 1500.0)])
    assert selecionar(t, {}, "anual", escala=0.001)[0].valor == pytest.approx(1.5)


# --- JSON-stat / Eurostat -------------------------------------------------------------

def test_jsonstat_desdobra_o_cubo_e_ignora_celulas_vazias():
    linhas = jsonstat.linhas(JSONSTAT_EUROSTAT)
    pt = [l for l in linhas if l.dimensoes["geo"] == "PT"]
    assert [(l.periodo_bruto, l.valor) for l in pt] == [("2026-06", 2.1), ("2026-08", 2.3)]
    assert pt[-1].provisorio is True
    assert "time" not in pt[0].dimensoes


def test_jsonstat_estimativa_rapida_nao_entra():
    # Estrutura REAL do prc_hicp_minr (out. 2026): setembro de PT vem com status "e".
    doc = {
        "id": ["freq", "unit", "coicop18", "geo", "time"],
        "size": [1, 1, 1, 1, 2],
        "dimension": {
            "freq": {"category": {"index": {"M": 0}}},
            "unit": {"category": {"index": {"RCH_A": 0}}},
            "coicop18": {"category": {"index": {"TOTAL": 0}}},
            "geo": {"category": {"index": {"PT": 0}}},
            "time": {"category": {"index": {"2026-08": 0, "2026-09": 1}}},
        },
        "value": {"0": 3.6, "1": 3.6},
        "status": {"1": "e"},
        "extension": {"status": {"label": {"e": "estimated"}}},
    }
    linhas = jsonstat.linhas(doc)
    assert [(l.periodo_bruto, l.estimativa) for l in linhas] == [("2026-08", False), ("2026-09", True)]
    obs = selecionar(Tabela(linhas=linhas), {"geo": "PT"}, "mensal")
    assert [o.periodo for o in obs] == ["2026-08"]  # só valores oficiais


@pytest.mark.parametrize(
    "estado,esperado",
    [(None, (False, False)), ("p", (True, False)), ("e", (False, True)), ("f", (False, True)),
     ("bp", (True, False)), ("ep", (True, True)), ("b", (False, False)), ("provisional", (True, False)),
     ("i", (False, True)), ("bi", (False, True)), ("u", (False, False)), ("|N", (False, True)), ("|C", (False, True))],
)
def test_jsonstat_classifica_estados(estado, esperado):
    assert jsonstat.classificar_estado(estado) == esperado


def test_selecionar_so_estimativas_e_erro_claro():
    t = Tabela(linhas=[Linha({"geo": "PT"}, "2026-09", 3.6, estimativa=True)])
    with pytest.raises(RespostaInesperada, match="só tem estimativas"):
        selecionar(t, {"geo": "PT"}, "mensal")


def test_eurostat_pedido_e_resposta():
    pedidos = []

    def tratar(req):
        pedidos.append(req)
        return httpx.Response(200, json=JSONSTAT_EUROSTAT)

    params = {"dataset": "prc_hicp_manr", "filtros": {"geo": ["PT", "ES"], "coicop": "CP00"}}
    t = eurostat.obter(_cliente(tratar), params, _ctx(None))
    url = str(pedidos[0].url)
    assert "/data/prc_hicp_manr" in url and "geo=PT" in url and "geo=ES" in url
    assert t.atualizado_em.startswith("2026-09-17")
    obs = selecionar(t, {"geo": "ES"}, "mensal")
    assert [o.valor for o in obs] == [1.1, 1.2, 1.3]


def test_eurostat_resposta_assincrona_e_indisponibilidade_temporaria():
    aviso = {"warning": {"status": 413, "label": "ASYNCHRONOUS_RESPONSE"}}
    with pytest.raises(FonteIndisponivel):
        eurostat.obter(_cliente(lambda r: httpx.Response(200, json=aviso)), {"dataset": "x"}, _ctx(None))


# --- INE --------------------------------------------------------------------------

def test_ine_le_a_resposta_real():
    pedidos = []
    tratar = _ine_fonte(_ine_meta(["S3A202607", "S3A202608"]), INE_DADOS_REAL, pedidos)
    t = ine.obter(_cliente(tratar), {"varcd": "0014648", "dimensoes": {"Dim2": "PT", "Dim3": "T"}}, _ctx(None))

    meta, dados = pedidos
    assert meta.url.path.endswith("pindicaMeta.jsp") and meta.url.params["varcd"] == "0014648"
    assert dados.url.params["op"] == "2"
    assert dados.url.params["Dim1"] == "S3A202607,S3A202608"
    assert dados.url.params["Dim2"] == "PT" and dados.url.params["Dim3"] == "T"
    assert t.atualizado_em == "2026-09-10"
    assert "Dim1" not in t.url and "Dim2=PT" in t.url
    # ind_string, geodsg e dim_3_t são rótulos, não dimensões
    assert t.linhas[0].dimensoes == {"geocod": "PT", "dim_3": "T"}
    obs = selecionar(t, {"geocod": "PT", "dim_3": "T"}, "mensal")
    assert [(o.periodo, o.valor, o.provisorio) for o in obs] == [("2026-07", 3.04, False), ("2026-08", 3.3, False)]


def test_ine_pede_o_historico_em_lotes():
    codigos = _codigos_mensais(1989, 1, 450)
    pedidos = []
    t = ine.obter(_cliente(_ine_fonte(_ine_meta(codigos), pedidos=pedidos)),
                  {"varcd": "0014648", "dimensoes": {"Dim2": "PT", "Dim3": "T"}}, _ctx(None))

    lotes = [p.url.params["Dim1"].split(",") for p in pedidos[1:]]
    assert [len(l) for l in lotes] == [200, 200, 50]
    assert sum(lotes, []) == codigos  # todos, por ordem cronológica, sem repetições
    assert all(p.url.params["Dim2"] == "PT" for p in pedidos[1:])
    obs = selecionar(t, {"geocod": "PT", "dim_3": "T"}, "mensal")
    assert len(obs) == 450 and obs[0].periodo == "1989-01" and obs[-1].periodo == "2026-06"


def test_ine_nao_pede_dados_se_nada_mudou_desde_a_ultima_verificacao():
    pedidos = []
    desde = datetime(2026, 10, 1, 9, 0, tzinfo=timezone.utc)
    t = ine.obter(_cliente(_ine_fonte(_ine_meta(["S3A202608"], "2026-09-10"), pedidos=pedidos)),
                  {"varcd": "0014648"}, _ctx(None, desde))
    assert t.nao_modificado is True and t.atualizado_em == "2026-09-10"
    assert len(pedidos) == 1  # só os metadados


def test_ine_pede_dados_se_atualizado_no_dia_da_ultima_verificacao():
    # Verificámos às 9h; o INE pode ter publicado às 11h do mesmo dia.
    pedidos = []
    desde = datetime(2026, 9, 10, 8, 0, tzinfo=timezone.utc)
    t = ine.obter(_cliente(_ine_fonte(_ine_meta(["S3A202608"], "2026-09-10"), pedidos=pedidos)),
                  {"varcd": "0014648"}, _ctx(None, desde))
    assert t.nao_modificado is False and len(pedidos) == 2


def test_ine_dim1_explicito_substitui_a_lista_dos_metadados():
    pedidos = []
    ine.obter(_cliente(_ine_fonte(_ine_meta(_codigos_mensais(2020, 1, 80)), pedidos=pedidos)),
              {"varcd": "0014648", "dimensoes": {"Dim1": "S3A202608", "Dim2": "PT"}}, _ctx(None))
    assert len(pedidos) == 2 and pedidos[1].url.params["Dim1"] == "S3A202608"


def test_ine_sinais_convencionais_e_valores_em_falta():
    # Amostra SINTÉTICA: o IPC não traz sinais convencionais nem valores em falta.
    dados = [{
        "DataUltimoAtualizacao": "2026-09-30",
        "Dados": {
            "Setembro de 2026": [
                {"geocod": "PT", "dim_3": "T", "valor": "2.0", "sinal_conv": "Po"},
                {"geocod": "PT", "dim_3": "01", "valor": "x"},
            ],
        },
    }]
    t = ine.obter(_cliente(_ine_fonte(_ine_meta(["S3A202609"]), dados)), {"varcd": "0000000"}, _ctx(None))
    assert selecionar(t, {"geocod": "PT", "dim_3": "T"}, "mensal")[0].provisorio is True
    assert selecionar(t, {"geocod": "PT", "dim_3": "01"}, "mensal")[0].valor is None  # "x" nunca vira zero


def test_ine_valor_estimado_nao_entra():
    # Amostra SINTÉTICA no formato real; a descrição do sinal desempata o código.
    dados = [{
        "Dados": {
            "Julho de 2026": [{"geocod": "PT", "valor": "1.0", "sinal_conv": "Po", "sinal_conv_desc": "Valor provisório"}],
            "Agosto de 2026": [{"geocod": "PT", "valor": "2.0", "sinal_conv": "e", "sinal_conv_desc": "Valor estimado"}],
        },
    }]
    t = ine.obter(_cliente(_ine_fonte(_ine_meta(["S3A202607", "S3A202608"]), dados)), {"varcd": "0000000"}, _ctx(None))
    obs = selecionar(t, {"geocod": "PT"}, "mensal")
    assert [(o.periodo, o.provisorio) for o in obs] == [("2026-07", True)]


def test_ine_trimestres_terminados_em_cada_mes():
    # Remunerações (0011131): períodos mensais = trimestre terminado nesse mês.
    pedidos = []
    t = ine.obter(_cliente(_ine_fonte(_ine_meta(_codigos_mensais(2025, 11, 8)), pedidos=pedidos)),
                  {"varcd": "0011131", "mes_para_trimestre": True}, _ctx(None))
    assert pedidos[1].url.params["Dim1"] == "S3A202512,S3A202603,S3A202606"
    obs = selecionar(t, {"geocod": "PT"}, "trimestral")
    assert [o.periodo for o in obs] == ["2025-Q4", "2026-Q1", "2026-Q2"]


def test_ine_mes_numa_dimensao_passa_a_mensal():
    # Óbitos por mês (0012539): o período é o ano e o mês vem numa dimensão; o total "T" não entra.
    dados = [{
        "Dados": {
            "2025": [
                {"geocod": "PT", "dim_3": "T", "dim_5": "01", "valor": "12000"},
                {"geocod": "PT", "dim_3": "T", "dim_5": "02", "valor": "10500", "sinal_conv": "Po"},
                {"geocod": "PT", "dim_3": "T", "dim_5": "T", "valor": "22500"},
            ],
        },
    }]
    t = ine.obter(_cliente(_ine_fonte(_ine_meta(["S3A202501"]), dados)),
                  {"varcd": "0000000", "mes_na_dimensao": "dim_5"}, _ctx(None))
    obs = selecionar(t, {"geocod": "PT", "dim_3": "T"}, "mensal")
    assert [(o.periodo, o.valor, o.provisorio) for o in obs] == [("2025-01", 12000.0, False), ("2025-02", 10500.0, True)]


def test_ine_recusa_codigo_invalido_sem_pedir():
    with pytest.raises(PedidoInvalido):
        ine.obter(_cliente(lambda r: pytest.fail("não devia pedir")), {"varcd": "POR_CONFIRMAR"}, _ctx(None))


def test_ine_erro_da_fonte():
    with pytest.raises(PedidoInvalido, match="não existe"):
        ine.obter(_cliente(lambda r: httpx.Response(200, json=INE_ERRO_REAL)), {"varcd": "0008351"}, _ctx(None))


def test_ine_avaria_passageira_tenta_de_novo():
    pedidos: list = []
    normal = _ine_fonte(_ine_meta(["S3A202607", "S3A202608"]), INE_DADOS_REAL)
    respostas = iter([httpx.Response(200, json=INE_AVARIA), httpx.Response(200, text="")])

    def tratar(req):
        pedidos.append(req)
        if req.url.path.endswith("pindicaMeta.jsp"):
            return next(respostas, None) or normal(req)
        return normal(req)

    t = ine.obter(_cliente(tratar), {"varcd": "0014648", "dimensoes": {"Dim2": "PT", "Dim3": "T"}}, _ctx(None))
    assert len(t.linhas) == 2
    assert len(pedidos) == 4  # metadados 3 vezes (avaria, vazia, certa) + dados


def test_ine_avaria_persistente_conta_como_fonte_indisponivel():
    pedidos: list = []

    def tratar(req):
        pedidos.append(req)
        return httpx.Response(200, json=INE_AVARIA)

    with pytest.raises(FonteIndisponivel, match="conexaoBDDDS"):
        ine.obter(_cliente(tratar), {"varcd": "0001293"}, _ctx(None))
    assert len(pedidos) == 3


# --- BPstat -----------------------------------------------------------------------

# Estrutura REAL (série 12561507, dívida pública em % do PIB, out. 2026), encurtada:
# o dataset tem 12 dimensões de tamanho 1; ficam duas.
BPSTAT_META = [{
    "id": 12561507, "label": "Dívida das administrações públicas em % do PIB - trimestral",
    "obs_updated_at": "2026-09-23T09:30:00Z", "dataset_id": "e2bc3b33d169f2d0885cffb9183fb48e", "domain_ids": [28],
}]
BPSTAT_DADOS = {
    "version": "2.0", "class": "dataset", "label": "…",
    "id": ["63", "reference_date"], "size": [1, 3],
    "dimension": {
        "63": {"label": "Unidade de medida", "category": {"index": ["5699"], "label": {"5699": "Percentagem do PIB"}}},
        "reference_date": {"label": "Data", "category": {"index": ["1999-12-31", "2026-03-31", "2026-06-30"]}},
    },
    "value": [49.6, 90.4, 92.6],
    "status": ["F", "F", "F"],
    "extension": {"num_series": 1, "obs_updated_at": "2026-10-01T09:30:00Z", "series": [{"id": 12561507}]},
}


def test_bpstat_le_a_resposta_real_e_o_estado_f_e_normal():
    pedidos = []

    def tratar(req):
        pedidos.append(req)
        if req.url.path.endswith("/series/"):
            return httpx.Response(200, json=BPSTAT_META)
        return httpx.Response(200, json=BPSTAT_DADOS)

    t = bpstat.obter(_cliente(tratar), {"serie": "12561507"}, _ctx(None))
    assert pedidos[1].url.path.endswith("/domains/28/datasets/e2bc3b33d169f2d0885cffb9183fb48e/")
    assert pedidos[1].url.params["series_ids"] == "12561507"
    assert t.atualizado_em == "2026-09-23T09:30:00Z"  # data da série, não do dataset
    obs = selecionar(t, {}, "trimestral")
    assert [(o.periodo, o.valor, o.provisorio) for o in obs] == [
        ("1999-Q4", 49.6, False), ("2026-Q1", 90.4, False), ("2026-Q2", 92.6, False),
    ]


def test_bpstat_estados():
    assert bpstat.classificar_estado("F") == (False, False)
    assert bpstat.classificar_estado("P") == (True, False)
    assert bpstat.classificar_estado("E") == (False, True)


# --- BCE --------------------------------------------------------------------------

def test_bce_csv():
    t = bce.obter(
        _cliente(lambda r: httpx.Response(200, text=BCE_CSV, headers={"Last-Modified": "Wed, 02 Sep 2026 10:00:00 GMT"})),
        {"fluxo": "FM", "chave": "M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA"},
        _ctx(None),
    )
    assert [o.valor for o in selecionar(t, {}, "mensal")] == [1.5, 1.6]
    assert t.atualizado_em == "2026-09-02"


def test_bce_estimativas_nao_entram_e_provisorios_ficam_assinalados():
    csv_ = BCE_CSV + "FM.M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA,M,U2,EUR,RT,MM,EURIBOR3MD_,HSTA,2026-09,1.7,P\n" \
                     "FM.M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA,M,U2,EUR,RT,MM,EURIBOR3MD_,HSTA,2026-10,1.8,E\n"
    t = bce.obter(_cliente(lambda r: httpx.Response(200, text=csv_)), {"fluxo": "FM", "chave": "X"}, _ctx(None))
    obs = selecionar(t, {}, "mensal")
    assert [(o.periodo, o.provisorio) for o in obs][-2:] == [("2026-08", False), ("2026-09", True)]


def test_bce_fins_de_semana_sem_valor_ficam_de_fora():
    csv_ = "KEY,FREQ,CURRENCY,TIME_PERIOD,OBS_VALUE,OBS_STATUS\n" \
           "EXR.D.E03,D,E03,2026-12-11,125.0791,A\nEXR.D.E03,D,E03,2026-12-12,,M\nEXR.D.E03,D,E03,2026-12-14,124.7025,A\n"
    t = bce.obter(_cliente(lambda r: httpx.Response(200, text=csv_)), {"fluxo": "EXR", "chave": "D.E03.EUR.EN00.A"}, _ctx(None))
    assert [o.periodo for o in selecionar(t, {}, "diaria")] == ["2026-12-11", "2026-12-14"]


def test_bce_pedido_condicional_304():
    desde = datetime(2026, 10, 1, 7, tzinfo=timezone.utc)

    def tratar(req):
        assert req.headers["If-Modified-Since"] == "Thu, 01 Oct 2026 07:00:00 GMT"
        return httpx.Response(304)

    t = bce.obter(_cliente(tratar), {"fluxo": "FM", "chave": "X"}, _ctx(None, desde))
    assert t.nao_modificado


# --- Manual -------------------------------------------------------------------------

def test_manual_exige_link_para_a_fonte(tmp_path):
    (tmp_path / "manual").mkdir()
    (tmp_path / "manual" / "s.csv").write_text("periodo,valor,fonte_url,nota\n2026,100,,\n", encoding="utf-8")
    with pytest.raises(RespostaInesperada, match="link"):
        manual.obter(None, {"ficheiro": "s.csv"}, _ctx(tmp_path))


def test_manual_le_csv_e_ignora_comentarios(tmp_path):
    (tmp_path / "manual").mkdir()
    (tmp_path / "manual" / "s.csv").write_text(
        "# comentário\nperiodo,valor,fonte_url,nota\n2026,100,https://exemplo.test/diploma,\n", encoding="utf-8"
    )
    t = manual.obter(None, {"ficheiro": "s.csv"}, _ctx(tmp_path))
    assert selecionar(t, {}, "anual")[0].valor == 100.0


def test_manual_nao_sai_da_pasta(tmp_path):
    with pytest.raises(PedidoInvalido):
        manual.obter(None, {"ficheiro": "../../segredo.csv"}, _ctx(tmp_path))


@pytest.mark.parametrize("estado,esperado", [("b", True), ("bp", True), ("p", False), (None, False), ("", False), ("B", False)])
def test_jsonstat_quebra_de_serie(estado, esperado):
    assert jsonstat.tem_quebra(estado) is esperado




def test_ine_divide_listas_longas_de_paises_em_lotes():
    pedidos = []
    paises = [f"P{i:02d}" for i in range(7)]
    ine.obter(_cliente(_ine_fonte(_ine_meta(_codigos_mensais(2026, 1, 3)), pedidos=pedidos)),
              {"varcd": "0001400", "dimensoes": {"Dim2": ",".join(paises), "Dim3": "T"}, "lote_dim2": 3, "periodos_por_pedido": 2},
              _ctx(None))
    pedidos_dados = [(p.url.params["Dim2"], p.url.params["Dim1"]) for p in pedidos[1:]]
    # 3 lotes de países (3 + 3 + 1) x 2 lotes de meses (2 + 1)
    assert [d for d, _ in pedidos_dados] == ["P00,P01,P02"] * 2 + ["P03,P04,P05"] * 2 + ["P06"] * 2
    assert sum((m.split(",") for d, m in pedidos_dados if d == "P06"), []) == _codigos_mensais(2026, 1, 3)


def test_ine_zero_de_codigo_fora_da_validade_nao_e_valor():
    # Amostra SINTÉTICA: desde 2021 o INE devolve 0 para GB, que deixou de existir.
    dados = [{
        "Dados": {
            "Janeiro de 2021": [{"geocod": "GB", "valor": "0"}, {"geocod": "XU", "valor": "300"}, {"geocod": "MT", "valor": "0"}],
        },
    }]
    t = ine.obter(_cliente(_ine_fonte(_ine_meta(["S3A202101"]), dados)),
                  {"varcd": "0001400", "zeros_sem_valor": ["GB", "XU"]}, _ctx(None))
    assert selecionar(t, {"geocod": "GB"}, "mensal")[0].valor is None
    assert selecionar(t, {"geocod": "XU"}, "mensal")[0].valor == 300
    assert selecionar(t, {"geocod": "MT"}, "mensal")[0].valor == 0  # um zero publicado mantém-se


# --- Banco Mundial ----------------------------------------------------------------------

BM_JSON = json.dumps([
    {"page": 1, "pages": 1, "per_page": 1000, "total": 4, "lastupdated": "2026-11-11"},
    [
        {"country": {"id": "PT", "value": "Portugal"}, "date": "2025", "value": 63.6249117},
        {"country": {"id": "PT", "value": "Portugal"}, "date": "2024", "value": 64.5248481},
        {"country": {"id": "PT", "value": "Portugal"}, "date": "1997", "value": None},
        {"country": {"id": "GR", "value": "Greece"}, "date": "2025", "value": 55.1},
    ],
])


def test_banco_mundial_ignora_anos_sem_valor_e_separa_paises():
    from pipeline.adapters import bancomundial

    def tratar(req):
        assert req.url.path == "/v2/country/PT;GR/indicator/GOV_WGI_CC_SC"
        assert req.url.params["format"] == "json"
        return httpx.Response(200, text=BM_JSON)

    t = bancomundial.obter(_cliente(tratar), {"indicador": "GOV_WGI_CC_SC", "paises": ["PT", "GR"]}, _ctx(None))
    assert t.atualizado_em == "2026-11-11"
    assert sorted((o.periodo, o.valor) for o in selecionar(t, {"pais": "PT"}, "anual")) == [("2024", 64.5248481), ("2025", 63.6249117)]
    assert [o.valor for o in selecionar(t, {"pais": "GR"}, "anual")] == [55.1]


def test_banco_mundial_mensagem_de_erro_da_api():
    from pipeline.adapters import bancomundial

    erro = json.dumps([{"message": [{"id": "120", "key": "Invalid value", "value": "The provided parameter value is not valid"}]}])
    with pytest.raises(RespostaInesperada):
        bancomundial.obter(_cliente(lambda r: httpx.Response(200, text=erro)), {"indicador": "X_Y", "paises": ["PT"]}, _ctx(None))


def test_banco_mundial_recusa_parametros_invalidos():
    from pipeline.adapters import bancomundial

    with pytest.raises(PedidoInvalido):
        bancomundial.obter(_cliente(lambda r: httpx.Response(200)), {"indicador": "../x", "paises": ["PT"]}, _ctx(None))


def test_selecionar_aceita_estimativas_so_quando_pedido():
    from pipeline.adapters import Linha, Tabela, selecionar

    t = Tabela(linhas=[
        Linha(dimensoes={"geo": "EU27_2020"}, periodo_bruto="2013", valor=24.0),
        Linha(dimensoes={"geo": "EU27_2020"}, periodo_bruto="2014", valor=23.9, estimativa=True),
    ])
    assert [o.periodo for o in selecionar(t, {"geo": "EU27_2020"}, "anual")] == ["2013"]
    obs = selecionar(t, {"geo": "EU27_2020"}, "anual", aceitar_estimativas=True)
    assert [(o.periodo, o.estimativa) for o in obs] == [("2013", False), ("2014", True)]
    assert "estimativa" not in obs[0].model_dump() and obs[1].model_dump()["estimativa"] is True
