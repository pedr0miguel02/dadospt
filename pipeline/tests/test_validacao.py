from pipeline.validacao import validar

from .conftest import definicao, mensais, obs


def test_aceita_dados_normais(d_mensal):
    r = validar(d_mensal, mensais(2024, [1.0 + i * 0.1 for i in range(24)]), [])
    assert r.aceite, r.erros


def test_recusa_resposta_vazia(d_mensal):
    assert not validar(d_mensal, [], []).aceite


def test_recusa_todas_vazias(d_mensal):
    assert not validar(d_mensal, obs([("2026-01", None), ("2026-02", None)]), []).aceite


def test_recusa_periodo_invalido(d_mensal):
    r = validar(d_mensal, obs([("2026-13", 1.0)]), [])
    assert not r.aceite


def test_recusa_fora_do_intervalo_plausivel():
    d = definicao(validacao={"minimo": 0, "maximo": 40})
    r = validar(d, obs([("2026-01", 6.5), ("2026-02", 65.0)]), [])
    assert not r.aceite
    assert "acima do máximo" in r.erros[0]


def test_recusa_resposta_que_encolheu(d_mensal):
    antigas = mensais(2020, [1.0] * 60)
    novas = mensais(2024, [1.0] * 12)
    r = validar(d_mensal, novas, antigas)
    assert any("encolheu" in e for e in r.erros)


def test_recusa_mudanca_de_escala():
    d = definicao(tipo_valor="nivel", validacao={})
    antigas = mensais(2025, [1000.0 + i for i in range(12)])
    novas = mensais(2025, [(1000.0 + i) * 1000 for i in range(12)])  # milhares lidos como unidades
    r = validar(d, novas, antigas)
    assert any("escala" in e for e in r.erros)


def test_recusa_buraco_nos_periodos_recentes(d_mensal):
    antigas = obs([("2026-01", 1.0), ("2026-02", 1.0)])
    novas = obs([("2026-01", 1.0), ("2026-02", 1.0), ("2026-04", 1.0)])
    r = validar(d_mensal, novas, antigas)
    assert any("faltam períodos recentes" in e for e in r.erros)


def test_ano_sem_valor_na_fonte_e_aviso_e_nao_recusa():
    # Caso real (Eurostat, dez. 2026): Alemanha com 2025 publicado e sem valor para 2024.
    d = definicao(frequencia="anual", unidade="km", tipo_valor="nivel", validacao={"minimo": 0, "maximo": 100000})
    antigas = obs([("2022", 13172.0), ("2023", 13210.0)])
    novas = obs([("2022", 13172.0), ("2023", 13210.0), ("2025", 13230.0)])
    r = validar(d, novas, antigas)
    assert r.aceite
    assert any("2024" in a for a in r.avisos)


def test_periodos_so_com_estimativas_nao_contam_como_em_falta(d_mensal):
    # Caso real (Eurostat, out. 2026): França com 2016 a 2023 marcados como estimativas
    # e 2024 publicado como valor oficial. Os anos estimados não são um buraco na resposta.
    antigas = obs([("2026-01", 1.0), ("2026-02", 1.0)])
    novas = obs([("2026-01", 1.0), ("2026-02", 1.0), ("2026-04", 1.0)])
    r = validar(d_mensal, novas, antigas, estimados={"2026-03"})
    assert r.aceite, r.erros
    assert not r.avisos


def test_buraco_historico_e_so_aviso(d_mensal):
    novas = obs([("2020-01", 1.0), ("2020-03", 1.0), ("2020-04", 1.0)])
    r = validar(d_mensal, novas, [])
    assert r.aceite
    assert r.avisos


def test_salto_invulgar_avisa_mas_nao_bloqueia(d_mensal):
    valores = [1.0 + (0.05 if i % 2 else -0.05) for i in range(30)] + [20.0]
    r = validar(d_mensal, mensais(2023, valores), [])
    assert r.aceite
    assert any("invulgar" in a for a in r.avisos)


def test_revisao_grande_em_taxa_avisa_em_pontos_percentuais(d_mensal):
    antigas = obs([("2026-01", 2.0), ("2026-02", 2.1)])
    novas = obs([("2026-01", 2.0), ("2026-02", 3.0)])
    r = validar(d_mensal, novas, antigas)
    assert r.aceite
    assert any("revisão grande" in a for a in r.avisos)
