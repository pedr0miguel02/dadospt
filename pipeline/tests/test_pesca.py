from pipeline import orcas, pesca


def _l(g, nome, c, n, v):
    return {"geocod": g, "geodsg": nome, "dim_3": c, "dim_3_t": n, "valor": v}


def test_desembarques_junta_regioes_especies_e_portos():
    linhas = [_l("1", "Continente", "T", "Total", "90"), _l("2", "Açores", "T", "Total", "10"), _l("PT", "Portugal", "B35", "Sardinha", "60"), _l("PT", "Portugal", "B", "Peixes marinhos", "60")]
    linhas += [_l(f"N{i:02}", f"Porto {i}", "T", "Total", "5") for i in range(16)] + [_l("N03", "Porto 3", "B35", "Sardinha", "4")]
    d = pesca.desembarques({"2001": [_l("1", "Continente", "T", "Total", "80")], "2002": linhas}, {"2001": [], "2002": [_l("PT", "Portugal", "B35", "Sardinha", "77")]})
    assert d["regioes"]["continente"]["t"] == [80, 90] and d["regioes"]["acores"]["t"] == [0, 10]
    assert d["anosEspecies"] == [2002] and d["anosPortos"] == [2002]
    assert [(s["n"], s["t"], s["e"]) for s in d["especies"]] == [("Sardinha", [60], [77])]  # os grupos («Peixes marinhos») não contam
    assert next(p for p in d["portos"] if p["n"] == "Porto 3")["esp"] == [["B35", 4, 0]]


def test_por_zona_usa_o_maior_entre_a_zona_e_as_partes():
    o = {("PIL", "27_9", "2022"): 5, ("PIL", "27_9_A", "2022"): 8, ("COD", "27", "2022"): 3, ("F00", "27", "2022"): 999}
    z = pesca.por_zona(o)
    assert z["27_9"]["2022"] == 8 and z["27"]["2022"] == 11


def test_orcas_sem_repetidos_e_so_perto_de_portugal():
    def f(a, c, s="Animais Marinhos - Interação"):
        return {"properties": {"anav": a, "start_date": "2024-05-19T14:14:00Z", "subcategory": s}, "geometry": {"coordinates": c}}
    d = orcas.avisos([{"features": [f("1", [-9, 38]), f("1", [-9, 38]), f("2", [[-9, 37], [-8, 38]], "Animais Marinhos - Avistamento"), f("3", [10, 50])]}])
    assert d == [["2024-05-19", -9, 38, 1], ["2024-05-19", -8.5, 37.5, 0]]
