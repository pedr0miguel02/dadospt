"""As contas dos partidos (data/temas/contas-partidos.json) foram passadas dos PDF que cada partido entrega. Aqui conferem-se as somas que os
documentos têm de respeitar e alguns totais lidos na imagem do documento. As regras estão em docs/contas-dos-partidos.md."""

import json
import re
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[2]
D = json.loads((RAIZ / "data" / "temas" / "contas-partidos.json").read_text(encoding="utf-8"))
P = {p["id"]: p for p in D["partidos"]}
CONTAS = [(p["id"], a, c) for p in D["partidos"] for a, c in p["contas"].items()]
ORIGENS = {"estado", "campanhaEstado", "filiados", "eleitos", "donativos", "angariacao", "campanhaOutros", "transferencias", "vendas", "outros", "conjunto"}
GASTOS = {"pessoal", "servicos", "campanhas", "depreciacoes", "juros", "outros"}


def test_as_parcelas_somam_os_totais_e_o_resultado():
    for i, a, c in CONTAS:
        assert set(c["r"]) <= ORIGENS and set(c["g"]) <= GASTOS, (i, a)
        assert abs(sum(c["r"].values()) - c["R"]) <= 4 and abs(sum(c["g"].values()) - c["G"]) <= 4, (i, a)
        assert abs(c["R"] - c["G"] - c["res"]) <= 3 or "nota" in c, (i, a)


def test_o_ativo_e_a_soma_dos_fundos_e_do_passivo():
    for i, a, c in CONTAS:
        if c["bl"]:
            ativo, fundos, passivo, emprestimos = c["bl"]
            assert abs(ativo - fundos - passivo) <= 4 or "nota" in c, (i, a)
            assert 0 <= emprestimos <= passivo + 1, (i, a)


def test_cada_conta_tem_o_seu_documento_e_cada_falta_o_seu_aviso():
    for i, a, c in CONTAS:
        assert re.fullmatch(r"file/[^\s\"<>]+\?src=1&mid=\d+&bid=\d+", c["doc"]), (i, a, c["doc"])
        entregou = P[i]["entrega"].get(a, ["n"])[0] == "s"
        assert entregou != bool(c.get("prox")), (i, a)
        if c.get("prox"):
            assert "não entregou" in c["nota"] or "não tem contas publicadas" in c["nota"], (i, a)
    for p in D["partidos"]:
        for a, e in p["entrega"].items():
            assert e[0] in "sn" and int(a) in D["anos"]
            if e[0] == "s":
                assert a in p["contas"], (p["id"], a)
                assert len(e) < 2 or e[1] is None or e[1] > f"{int(a) + 1}-05-31", (p["id"], a)


def test_todos_os_anos_e_todos_os_partidos():
    assert D["anos"] == list(range(2015, D["anos"][-1] + 1)) and len(D["partidos"]) >= 31
    assert all(re.fullmatch(r"[a-z]+", p["id"]) and p["sigla"] and p["nome"] for p in D["partidos"])


@pytest.mark.parametrize(("quem", "ano", "campo", "valor"), [
    ("psd", "2025", "R", 12_773_099), ("ps", "2024", "res", -984_075), ("ch", "2025", "R", 15_597_218), ("ch", "2021", "res", 149_012), ("pcp", "2024", "res", 690_717),
    ("pcp", "2022", "res", -49_761), ("il", "2024", "res", -34_539), ("be", "2022", "res", -302_520), ("cds", "2025", "res", -284_695), ("jpp", "2024", "res", 119_477),
    ("pan", "2019", "res", 71_463), ("ps", "2017", "res", 723_463), ("ppm", "2019", "res", 13_348),
])
def test_valores_lidos_nos_documentos(quem, ano, campo, valor):
    assert P[quem]["contas"][ano][campo] == valor
