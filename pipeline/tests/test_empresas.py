"""Criação de empresas: a leitura mês a mês, a junção com os meses guardados e o que acontece quando o INE não responde."""

import json
from pathlib import Path

import pytest

from pipeline import empresas

RAIZ = Path(__file__).resolve().parents[2]
MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]


class Falso:
    """Um INE com seis meses, dois concelhos e duas atividades. `mudos` são os meses em que não responde."""

    def __init__(self, n=6, mudos=()):
        self.n, self.mudos, self.pedidos = n, set(mudos), []

    def periodos(self, codigo):
        return {f"S3A2023{m:02d}": f"{MESES[m - 1]} de 2023" for m in range(1, self.n + 1)}

    def ler(self, codigo, ano=None, dims=None):
        m = int(dims["Dim1"][-2:])
        self.pedidos.append((codigo, m))
        if m in self.mudos:
            raise ValueError("INE sem resposta")
        k = 1 if codigo == empresas.CONSTITUIDAS else 2
        if "Dim3" in dims:
            return {"x": [{"geocod": "PT", "dim_3": "TOT", "valor": str(300 * k + m)}, {"geocod": "1111106", "dim_3": "TOT", "valor": str(200 * k + m)}, {"geocod": "1111312", "dim_3": "TOT", "valor": str(100 * k)}, {"geocod": "11", "dim_3": "TOT", "valor": "9"}]}
        return {"x": [{"geocod": "PT", "dim_3": "F", "valor": str(10 * k + m)}, {"geocod": "PT", "dim_3": "G", "valor": None}, {"geocod": "PT", "dim_3": "TOT", "valor": "1"}]}


@pytest.fixture(autouse=True)
def _sem_historico(monkeypatch):
    monkeypatch.setattr(empresas, "historico", lambda serie, ate: {"2022-12": 5})


def test_le_todos_os_meses_da_primeira_vez():
    r = empresas.registos(Falso(), {})
    assert r["meses"] == ["2022-12", "2023-01", "2023-02", "2023-03", "2023-04", "2023-05", "2023-06"]
    assert r["constituidas"][-1] == 306 and r["dissolvidas"][-1] == 606
    assert r["concelhos"]["1106"] == [[201, 202, 203, 204, 205, 206], [401, 402, 403, 404, 405, 406]]
    assert [s["id"] for s in r["setores"]] == ["F", "G"] and r["setores"][0]["constituidas"][0] == 11


def test_depois_so_le_os_ultimos_quatro_meses():
    antes = empresas.registos(Falso(), {})
    ine = Falso()
    assert empresas.registos(ine, antes) == antes
    assert {m for _, m in ine.pedidos} == {3, 4, 5, 6}


def test_mes_guardado_sem_resposta_fica_como_estava():
    antes = empresas.registos(Falso(), {})
    falhas: list[str] = []
    assert empresas.registos(Falso(mudos=[5]), antes, falhas) == antes
    assert len(falhas) == 1 and falhas[0].startswith("2023-05")


def test_mes_novo_sem_resposta_fica_para_a_proxima():
    antes = empresas.registos(Falso(), {})
    falhas: list[str] = []
    assert empresas.registos(Falso(n=7, mudos=[7]), antes, falhas)["mesesConcelhos"] == antes["mesesConcelhos"]
    assert falhas
    assert empresas.registos(Falso(n=7), antes)["mesesConcelhos"][-1] == "2023-07"


def test_sem_nada_guardado_a_falha_nao_se_esconde():
    with pytest.raises(ValueError):
        empresas.registos(Falso(mudos=[2]), {})


@pytest.mark.skipif(not empresas.SAIDA.exists(), reason="ainda sem dados")
def test_dados_guardados():
    d = json.loads(empresas.SAIDA.read_text(encoding="utf-8"))
    empresas.conferir(d)
    r = d["registos"]
    # O último mês do site é o mesmo da série nacional, ou mais recente
    s = json.loads((RAIZ / "data" / "series" / "pt.empresas.constituicoes.json").read_text(encoding="utf-8"))
    iguais = {o["periodo"]: o["valor"] for o in s["observacoes"]}
    comuns = [m for m in r["mesesConcelhos"][:-6] if m in iguais]
    assert comuns and all(abs(r["constituidas"][r["meses"].index(m)] - iguais[m]) <= max(3, iguais[m] * 0.02) for m in comuns)
    # As atividades somam o país (com até 2 % sem atividade indicada)
    j = len(r["mesesConcelhos"]) - 1
    assert abs(sum(x["constituidas"][j] for x in r["setores"]) - r["constituidas"][-1]) <= r["constituidas"][-1] * 0.02
