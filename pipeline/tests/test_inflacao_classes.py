import pytest

from pipeline import inflacao_classes as m


def jsonstat(eixos: dict[str, list[str]], valores: dict[tuple, float]) -> dict:
    ids = list(eixos)
    tam = [len(v) for v in eixos.values()]
    out = {}
    for chave, v in valores.items():
        i = 0
        for k, cat in zip(ids, chave):
            i = i * len(eixos[k]) + eixos[k].index(cat)
        out[str(i)] = v
    return {"id": ids, "size": tam, "dimension": {k: {"category": {"index": {c: n for n, c in enumerate(v)}}} for k, v in eixos.items()}, "value": out}


def dados(com_ultimo_mes_completo=False):
    meses = ["2026-09", "2026-10", "2026-11"]
    eixos = {"freq": ["M"], "unit": ["RCH_A"], "coicop18": m.CODIGOS, "geo": ["PT"], "time": meses}
    vals = {}
    for k, c in enumerate(m.CODIGOS):
        for mes in meses:
            if mes == "2026-11" and c != "TOTAL" and not com_ultimo_mes_completo:
                continue  # a estimativa rápida só tem o total
            vals[("M", "RCH_A", c, "PT", mes)] = 1.0 + k / 10
    taxas = jsonstat(eixos, vals)
    eixos_p = {"freq": ["A"], "coicop18": m.CODIGOS, "statinfo": ["IW"], "geo": ["PT"], "time": ["2025", "2026"]}
    vp = {("A", "TOTAL", "IW", "PT", a): 1000.0 for a in ("2025", "2026")}
    for c, _ in m.CLASSES:
        for a in ("2025", "2026"):
            vp[("A", c, "IW", "PT", a)] = 1000 / 13
    return taxas, jsonstat(eixos_p, vp)


def test_usa_o_ultimo_mes_com_todas_as_classes():
    r = m.ler(*dados())
    assert r["mes"] == "2026-10" and r["ano_pesos"] == "2026"
    assert len(r["classes"]) == 13
    assert r["classes"][0]["codigo"] == "CP01" and r["classes"][0]["taxa"] == pytest.approx(1.1)
    assert sum(c["peso"] for c in r["classes"]) == pytest.approx(1000)
    assert list(r["total_serie"]) == ["2026-09", "2026-10"]


def test_mes_completo_mais_recente():
    assert m.ler(*dados(com_ultimo_mes_completo=True))["mes"] == "2026-11"


def test_recusa_pesos_que_nao_somam_mil():
    taxas, pesos = dados()
    for k in list(pesos["value"])[:30]:
        pesos["value"][k] = 1.0
    with pytest.raises(m.DadosIncompletos):
        m.ler(taxas, pesos)
