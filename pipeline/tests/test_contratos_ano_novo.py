from pipeline import contratos_ano_novo as m
from pipeline.contratos_natal import Natal

from .test_contratos_natal import contrato

CAMARA, DEZ = "Município de Lisboa", "2024-12-18"


def test_o_que_entra():
    sim = ["Espetáculo pirotécnico da Passagem de Ano 2024/2025", "PASSAGEM D'ANO 2016", "Réveillon Praia de Mira", "REVEILLON 2022 - pirotecnia", "Aluguer de som - Fim d' Ano", "Concerto de Ano Novo",
           "Super Ano Novo - aluguer de geradores", "Produção do evento Fim de Ano em Coimbra 2024", "Concerto na noite de 31 de dezembro", "Festas de Natal e Fim do Ano"]
    nao = ["Seringas até ao final do ano", "Festa de final de ano letivo", "Campanha de Natal e Ano Novo: prevenção rodoviária", "Serviços de limpeza de 1 a 31 de dezembro", "Corrida de Ano Novo", "Viagem de fim de ano",
           "Espetáculos no período de 1 de agosto a 31 de dezembro", "250 exemplares do livro Fim do Ano na Madeira", "Encontro de final de ano dos trabalhadores", "Iluminação de Natal"]
    assert [x for x in sim if not m.e_passagem(x, DEZ, CAMARA)] == []
    assert [x for x in nao if m.e_passagem(x, DEZ, CAMARA)] == []
    assert not m.e_passagem("Contratação de meios para a campanha de Ano Novo 2025", DEZ, "Autoridade Nacional de Segurança Rodoviária")
    assert not m.e_passagem("Próteses do final do ano", DEZ, "Unidade Local de Saúde")


def test_a_noite_e_a_do_primeiro_ano():
    assert m.epoca("Passagem de Ano 2025/2026", "2026-01-05") == 2025
    assert m.epoca("Passagem de Ano 24-25", "2024-12-05") == 2024
    assert m.epoca("Passagem de ano 2022", "2021-12-17") == 2021
    assert m.epoca("Concerto de Ano Novo", "2025-01-08") == 2024
    assert m.epoca("Fogo para as passagens do ano 2025/2026 e 2026/2027", "2025-11-12") == 2025


def test_categoria():
    casos = {"Espetáculo de fogo-de-artifício e concerto": "fogo", "Contratação da banda X para a passagem de ano": "concertos", "Aluguer de palco, som e luz": "palco", "Serviços de vigilância e segurança dos concertos": "seguranca",
             "Concerto de Ano Novo pela Orquestra do Norte": "anonovo", "Fornecimento de catering": "mesa", "Produção do evento Fim de Ano": "producao", "Iluminações decorativas das Festas": "luzes", "Passagem de Ano 2016/17": "outros"}
    assert {k: m.categoria(k) for k in casos} == casos


def test_marca_os_que_juntam_outras_festas_e_volta_a_ler_o_guardado():
    a = m.AnoNovo()
    a.juntar(contrato("1", "Fogo de artifício da passagem de ano 2024/2025"))
    a.juntar(contrato("2", "Iluminações decorativas do Natal e do Fim do Ano 2024/2025"))
    a.juntar(contrato("3", "Iluminação de Natal"))
    r = {"nomes": [], **a.resumo()}
    assert {c[0]: c[11] for c in r["contratos"]} == {"1": 0, "2": 1}
    assert [m.CATEGORIAS[c[4]] for c in sorted(r["contratos"])] == ["fogo", "luzes"]
    b = m.AnoNovo(r)
    assert b.resumo() == a.resumo()
    n = Natal()
    n.juntar(contrato("2", "Iluminações decorativas do Natal e do Fim do Ano 2024/2025"))
    assert len(n.resumo()["contratos"][0]) == 11
