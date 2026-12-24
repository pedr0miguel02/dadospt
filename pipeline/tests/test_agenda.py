from datetime import datetime, timezone

from pipeline import agenda
from pipeline.modelos import FicheiroSerie

from .conftest import definicao


def _ficheiro(d, ultimo_periodo, ultima_verificacao, estado="ok"):
    f = FicheiroSerie.novo(d)
    f.datas.ultimo_periodo = ultimo_periodo
    f.datas.ultima_verificacao = ultima_verificacao
    f.estado = estado
    return f


def _utc(*a):
    return datetime(*a, tzinfo=timezone.utc)


def test_primeira_recolha():
    assert agenda.deve_verificar(definicao(), None, _utc(2026, 10, 6, 8))[0]


def test_fora_da_janela_nao_pergunta():
    d = definicao(atraso_tipico_dias=30)  # setembro esperado a partir de 30 out.
    f = _ficheiro(d, "2026-08", "2026-10-05T07:00:00Z")
    sim, motivo = agenda.deve_verificar(d, f, _utc(2026, 10, 6, 8))
    assert not sim
    assert "2026-10-30" in motivo


def _fonte(adaptador):
    return {"adaptador": adaptador, "entidade": "Teste", "parametros": {"dataset": "x"}, "citacao": "Fonte de teste"}


def test_dentro_da_janela_sem_hora_conhecida_pergunta_em_cada_execucao():
    d = definicao(atraso_tipico_dias=30, fonte=_fonte("bpstat"))
    f = _ficheiro(d, "2026-08", "2026-10-28T07:00:00Z")
    assert agenda.deve_verificar(d, f, _utc(2026, 10, 28, 8))[0]
    assert agenda.deve_verificar(d, f, _utc(2026, 10, 28, 7, 55))[0]
    assert not agenda.deve_verificar(d, f, _utc(2026, 10, 28, 7, 30))[0]


def test_eurostat_pergunta_logo_a_seguir_as_11h_e_as_23h_de_bruxelas():
    d = definicao(atraso_tipico_dias=30)  # Eurostat
    # Verificada às 06:17 UTC (07:17 em Bruxelas, depois da publicação das 23h da véspera).
    f = _ficheiro(d, "2026-08", "2026-10-28T06:17:00Z")
    # 28 out. é inverno (CET = UTC+1): a publicação das 11h é às 10:00 UTC.
    assert not agenda.deve_verificar(d, f, _utc(2026, 10, 28, 9, 17))[0]
    assert not agenda.deve_verificar(d, f, _utc(2026, 10, 28, 10, 5))[0]  # ainda dentro da margem
    sim, motivo = agenda.deve_verificar(d, f, _utc(2026, 10, 28, 10, 17))
    assert sim and "publicou" in motivo
    # Depois de verificada às 10:17, só depois da publicação das 23h (22:00 UTC).
    f2 = _ficheiro(d, "2026-08", "2026-10-28T10:17:00Z")
    assert not agenda.deve_verificar(d, f2, _utc(2026, 10, 28, 20, 17))[0]
    assert agenda.deve_verificar(d, f2, _utc(2026, 10, 29, 6, 17))[0]


def test_eurostat_no_verao_publica_as_9h_utc():
    d = definicao(atraso_tipico_dias=30)
    f = _ficheiro(d, "2026-05", "2026-07-27T06:17:00Z")  # julho: CEST = UTC+2
    assert agenda.deve_verificar(d, f, _utc(2026, 7, 27, 9, 17))[0]


def test_ine_verifica_todas_as_series_depois_das_11h_14h_e_19h():
    # As mesmas horas das recolhas (6h17, 11h17, 14h17 e 19h17 de Lisboa, em .github/workflows/dados.yml)
    d = definicao(atraso_tipico_dias=30, fonte=_fonte("ine"))
    f = _ficheiro(d, "2026-08", "2026-10-28T06:17:00Z")
    assert not agenda.deve_verificar(d, f, _utc(2026, 10, 28, 9, 17))[0]
    assert agenda.deve_verificar(d, f, _utc(2026, 10, 28, 11, 17))[0]  # 11h em Lisboa = 11h UTC no inverno
    f2 = _ficheiro(d, "2026-08", "2026-10-28T11:17:00Z")
    assert not agenda.deve_verificar(d, f2, _utc(2026, 10, 28, 13, 17))[0]
    assert agenda.deve_verificar(d, f2, _utc(2026, 10, 28, 14, 17))[0]  # a recolha das 14h17
    f3 = _ficheiro(d, "2026-08", "2026-10-28T14:17:00Z")
    assert not agenda.deve_verificar(d, f3, _utc(2026, 10, 28, 17, 17))[0]
    assert agenda.deve_verificar(d, f3, _utc(2026, 10, 28, 19, 17))[0]


def test_varrimento_semanal_de_revisoes():
    d = definicao(atraso_tipico_dias=30)
    f = _ficheiro(d, "2026-08", "2026-09-28T07:00:00Z")
    sim, motivo = agenda.deve_verificar(d, f, _utc(2026, 10, 6, 8))
    assert sim and "semanal" in motivo


def test_tenta_de_novo_depois_de_falha():
    d = definicao()
    f = _ficheiro(d, "2026-08", "2026-10-05T07:00:00Z", estado="fonte_indisponivel")
    assert agenda.deve_verificar(d, f, _utc(2026, 10, 6, 8))[0]


def test_serie_diaria_uma_vez_por_dia_util():
    d = definicao(frequencia="diaria", atraso_tipico_dias=0)
    f = _ficheiro(d, "2026-10-05", "2026-10-05T17:00:00Z")
    assert agenda.deve_verificar(d, f, _utc(2026, 10, 6, 8))[0]           # terça
    f.datas.ultima_verificacao = "2026-10-06T08:00:00Z"
    assert not agenda.deve_verificar(d, f, _utc(2026, 10, 6, 17))[0]      # já hoje
    f.datas.ultima_verificacao = "2026-10-09T17:00:00Z"
    assert not agenda.deve_verificar(d, f, _utc(2026, 10, 10, 9))[0]      # sábado


def test_estado_atrasado_so_depois_da_tolerancia():
    d = definicao(atraso_tipico_dias=30)  # setembro esperado a 30 out., tolerância 7 dias
    assert agenda.estado_depois_de_verificar(d, "2026-08", _utc(2026, 11, 5, 8))[0] == "ok"
    estado, mensagem = agenda.estado_depois_de_verificar(d, "2026-08", _utc(2026, 11, 8, 8))
    assert estado == "atrasado"
    assert "2026-10-30" in mensagem


def test_serie_descontinuada_nunca_fica_atrasada():
    d = definicao(atraso_tipico_dias=30, descontinuada=True)
    estado, msg = agenda.estado_depois_de_verificar(d, "2023-12", _utc(2026, 10, 6, 8))
    assert estado == "ok" and "descontinuada" in msg
    f = _ficheiro(d, "2023-12", "2026-10-05T07:00:00Z")
    assert not agenda.deve_verificar(d, f, _utc(2026, 10, 6, 8))[0]


def test_ine_verifica_mesmo_fora_da_janela():
    d = definicao(atraso_tipico_dias=300, fonte=_fonte("ine"))  # próximo período só daqui a meses
    f = _ficheiro(d, "2026-08", "2026-10-28T06:17:00Z")
    sim, motivo = agenda.deve_verificar(d, f, _utc(2026, 10, 28, 11, 17))
    assert sim and "INE" in motivo


def test_eurostat_com_indice_verifica_quando_o_dataset_muda_mesmo_fora_da_janela():
    from datetime import date

    from pipeline.indice import Indice

    d = definicao(atraso_tipico_dias=300)  # dataset "x"; fora da janela
    f = _ficheiro(d, "2026-08", "2026-12-02T06:17:00Z")
    # Atualizado às 11h de Bruxelas de 2 dez. (10:00 UTC): a execução das 10:17 UTC apanha.
    ind = Indice(eurostat={"x": date(2026, 12, 2)})
    assert not agenda.deve_verificar(d, f, _utc(2026, 12, 2, 9, 17), ind)[0]
    sim, motivo = agenda.deve_verificar(d, f, _utc(2026, 12, 2, 10, 17), ind)
    assert sim and "atualizou" in motivo
    # Sem atualização desde a última verificação: não pergunta.
    f2 = _ficheiro(d, "2026-08", "2026-12-03T06:17:00Z")
    assert not agenda.deve_verificar(d, f2, _utc(2026, 12, 3, 15, 17), ind)[0]


def test_bpstat_com_indice():
    from pipeline.indice import Indice

    fonte = {"adaptador": "bpstat", "entidade": "BdP", "parametros": {"serie": "123"}, "citacao": "x"}
    d = definicao(atraso_tipico_dias=300, fonte=fonte)
    f = _ficheiro(d, "2026-08", "2026-12-02T06:17:00Z")
    ind = Indice(bpstat={"123": _utc(2026, 12, 2, 10, 30)})
    assert agenda.deve_verificar(d, f, _utc(2026, 12, 2, 11, 17), ind)[0]
    f2 = _ficheiro(d, "2026-08", "2026-12-02T11:17:00Z")
    assert not agenda.deve_verificar(d, f2, _utc(2026, 12, 2, 12, 17), ind)[0]


def test_outras_fontes_de_hora_a_hora():
    fonte = {"adaptador": "sns", "entidade": "SNS", "parametros": {"dataset": "y"}, "citacao": "x"}
    d = definicao(atraso_tipico_dias=300, fonte=fonte)
    f = _ficheiro(d, "2026-08", "2026-12-02T06:17:00Z")
    assert agenda.deve_verificar(d, f, _utc(2026, 12, 2, 7, 17))[0]


def test_banco_mundial_so_na_janela_de_publicacao():
    fonte = {"adaptador": "bancomundial", "entidade": "Banco Mundial", "parametros": {"indicador": "X_Y", "paises": ["PT"]}, "citacao": "x"}
    d = definicao(atraso_tipico_dias=300, fonte=fonte, frequencia="anual")
    f = _ficheiro(d, "2025", "2026-12-02T06:17:00Z")
    # Valor de 2025 recolhido em dezembro de 2026: o de 2026 só é esperado no fim de 2027.
    assert not agenda.deve_verificar(d, f, _utc(2026, 12, 2, 9, 17))[0]
