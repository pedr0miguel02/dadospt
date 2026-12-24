import json
from pathlib import Path

import pytest

from pipeline import cursos

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "cursos.json"


def test_numeros_da_folha():
    assert cursos.numero("15,4") == 15.4
    assert cursos.numero("30") == 30
    assert cursos.numero("") is None and cursos.numero("n.d.") is None


def test_os_dados_guardados_estao_completos():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    cursos.conferir(d)
    for c in d["cursos"]:
        assert "-".join(c["id"].split("-")[:2]) in d["escolas"]
        for chave in ("via", "depois"):
            if chave in c:  # as percentagens de cada curso somam cem (em alguns, a fonte deixa uma parcela por preencher)
                assert 40 < sum(x or 0 for x in c[chave][1:]) < 101.5, (c["id"], chave)


def test_base_incompleta_nao_passa():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    d["cursos"] = d["cursos"][:50]
    with pytest.raises(ValueError):
        cursos.conferir(d)
