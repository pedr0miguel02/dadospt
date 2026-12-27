"""Os logótipos das empresas do Estado: há um para cada empresa (ou está dito que falta), nos dois temas, com fundo transparente e as medidas certas."""

import json
from pathlib import Path

import pytest
from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
CATALOGO = json.loads((RAIZ / "catalogo" / "logotipos-empresas.json").read_text(encoding="utf-8"))
MEDIDAS = json.loads((RAIZ / "web" / "lib" / "logotiposEmpresas.json").read_text(encoding="utf-8"))
PASTA = RAIZ / "web" / "public" / "empresas-estado"
IDS = [e["id"] for e in json.loads((RAIZ / "catalogo" / "empresas-estado.json").read_text(encoding="utf-8"))["empresas"]]


def test_cada_empresa_tem_logotipo_ou_esta_na_lista_dos_que_faltam():
    assert sorted([*CATALOGO["empresas"], *CATALOGO["falta"]]) == sorted(IDS)


def test_os_ficheiros_sao_os_do_catalogo():
    nomes = {f"{i}{s}" for i in [*CATALOGO["empresas"], *CATALOGO["simbolos"]] for s in ("", "-escuro")}
    assert {f.stem for f in PASTA.glob("*")} == nomes == set(MEDIDAS)


@pytest.mark.parametrize("nome", sorted(MEDIDAS))
def test_png_transparente_com_as_medidas_certas(nome):
    with Image.open(PASTA / f"{nome}.png") as im:
        assert list(im.size) == MEDIDAS[nome]
        a = im.convert("RGBA").getchannel("A")
    # Aparado: há desenho encostado a cada lado. Sem caixa: há sempre alguma transparência (menos na marina, que é um retângulo azul)
    assert a.getbbox() == (0, 0, *im.size)
    assert nome.startswith("marina-") or a.getextrema()[0] == 0
