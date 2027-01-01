"""Os sinais de alerta das fichas (pipeline/contratos_sinais.py). Os números são FICTÍCIOS."""

from __future__ import annotations

import json
from pathlib import Path

from pipeline import contratos_sinais as s

CONTRATOS = Path(__file__).resolve().parents[2] / "data" / "contratos"


def ficha(nome: str = "Município de A", n: int = 100, total: float = 1_000_000, sem: float = 300_000, um: tuple = (4, 40), perto: tuple = (5, 50), **outros) -> dict:
    return {"n": nome, "t": [n, total], "g": {"a": [60, sem], "p": [40, total - sem]}, "c": list(um), "l": list(perto), "r": 0, "s": 0, "d": 5, "f": [1, 40],
            "p": [["Empresa", "509445551", 3, 200_000, "45"]], "e": [["Empresa", "509445551", 3, 100_000]], **outros}


def test_tipo_da_entidade():
    casos = {"Município de Loulé": "municipio", "MUNICÍPIO - VILA DO CORVO": "municipio", "Câmara Municipal de Sesimbra": "municipio", "União das Freguesias de Faro": "freguesia", "Junta de Freguesia de Alvalade": "freguesia",
             "Serviços Municipalizados de Água e Saneamento de Almada": "intermunicipal", "Comunidade Intermunicipal do Douro": "intermunicipal", "Unidade Local de Saúde da Guarda, EPE": "saude", "Unidade de Saúde da Ilha do Pico": "saude",
             "Universidade do Porto": "superior", "Agrupamento de Escolas de Loulé": "escola", "Direção-Geral da Economia": "estado", "Instituto da Mobilidade e dos Transportes, IP": "estado", "Metro do Porto, SA": "empresa",
             "Santa Casa da Misericórdia de Melgaço": "associacao", "Associação Humanitária dos Bombeiros Voluntários de Vila Real de Santo António": "associacao", "Banco de Portugal": "outra"}
    assert {n: s.tipo(n) for n in casos} == casos


def test_wilson():
    assert s.wilson(0, 10) == 0 and s.wilson(0, 0) == 0
    assert round(s.wilson(10, 20), 1) == 29.9  # valor tabelado do intervalo de Wilson a 95 %
    assert s.wilson(500, 1000) > s.wilson(5, 10)


def test_medidas_so_com_registos_suficientes():
    fundo = {"ur": [50_000.0, 1_000_000.0], "cu": [6, 20], "pb": [3, 30], "pz": [12, 100], "dp": [3, 60], "mc": [{}, {}], "nr": []}
    m = s.medidas(ficha(), {"n": 7, "casos": [1, 2]}, fundo, [9, 30])
    assert m["sc"] == (30.0, 300_000, 1_000_000) and m["ma"][0] == 20.0 and m["au"] == (7.0, 7, 100) and m["a5"] == (2, 2, 7)
    assert m["um"] == (10.0, 4, 40) and m["pe"] == (10.0, 5, 50) and m["cu"] == (30.0, 6, 20) and m["pz"] == (12.0, 12, 100) and m["pq"] == (30.0, 9, 30)
    assert m["ur"][0] == 5.0 and m["mc"] == (2, 2, 0) and m["nr"] == (0, 0, 0)
    poucos = s.medidas(ficha(n=29, um=(3, 19), perto=(3, 19)), None, {"cu": [1, 19], "pz": [1, 29]}, [3, 19])
    assert not {"sc", "ma", "au", "um", "pe", "cu", "pz", "pq"} & set(poucos) and poucos["a5"] == (0, 0, 0)


def test_assinala_so_os_mais_altos_e_sem_acaso():
    fichas = {str(i): ficha(um=(4 + i % 5, 40)) for i in range(50)}
    fichas["alto"] = ficha(um=(30, 40))
    fichas["acaso"] = ficha(um=(5, 20))  # 25 %, quase o dobro dos outros, mas em poucos concursos
    fichas["dois"] = ficha(perto=(2, 20))
    res, dist = s.comparar(fichas, {k: "municipio" for k in fichas}, {})
    assert res["alto"]["s"]["um"][3:] == [99, 1]  # mais alto do que 100 % dos outros mostra-se como 99
    assert res["acaso"]["s"]["um"][3] >= 90 and res["acaso"]["s"]["um"][4] == 0
    assert res["0"]["s"]["um"][3:] == [0, 0] and res["dois"]["s"]["pe"][4] == 0
    assert dist["municipio"]["um"]["n"] == 53 and sum(dist["municipio"]["um"]["h"]) == 53
    # Um grupo pequeno compara-se com o conjunto de todas
    grupos = {k: "municipio" for k in fichas} | {"alto": "superior"}
    res, dist = s.comparar(fichas, grupos, {})
    assert res["alto"]["s"]["um"][5] == "*" and "superior" not in dist


def test_a_urgencia_so_conta_a_partir_de_um_vigesimo_do_valor():
    fichas, fundo = {str(i): ficha() for i in range(42)}, {str(i): {"ur": [0.0, 1_000_000.0]} for i in range(40)} | {"40": {"ur": [20_000.0, 1_000_000.0]}, "41": {"ur": [90_000.0, 1_000_000.0]}}
    res, _ = s.comparar(fichas, {k: "municipio" for k in fichas}, {}, fundo)
    assert res["40"]["s"]["ur"][:5] == [2.0, 20000, 1000000, 97, 0] and res["41"]["s"]["ur"][4] == 1


def test_alteracoes(tmp_path):
    # [contrato, publicação, ato, entidade, empresa, objeto, inicial, antes, novo, prazo inicial, prazo novo, ordem, fundamento, ato, locais, CPV, tipo, por confirmar]
    linha = lambda k, antes, novo, ordem=1, duvida=0, emp=1: [k, f"2026-0{ordem}-01", "", 0, emp, "Obra", 1000.0, antes, novo, 1, 1, ordem, 0, 0, [], "45", "o", duvida]  # noqa: E731
    d = {"nomes": [["500000000", "Município de A"], ["509445551", "Empresa"]], "fundamentos": [["Trabalhos complementares", "complementares"]],
         "celebrados": {"1": "2025-01-01", "2": "2025-01-01", "3": "2025-01-01", "4": "2023-12-31", "5": "2025-01-01"},
         "linhas": [linha("1", 1000.0, 1200.0), linha("1", 1200.0, 1600.0, 2), linha("2", 1000.0, 1100.0), linha("3", 1000.0, 9000.0, duvida=1), linha("4", 1000.0, 9000.0), linha("5", 1000.0, 1700.0, emp=-1)]}
    (tmp_path / "alteracoes-2026-t1.json").write_text(json.dumps(d), encoding="utf-8")
    r = s.alteracoes(tmp_path, "2024-01-01")
    # O 1 conta pela última alteração; o 3 tem o preço por confirmar; o 4 é anterior; o 5 não tem empresa identificada
    assert set(r) == {"500000000"} and r["500000000"]["n"] == 3 and [c[0] for c in r["500000000"]["casos"]] == ["5", "1"]
    # Sem o nome da empresa: está no contrato
    assert r["500000000"]["casos"][1] == ["1", "2026-02-01", 1000, 1600, "Obra", "complementares"]


def test_ficheiro_publicado():
    """O que está no site: todas as fichas têm sinais, os 308 municípios estão no mesmo grupo e nada fica assinalado fora das regras."""
    d, e = json.loads((CONTRATOS / "sinais.json").read_text(encoding="utf-8")), json.loads((CONTRATOS / "lupa-entidades.json").read_text(encoding="utf-8"))["entidades"]
    assert set(d["e"]) == set(e) and sum(x["g"] == "municipio" for x in d["e"].values()) == 308
    for k, x in d["e"].items():
        for sinal, v in x["s"].items():
            assert 0 <= v[0] and (sinal in s.CASOS or v[0] <= 100), (k, sinal, v)
            if sinal in s.HABITUAL and v[4]:
                assert v[3] >= 90 and (v[2] >= s.MINIMO[sinal] or sinal in ("sc", "ma", "ur")), (k, sinal, v)


def test_os_sinais_sao_so_das_entidades():
    """Nenhum ficheiro dos sinais nomeia empresas: quem decide o procedimento é a entidade pública."""
    ler = lambda f: json.loads((CONTRATOS / f).read_text(encoding="utf-8"))  # noqa: E731
    sinais, provas, fundo, j = ler("sinais.json"), ler("provas.json"), ler("fundo.json"), ler("lupa.json")["janela"]
    assert "m" not in sinais and "m" not in provas and "nomes" not in provas
    assert all(set(x) == {"par"} for x in fundo["m"].values()) and all(isinstance(c["conv"], int) and "venc" not in c for x in fundo["e"].values() for c in x["mc"])
    assert not any("empresa" in c for c in (*j["pares"], *j["repetidos"]["lista"], *j["seguidos"]["lista"], *j["acima"]))
