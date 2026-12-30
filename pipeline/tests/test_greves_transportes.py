"""As greves nos transportes: que dias, que empresa e se o serviço para, a partir de títulos e frases como os que as fontes publicam."""

import datetime as dt

import pytest

from pipeline import greves_transportes as g

D = dt.date


def horas(a):
    return [[dt.datetime.fromtimestamp(x, g.LISBOA).strftime("%d-%m %H") for x in f] for f in a["fora"]]


@pytest.mark.parametrize(
    ("texto", "publicado", "dias"),
    [
        ("Serviço mínimos | Greve | 31 de dezembro", D(2026, 12, 29), [(D(2026, 12, 31), D(2026, 12, 31))]),
        ("Greve 24h | dias 9 e 14 de abril", D(2026, 4, 8), [(D(2026, 4, 9), D(2026, 4, 9)), (D(2026, 4, 14), D(2026, 4, 14))]),
        ("nos dias 31 de dezembro (quinta-feira) e 01 de janeiro (sexta-feira)", D(2026, 12, 29), [(D(2026, 12, 31), D(2026, 12, 31)), (D(2027, 1, 1), D(2027, 1, 1))]),
        ("Entre os dias 17 de dezembro de 2026 e 1 de janeiro de 2027", D(2026, 12, 14), [(D(2026, 12, 17), D(2027, 1, 1))]),
        ("Greve das 00h00 do dia 24 de outubro às 24h00 do dia 03 de novembro de 2024", D(2024, 10, 21), [(D(2024, 10, 24), D(2024, 11, 3))]),
        ("a realizar das 00h00 do dia 12 às 02h00 do dia 13 de agosto de 2024", D(2024, 8, 5), [(D(2024, 8, 12), D(2024, 8, 13))]),
        ("a realizar das 00H00 do dia 11/05/2025 às 24H00 do dia 14/05/2025", D(2025, 5, 8), [(D(2025, 5, 11), D(2025, 5, 14))]),
        ("entre as 22 horas do dia 10 e as 24 horas do dia 11 de julho de 2024", D(2024, 7, 4), [(D(2024, 7, 10), D(2024, 7, 11))]),
        ("entre os dias 27 de junho a 14 de julho de 2024 e das 00h00 às 24h00 do dia 28 de junho de 2024", D(2024, 6, 24), [(D(2024, 6, 27), D(2024, 7, 14))]),
        ("Greve parcial no período entre os dias 2 e 6 de junho de 2025", D(2025, 5, 28), [(D(2025, 6, 2), D(2025, 6, 6))]),
        ("vai manter-se até à próxima sexta-feira, 4 de dezembro", D(2026, 11, 27), [(D(2026, 11, 27), D(2026, 12, 4))]),
        ("Novo canal do Metro, com 30 estações", D(2026, 11, 5), []),
        ("dia 31 de fevereiro", D(2026, 1, 5), []),
    ],
)
def test_dias_de_um_aviso(texto, publicado, dias):
    assert g.datas(texto, publicado) == dias


def test_por_extenso():
    um = lambda *a: (D(*a), D(*a))  # noqa: E731
    assert g.por_extenso([um(2026, 4, 9), um(2026, 4, 14)]) == "a 9 e 14 de abril"
    assert g.por_extenso([um(2026, 12, 31), um(2027, 1, 1)]) == "a 31 de dezembro e 1 de janeiro"
    assert g.por_extenso([(D(2024, 8, 12), D(2024, 8, 13))]) == "a 12 e 13 de agosto"
    assert g.por_extenso([(D(2026, 12, 17), D(2027, 1, 1))]) == "de 17 de dezembro a 1 de janeiro"
    assert g.por_extenso([um(2026, 5, 3), (D(2026, 5, 7), D(2026, 5, 9))]) == "a 3 de maio e de 7 a 9 de maio"


def ml(quando, titulo, texto=""):
    return g.metro_lisboa(quando, [(quando, titulo, texto, "https://www.metrolisboa.pt/x/")])


def test_metro_de_lisboa_so_tira_viagens_quando_a_empresa_diz_que_para():
    (a,) = ml(D(2026, 6, 1), "Greve 24h | 3 de junho", "Prevê-se a paralisação do seu serviço de transporte. A partir das 23h do dia 2 de junho o Metro encerra.")
    assert a["t"] == "Greve no Metro de Lisboa a 3 de junho" and horas(a) == [["02-06 23", "04-06 04"]] and "às 23h" in a["d"]
    (a,) = ml(D(2022, 5, 25), "Greve parcial | 27 de maio", "Prevê-se a paralisação do serviço de transporte entre as 5h e as 9h.")
    assert a["t"] == "Greve parcial no Metro de Lisboa a 27 de maio" and a["fora"] == []
    # O título não diz que é parcial, mas o texto diz
    (a,) = ml(D(2025, 9, 8), "Dias 09 e 11 de setembro: Greves no Metro de Lisboa", "Por motivo de greve parcial, prevê-se a paralisação do serviço das 06h30 às 10h.")
    assert a["t"].startswith("Greve parcial") and a["fora"] == []
    # Sem uma frase clara, fica só o aviso
    (a,) = ml(D(2026, 6, 1), "Greve | 3 de junho", "Podem ocorrer perturbações.")
    assert a["fora"] == []
    assert ml(D(2026, 11, 5), "Novo canal do Metro", "Avisos de greve e obras a 9 de novembro") == []


def test_greve_suspensa_deixa_de_aparecer():
    antes, depois = (D(2023, 5, 15), "Greve 24h | 18 de maio", "", "https://www.metrolisboa.pt/a/"), (D(2023, 5, 17), "Suspensão da greve de dia 18 de maio", "", "https://www.metrolisboa.pt/b/")
    assert len(g.metro_lisboa(D(2023, 5, 16), [antes])) == 1 and g.metro_lisboa(D(2023, 5, 17), [antes, depois]) == []
    # A empresa também acrescenta a suspensão à notícia que já existia, sem mudar o título
    (a,) = ml(D(2026, 4, 8), "Greve 24h | dias 9 e 14 de abril", "Greve de 14 de abril desconvocada. A greve convocada para amanhã foi suspensa.")
    assert a["t"].endswith("a 9 de abril")
    assert ml(D(2026, 4, 8), "Greve 24h | 14 de abril", "A greve convocada para amanhã foi suspensa.") == []
    # A intenção de chegar a acordo não é uma suspensão
    assert len(ml(D(2026, 12, 29), "Greve | 31 de dezembro", "O diálogo continua tendo em vista um entendimento que permita a suspensão das referidas greves.")) == 1


def test_metro_do_porto():
    def mp(quando, titulo, texto):
        return g.metro_porto(quando, [(quando, titulo, texto, "https://www.metrodoporto.pt/pages/863?news_id=1")])

    (a,) = mp(D(2026, 12, 29), "Metro do Porto com serviço muito condicionado", "A greve vai limitar o serviço nos dias 31 de dezembro e 01 de janeiro. Todas as restantes linhas estarão encerradas. Ver os horários do dia 02 de janeiro.")
    assert a["t"] == "Greve no Metro do Porto a 31 de dezembro e 1 de janeiro" and horas(a) == [["31-12 04", "01-01 04"], ["01-01 04", "02-01 04"]]
    (a,) = mp(D(2025, 12, 9), "Metro com serviço reduzido na greve geral", "Devido à greve geral convocada para dia 11 de dezembro, o serviço vai ser condicionado. A 10 de dezembro, as últimas partidas são entre as 22h00 e as 23h00. Não haverá serviço nas linhas Azul e Verde.")
    assert a["t"].endswith("a 11 de dezembro") and horas(a) == [["10-12 23", "12-12 04"]]
    (a,) = mp(D(2026, 11, 27), "Greve prolonga-se até 4 de dezembro, mas Metro mantém serviço próximo do habitual", "Os impactos serão ligeiros.")
    assert a["t"].endswith("de 27 de novembro a 4 de dezembro") and a["fora"] == []
    assert mp(D(2026, 2, 10), "Greve da CP altera horários do Metro do Porto", "Os horários mudam a partir de dia 11 de fevereiro.") == []


def test_tribunal_arbitral():
    def ces(quando, titulo, texto):
        return g.tribunal_arbitral(quando, [(quando, titulo, texto, "https://ces.pt/x/")])

    t = "Decisão de serviços mínimos para greve na CP – COMBOIOS DE PORTUGAL, E.P.E | SMAQ"
    (a,) = ces(D(2026, 12, 14), t, "Lisboa, 11 de dezembro de 2026. IV – DECISÃO fixa os serviços mínimos para a greve “Entre os dias 17 de dezembro de 2026 e 1 de janeiro de 2027”.")
    assert (a["e"], a["t"], a["fora"]) == ("CP", "Greve na CP de 17 de dezembro a 1 de janeiro", []) and "suspensa" in a["d"]
    # Sem o dia da greve não há aviso: a data da decisão não serve
    assert ces(D(2026, 6, 18), t, "DECISÃO Não há serviços mínimos. Lisboa, 17 de junho de 2026.") == []
    assert ces(D(2026, 5, 31), "Decisão de serviços mínimos para greve na METRO MONDEGO, S.A.", "DECISÃO para o dia 3 de junho de 2026") == []


def test_o_que_esta_escrito_a_mao_vale_mais():
    um = lambda e, o, *dias, **k: g.aviso(e, [(d, d) for d in dias], "https://ces.pt/x/", ces=o == "tribunal-arbitral", **k) | {"o": o}  # noqa: E731
    a_mao, empresa, tribunal = um("ML", "manual", D(2026, 10, 28)), um("ML", "metro-lisboa", D(2026, 10, 28), para=True), um("ML", "tribunal-arbitral", D(2026, 10, 28), D(2026, 10, 30))
    assert [x["o"] for x in g.juntar([a_mao], [empresa, tribunal])] == ["manual"]
    # A decisão traz mais um dia do que o aviso da empresa: ficam as duas
    assert {x["o"] for x in g.juntar([], [empresa, tribunal])} == {"metro-lisboa", "tribunal-arbitral"}
    assert [x["o"] for x in g.juntar([], [empresa, um("ML", "tribunal-arbitral", D(2026, 10, 28))])] == ["metro-lisboa"]
    # No dia a seguir já é outra greve
    assert len(g.juntar([a_mao], [um("ML", "metro-lisboa", D(2026, 10, 29)), um("CP", "tribunal-arbitral", D(2026, 10, 28))])) == 3


def test_uma_fonte_em_baixo_nao_apaga_o_que_ja_se_sabia(monkeypatch, capsys):
    def falha(_):
        raise OSError("sem resposta")

    velho = g.aviso("ML", [(D(2026, 12, 31), D(2026, 12, 31))], "https://www.metrolisboa.pt/x/", para=True) | {"o": "metro-lisboa"}
    fora_do_sitio = g.aviso("CP", [(D(2026, 12, 31), D(2026, 12, 31))], "https://exemplo.pt/x/", ces=True)
    monkeypatch.setattr(g, "FONTES", {"metro-lisboa": falha, "tribunal-arbitral": lambda _: [fora_do_sitio]})
    assert g.recolher(D(2026, 12, 30), [velho]) == [velho]
    assert g.recolher(D(2027, 1, 2), [velho]) == [] and "sem resposta" in capsys.readouterr().err


def test_paragem_longa_de_mais_fica_so_com_o_aviso():
    assert g.aviso("ML", [(D(2026, 5, 1), D(2026, 5, 9))], "u", para=True)["fora"] == []
