from pipeline import contratos_natal as n


def contrato(i, objeto, valor=1000.0, dia="2024-11-20", **k):
    return {"idcontrato": i, "objectoContrato": objeto, "descContrato": "", "dataPublicacao": "2024-12-01T00:00:00", "dataCelebracaoContrato": dia, "precoContratual": valor, "Ano": 2024,
            "adjudicante": [{"nifEntContrato": "500051070", "descEntContrato": "Município de Lisboa"}],
            "adjudicatarios": [{"nifEntContrato": "500697256", "descEntContrato": "Luzes, S.A."}], "localExecucao": ["Portugal, Lisboa, Lisboa"], **k}


def test_o_que_e_de_natal():
    sim = ["Iluminação de Natal 2024", "Animação da época natalícia", "Bragança, Terra Natal e de Sonhos", "Leiria Cidade Natal 2019", "Contratação Herman José – Natal em Pombal", "Natal dos Idosos"]
    nao = ["Rastreio pré-natal", "Diagnóstico neonatal", "Unidade pós-natal", "Complexo Solidário da Torre Natal", "ATL férias de Natal", "MARTIM NATAL ALMEIDA", "Serviços a António Natal Moules",
           "bilhete aéreo Lisboa/Natal/Lisboa", "Refeições escolares e almoço de Natal", "Natália", "Campanhas de segurança rodoviária: Verão, Natal"]
    assert [x for x in sim if not n.e_de_natal(x)] == []
    assert [x for x in nao if n.e_de_natal(x)] == []


def test_categoria():
    casos = {"Iluminação de Natal com animação": "luzes", "Aquisição de cabazes de Natal": "cabazes", "Brinquedos para a festa de Natal": "prendas", "Almoço de Natal sénior": "mesa",
             "Aluguer de comboio para o Natal": "festas", "Publicidade ao Natal": "divulgacao", "Vigilância do Reino de Natal": "outros"}
    assert {k: n.categoria(k) for k in casos} == casos


def test_epoca():
    assert n.epoca("Iluminação de Natal 2023", "2024-01-15") == 2023
    assert n.epoca("Iluminação de Natal", "2024-01-15") == 2023
    assert n.epoca("Iluminação de Natal", "2024-06-15") == 2024
    assert n.epoca("Festas de Natal e Fim do Ano 2024/2025 e 2025/2026", "2024-10-01") == 2024
    assert n.epoca("Obra de 2012, Natal", "2024-10-01") == 2024


def test_pessoa_singular_sem_nome_nem_objeto_e_leitura_do_guardado():
    a = n.Natal()
    a.juntar(contrato("1", "Iluminação de Natal 2024"))
    a.juntar(contrato("2", "Pai Natal: Fulano de Tal", adjudicatarios=[{"nifEntContrato": "", "descEntContrato": "Fulano de Tal"}]))
    a.juntar(contrato("3", "Natal 2024", valor=0))
    r = a.resumo()
    assert len(r["contratos"]) == 2 and "Fulano" not in str(r)
    por = {c[0]: c for c in r["contratos"]}
    assert por["2"][6] == -1 and por["2"][8] == "" and r["categorias"][por["2"][4]] == "festas"
    assert n.Natal(r).resumo() == r
    assert n.Natal(r, reler=(2024,)).resumo()["contratos"] == []
