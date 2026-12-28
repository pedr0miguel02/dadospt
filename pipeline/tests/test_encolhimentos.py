from pipeline.encolhimentos import comparar, tamanhos


def test_lista_que_perde_quase_tudo():
    antes = {"iniciativas": [{"id": i} for i in range(2508)], "grupos": list(range(11)), "meses": {str(i): i for i in range(50)}}
    agora = {"iniciativas": [{"id": i} for i in range(344)], "grupos": list(range(2)), "meses": {str(i): i for i in range(49)}}
    assert comparar(antes, agora) == [{"lista": "iniciativas", "antes": 2508, "agora": 344}]


def test_lista_que_fica_quase_vazia_ou_dentro_de_outra():
    antes = {"decretos": list(range(119)), "temas": {"lista": list(range(100))}}
    assert comparar(antes, {"decretos": [1, 2, 3], "temas": {"lista": list(range(90))}}) == [{"lista": "decretos", "antes": 119, "agora": 3}]
    # Um campo que deixou de existir é uma mudança de formato, não uma perda de registos
    assert comparar(antes, {"temas": {"lista": list(range(100))}}) == []


def test_tamanhos_de_uma_lista_simples():
    assert tamanhos(list(range(60))) == {"(tudo)": 60}
    assert comparar(list(range(60)), list(range(10))) == [{"lista": "(tudo)", "antes": 60, "agora": 10}]
