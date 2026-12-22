import json
from pathlib import Path

import pytest

from pipeline import doacoes as d

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "doacoes.json"


@pytest.mark.parametrize(("texto", "tipo"), [
    ("Doação de parcela de terreno – instalação equipamento desportivo e lazer", "imoveis"),
    ("Doação de autocarro de 50 lugares", "viaturas"),
    ("Doação de material informático para apoio às atividades", "equipamento"),
    ("Doação de combustível para a atividade corrente da associação", "consumo"),
    ("Fornecimento anual até 90.000lts de gasoleo, para as viaturas", "consumo"),
    ("Parcela de terreno para um posto de venda de combustíveis líquidos", "imoveis"),
    ("Ajudar a atividade de forma a almejar o objeto social definido pela instituição", "outros"),
])
def test_o_tipo_de_bem_sai_da_finalidade(texto, tipo):
    assert d.tipo_de_bem(texto) == tipo


def test_as_datas_vem_em_dois_formatos():
    assert d.data_iso("2022-12-07T00:00:00") == "2022-12-07"
    assert d.data_iso("9/12/2021") == "2021-12-09"
    assert d.data_iso("") is None


def test_nenhuma_pessoa_singular_fica_identificada():
    l = json.loads(DADOS.read_text(encoding="utf-8"))["doacoes"]
    d.conferir(l)
    assert any(x.get("pessoa") for x in l)
    with pytest.raises(ValueError, match="pessoa singular"):
        d.conferir([*l, {**l[0], "pessoa": True, "para": "Alguém"}])
