"""Empresas do Estado, greves, rendimentos, casamentos, bombeiros, hábitos de saúde e cultura: a leitura das fontes e os dados guardados."""

import json
from pathlib import Path

import pytest

from pipeline import bombeiros, casamentos, cultura, empresas_estado, greves, habitos_saude, rendimentos
from pipeline.ine_dados import Pasta, quadro

RAIZ = Path(__file__).resolve().parents[2]


def dados(modulo):
    return json.loads(modulo.SAIDA.read_text(encoding="utf-8"))


@pytest.mark.parametrize("modulo", [empresas_estado, greves, rendimentos, casamentos, bombeiros, habitos_saude, cultura], ids=lambda m: m.__name__.split(".")[-1])
def test_os_dados_guardados_passam_na_conferencia(modulo):
    modulo.conferir(dados(modulo))


def test_quadro_do_ine_junta_as_categorias_e_deixa_o_confidencial_sem_valor(tmp_path):
    linhas = [
        {"geocod": "PT", "dim_3": "T", "valor": "12.5"}, {"geocod": "1111106", "dim_3": "1", "valor": "3"}, {"geocod": "1111106", "dim_3": "2", "valor": "", "sinal_conv": "…"}]
    (tmp_path / "ine-0000001.json").write_text(json.dumps([{"Dados": {"2024": linhas}}]), encoding="utf-8")
    assert quadro(Pasta(tmp_path), "0000001") == {"2024": {("PT", "T"): 12.5, ("1106", "1"): 3.0, ("1106", "2"): None}}


# ---- Empresas do Estado ----

def test_numeros_escritos_em_texto():
    assert empresas_estado.numero("17 987 150 €") == 17987150
    assert empresas_estado.numero(12) == 12
    assert empresas_estado.numero(None) is None


def test_catalogo_das_empresas():
    c = json.loads(empresas_estado.CATALOGO.read_text(encoding="utf-8"))
    ids = [e["id"] for e in c["empresas"]]
    setores = {s[0] for s in c["setores"]} if isinstance(c["setores"], list) else set(c["setores"])
    assert len(ids) == len(set(ids))
    assert {e["setor"] for e in c["empresas"]} <= setores
    assert all(e["faz"].endswith(".") for e in c["empresas"])


def test_as_contas_de_cada_empresa_fecham():
    d = dados(empresas_estado)
    for e in d["empresas"]:
        v = e["v"]
        for i, ano in enumerate(d["anos"]):
            if None not in (v["ativo"][i], v["cp"][i], v["pas"][i]):
                assert abs(v["ativo"][i] - v["cp"][i] - v["pas"][i]) <= max(5, abs(v["ativo"][i]) * 0.005), (e["id"], ano)
    # Não há duas empresas com as mesmas contas (cópias que a fonte já publicou por engano)
    contas = [(e["v"]["vn"][i], e["v"]["pes"][i], e["v"]["ativo"][i]) for e in d["empresas"] for i in range(len(d["anos"])) if e["v"]["vn"][i] and e["v"]["pes"][i] and e["v"]["ativo"][i]]
    assert len(contas) == len(set(contas))


# ---- Greves ----

def _mes(avisos, acumulado, minimos=0, minimos_ac=0):
    t = lambda a, m: {"avisos": a, "see": 0, "fora": a, "minimos": m, "despachos": 0, "ces": 0, "acordos": m}  # noqa: E731
    return {"homologo": None, "mes": t(avisos, minimos), "acumulado": t(acumulado, minimos_ac)}


def test_o_valor_do_mes_e_a_diferenca_dos_acumulados():
    r = greves.juntar_meses({"2026-01": _mes(10, 10), "2026-02": _mes(5, 15), "2026-03": _mes(7, 23)})
    assert [r[m]["avisos"] for m in sorted(r)] == [10, 5, 8]


def test_janeiro_que_nao_bate_com_fevereiro_corrige_se_pelo_acumulado():
    r = greves.juntar_meses({"2025-01": _mes(40, 40), "2025-02": _mes(5, 60), "2025-03": _mes(1, 61)})
    assert [r[m]["avisos"] for m in sorted(r)] == [55, 5, 1]


def test_acumulado_revisto_em_baixa_usa_o_valor_do_proprio_mes():
    r = greves.juntar_meses({"2026-04": _mes(9, 90), "2026-05": _mes(12, 80)} | {f"2026-0{i}": _mes(27, 27 * i) for i in (1, 2, 3)})
    assert r["2026-05"]["avisos"] == 12


def test_os_meses_somam_o_ano():
    d = dados(greves)
    for a in d["anos"]:
        meses = [m for m in d["meses"] if m["m"].startswith(str(a["ano"]))]
        if len(meses) == 12:
            assert abs(sum(m["avisos"] for m in meses) - a["avisos"]) <= 3, a["ano"]
        if a.get("minimos") is not None:
            assert a["despachos"] + a["ces"] + a["acordos"] == a["minimos"], a["ano"]


# ---- INE ----

def test_rendimentos_por_ordem():
    d = dados(rendimentos)
    assert len(d["concelhos"]) == 308
    for c, q in d["quintis"].items():
        l = [x for x in q if x is not None]
        assert l == sorted(l), c
    for c, v in d["concelhos"].items():
        for m, n in zip(v["med"], v["liq"], strict=True):
            assert m is None or n is None or n <= m, c


def test_casamentos_as_partes_somam_o_total():
    d = dados(casamentos)
    t = sum(d["meses"][str(d["ano"])])
    i = d["mesmoSexo"]["anos"].index(d["ano"])
    oposto = t - d["mesmoSexo"]["h"][i] - d["mesmoSexo"]["m"][i]
    k = d["forma"]["anos"].index(d["ano"])
    assert t == d["mesmoSexo"]["total"][i]
    assert sum(d["regime"].values()) == oposto == sum(d["idades"]["h"]) == sum(d["antes"]["m"].values())
    assert d["forma"]["civil"][k] + d["forma"]["catolica"][k] + d["forma"]["outra"][k] == oposto


def test_bombeiros_as_partes_somam_o_total():
    d = dados(bombeiros)
    p, u = d["perfil"], d["bombeiros"][-1]
    assert p["homens"][-1] + p["mulheres"][-1] == u == p["profissionais"][-1] + p["voluntarios"][-1]
    s = d["servicos"]
    assert sum(s[c][-1] for c in ("florestais", "incendios", "prehospitalar", "acidentes", "infraestruturas", "conflitos", "industriais", "outros", "outros2")) == s["total"][-1]


def test_cultura_modalidades_somam_os_espectadores():
    e = dados(cultura)["espetaculos"]
    principais = [m for m in e["modalidades"] if len(m["id"]) == 1 or m["id"] == "10"]
    assert abs(sum(m["espectadores"][-1] or 0 for m in principais) - e["total"]["espectadores"][-1]) <= 5
