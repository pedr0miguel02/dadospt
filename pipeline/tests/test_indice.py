from datetime import date

import pytest

from pipeline import indice


def test_le_o_indice_do_eurostat():
    cab = '"title"\t"code"\t"type"\t"last update of data"\t"last table structure change"\t"data start"\t"data end"\t"values"\n'
    pasta = '"Database by themes"\t"data"\t"folder"\t" "\t" "\t" "\t" "\t\n'
    linhas = "".join(f'"  T{i}"\t"ds_{i}"\t"dataset"\t"0{1 + i % 9}.12.2026"\t"05.11.2026"\t"2000"\t"2026"\t10\n' for i in range(1200))
    repetido = '"  Outra pasta"\t"DS_5"\t"dataset"\t"01.11.2026"\t"05.11.2026"\t"2000"\t"2026"\t10\n'
    r = indice.ler_toc_eurostat(cab + pasta + linhas + repetido)
    assert r["ds_1"] == date(2026, 12, 2)
    assert r["ds_5"] == date(2026, 12, 6)  # fica a data mais recente
    assert "data" not in r


def test_indice_do_eurostat_incompleto_e_recusado():
    cab = '"title"\t"code"\t"type"\t"last update of data"\n'
    with pytest.raises(ValueError):
        indice.ler_toc_eurostat(cab + '"x"\t"a"\t"dataset"\t"01.12.2026"\n')


def test_le_os_metadados_do_bpstat():
    r = indice.ler_series_bpstat('[{"id": 123, "obs_updated_at": "2026-11-16T17:00:00Z"}, {"id": 5}]')
    assert r["123"].isoformat() == "2026-11-16T17:00:00+00:00"
    assert "5" not in r
