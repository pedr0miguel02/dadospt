import json
from pathlib import Path

from pipeline import escolas

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "escolas.json"


def test_valores_escondidos_ficam_em_falta():
    assert escolas.pc("*") is None and escolas.pc("N/A") is None and escolas.pc("-") is None
    assert escolas.pc("0.784") == 78.4


def test_os_anos_saem_do_cabecalho():
    assert escolas.anos_de([["Código da Região", "Nome", "Tipo", "2021/2022", None, None, "2022/23"]], 3) == ["2021/22", "2022/23"]
    assert escolas.anos_de([["Código Escola", "Nome", "Município", "Alunos em 2020/21", None, "Alunos em 2021/2022"]], 2) == ["2020/21", "2021/22"]


def test_os_dados_guardados_estao_completos():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    escolas.conferir(d)
    for n in escolas.NIVEIS:
        assert len(d["pais"][n]["cte"]) == len(d["anos"][n])
        for e in d["escolas"]:
            c = e["n"].get(n, {}).get("cte")
            assert c is None or len(c) == len(d["anos"][n])
        # a soma das amostras dos concelhos não pode passar da do país
        assert sum((v[n][-1][0] or 0) for v in d["concelhos"].values() if n in v) <= d["pais"][n]["cte"][-1][0] * 1.02
