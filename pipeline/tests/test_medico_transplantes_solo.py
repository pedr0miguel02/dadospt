"""Médico de família e transplantes (Portal da Transparência do SNS) e ocupação do solo (DGT)."""

import json
from pathlib import Path

import pytest

from pipeline import medico_familia, transplantes

RAIZ = Path(__file__).resolve().parents[2]
ler = lambda f: json.loads((RAIZ / f).read_text(encoding="utf-8"))  # noqa: E731


def test_medico_de_familia_as_partes_somam():
    d = ler("data/temas/medico-familia.json")
    medico_familia.conferir(d)
    d["uls"][0]["pt"][-1][2] += 1
    with pytest.raises(ValueError):
        medico_familia.conferir(d)


def test_transplantes_trimestres_seguidos_e_totais_conhecidos():
    d = ler("data/temas/transplantes.json")
    transplantes.conferir(d)
    k = [i for i, t in enumerate(d["trimestres"]) if t.startswith("2025")]
    assert len(k) == 4 and sum(l[i] for l in d["feitos"] for i in k) == 948 and sum(d["falecidos"][i] for i in k) == 370
    d["trimestres"].pop(3)
    with pytest.raises(ValueError):
        transplantes.conferir(d)


SOLO, CONC = ler("data/ocupacao-solo.json"), ler("web/public/solo/concelhos.json")


@pytest.mark.parametrize("s", ["s1", "s2"])
def test_solo_as_classes_somam_o_mesmo_em_todos_os_anos(s):
    x, i = SOLO["series"][s], 4 if s == "s1" else 5
    totais = [sum(x["total"][a]) for a in x["anos"]]
    assert max(totais) - min(totais) < 10 and totais[0] == pytest.approx(8_910_000, rel=0.002)
    for k, a in enumerate(x["anos"]):
        # Os tipos somam a classe e os concelhos somam o país
        for c in range(9):
            assert sum(v for t, v in x["detalhe"][a].items() if t.startswith(f"{c + 1}.")) == pytest.approx(x["total"][a][c], abs=40)
            assert sum(m[i][k][c] for m in CONC["concelhos"]) == pytest.approx(x["total"][a][c], abs=150)
    # A matriz do que mudou: as linhas são a primeira edição e as colunas a última
    m = x["mudou"]
    for c in range(9):
        assert sum(m[c]) == pytest.approx(x["total"][x["anos"][0]][c], abs=10) and sum(l[c] for l in m) == pytest.approx(x["total"][x["anos"][-1]][c], abs=10)


def test_solo_todos_os_concelhos_do_continente_com_imagem():
    assert len(CONC["concelhos"]) == 278
    for c in CONC["concelhos"]:
        assert c[1].startswith("M") and c[2][2] > 0 and c[2][3] > 0
        assert sum(c[4][-1]) == pytest.approx(c[3], rel=0.005), c[0]
        for s in ("s1", "s2"):
            assert (RAIZ / "web" / "public" / "solo" / "c" / f"{c[0]}-{s}.png").exists()
    for s, x in SOLO["series"].items():
        assert all((RAIZ / "web" / "public" / "solo" / f"{s}-{a}.png").exists() for a in x["anos"])
