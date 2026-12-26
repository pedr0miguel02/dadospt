"""Os óbitos de cada dia e os índices do frio e do calor."""

import json
from pathlib import Path

from pipeline import obitos as o

D = json.loads((Path(__file__).resolve().parents[2] / "data" / "temas" / "obitos.json").read_text(encoding="utf-8"))


def test_numeros_com_virgula_e_vazios():
    assert o.numero("0,45") == 0.45 and o.numero("") is None and o.numero(None) is None and o.numero("n.d.") is None


def test_os_dias_sem_valor_ficam_no_sitio():
    assert o.diaria({"2026-01-01": 300, "2026-01-04": 310}) == {"desde": "2026-01-01", "valores": [300, None, None, 310]}


def test_totais_dos_anos_sao_os_conhecidos():
    # O INE publicou 123 358 óbitos de residentes em 2020 e 124 802 em 2021; os certificados incluem os de não residentes
    v = {}
    from datetime import date, timedelta
    for i, x in enumerate(D["obitos"]["valores"]):
        a = (date.fromisoformat(D["obitos"]["desde"]) + timedelta(days=i)).year
        v[a] = v.get(a, 0) + (x or 0)
    assert abs(v[2020] / 123_358 - 1) < 0.02 and abs(v[2021] / 124_802 - 1) < 0.02


def test_indices_sem_negativos_e_so_na_epoca():
    for s in (*D["frio"].values(), D["calor"]):
        assert all(x is None or 0 <= x < 5 for x in s["valores"])
