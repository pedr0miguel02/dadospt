"""Finanças das câmaras (pipeline/financas_locais.py): leitura das linhas dos PDF da DGAL.

As linhas abaixo têm a disposição do texto dos PDF da DGAL; os valores são FICTÍCIOS.
"""

from __future__ import annotations

from pipeline import financas_locais as f

M = f.Municipios()


def test_nomes_e_homonimos():
    assert M.codigo("LAGOA (ALGARVE)", "FARO") == "0806"
    assert M.codigo("LAGOA (SÃO MIGUEL)") == "4201"
    assert M.codigo("CALHETA (MADEIRA)") == "3101"
    assert M.codigo("CALHETA (SÃO JORGE)", "R. A. AÇORES") == "4501"
    assert M.codigo("SANTA MARIA DA FEIRA", "AVEIRO") == "0109"
    assert M.codigo("CONCELHO QUE NÃO EXISTE") is None


def test_ler_divida():
    linhas = [
        "Distrito/RA                Município             (Art.º 52.º, n.º 1 da",
        "                                   (1)                 (2)              (3)          (4)            (5)=(2)-(3)-(4)",
        "SANTARÉM               ABRANTES                     54 131 205              2 768 186           140 588            0         2 627 598",
        "FARO                   LAGOA (ALGARVE)              33.000.000              1.000.000           100.000       50.000           850.000",
        "R. A. AÇORES           CALHETA (SÃO JORGE)           7 120 522              1 442 489         1 356 797            0            85 692",
        "LISBOA                 LISBOA                              n.d.                 n.d.              n.d.         n.d.              n.d.",
    ]
    r = f.ler_divida(linhas, M)
    assert r["1401"] == {"limite": 54131205, "total": 2768186, "relevante": 2627598}
    assert r["0806"]["relevante"] == 850000 and r["4501"]["total"] == 1442489
    assert "1106" not in r


def test_ler_pmp_e_juntar():
    linhas = [
        "LISTA DOS MUNICÍPIOS COM PRAZO MÉDIO DE PAGAMENTO SUPERIOR A 60 DIAS",
        "   MUNICÍPIO              30/09/2025     31/12/2025     31/03/2026     30/06/2026     30/09/2026",
        " ALJUSTREL                   53             59             70             73             78",
        " CALHETA (SÃO JORGE)          1              2              -              2              2",
        "Universo em análise: 283 municípios com informação validada no SISAL.",
    ]
    r = f.ler_pmp(linhas, M)
    assert r["datas"][0] == "2025-09-30" and r["limiar"] == 60 and r["universo"] == 283
    assert r["valores"]["0201"] == [53, 59, 70, 73, 78] and r["valores"]["4501"] == [1, 2, None, 2, 2]
    serie = {"datas": ["2025-06-30", "2025-09-30"], "municipios": {"0201": [40, 50]}}
    s = f.juntar_pmp(serie, r)
    assert s["datas"][:3] == ["2025-06-30", "2025-09-30", "2025-12-31"]
    assert s["municipios"]["0201"][:3] == [40, 53, 59]  # a lista nova substitui o valor de setembro
