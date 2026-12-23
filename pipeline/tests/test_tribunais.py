import json

import pytest

from pipeline import tribunais as t


def linha(v, geocod="PT", geodsg="Portugal", **d):
    return {"geocod": geocod, "geodsg": geodsg, **{f"dim_{k}_t": x for k, x in d.items()}, **({"valor": str(v)} if v is not None else {"sinal_conv": "x"})}


def test_movimento_deixa_vazio_o_que_o_ine_nao_tem():
    d = {"1990": [{**linha(10), "dim_3_t": "Penais", "dim_4_t": "Entrados"}, {**linha(None), "dim_3_t": "Penais", "dim_4_t": "Findos"}, {**linha(7), "dim_3_t": "Penais", "dim_4_t": "Pendentes em 1 de janeiro"}]}
    m = t.movimento(d, [1990])
    assert m["penais"] == {"entrados": [10], "findos": [None], "pendentes": [None]}


def test_pessoal_junta_funcionarios_e_oficiais():
    r = lambda s, tr, q, v: {**linha(v), "dim_3_t": s, "dim_4_t": tr, "dim_5_t": q}  # noqa: E731
    d = {"2010": [r("H", "1.ª instância", "Funcionárias/os de justiça", 5), r("M", "1.ª instância", "Funcionárias/os de justiça", 9), r("H", "1.ª instância", "Oficiais de justiça", 0), r("HM", "1.ª instância", "Funcionárias/os de justiça", 14)],
         "2025": [r("M", "Superiores", "Magistradas/os judiciais", 3)], "1990": [r("H", "Superiores", "Magistradas/os judiciais", None)]}
    assert t.pessoal(d) == {"2010": {"oficiais": [5, 9]}, "2025": {"juizesSup": [0, 3]}}


def test_comarcas_sem_o_continente():
    d = {"2025": [{**linha(16, "01", "Aveiro"), "dim_3_t": "Cíveis"}, {**linha(22, "1", "Continente"), "dim_3_t": "Cíveis"}, {**linha(0, "01", "Aveiro"), "dim_3_t": "Militares"}, {**linha(0, "01", "Aveiro"), "dim_3_t": "Penais"}]}
    assert t.por_comarca(d) == ({"01": "Aveiro"}, {"2025": {"01": [16, None, None, None]}})


def test_ficheiro():
    d = json.loads(t.SAIDA.read_text(encoding="utf-8"))
    t.conferir(d)
    assert d["movimento"]["civeis"]["pendentes"][d["anos"].index(2012)] == 1515945
    with pytest.raises(ValueError):
        t.conferir({**d, "anos": d["anos"][1:]})
