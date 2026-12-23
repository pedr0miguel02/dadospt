from pipeline.poluentes_ar import COM_META, FORA, METAS, UE, grupo, valores


def test_grupos():
    assert grupo("1A3B1") == "carros" and grupo("1A3B4") == "carros"
    assert grupo("1A3B3") == "camioes" and grupo("1A3B6") == "desgaste"
    assert grupo("3DA2A") == "animais" and grupo("3DA1") == "campos"
    assert grupo("1A4B1") == "casas" and grupo("1A4C2") == "campos" and grupo("1A4A1") == "outros"
    assert grupo("2D3D") == "tintas" and grupo("2A1") == "fabricas" and grupo("5C2") == "residuos"
    assert all(grupo(c) is None for c in (*FORA.values(), "_TOT_NAT", "_TOT_NAT_C", "6B", "11A"))


def test_metas_dos_27_paises():
    assert set(METAS) == set(UE) and len(UE) == 27
    assert all(len(m) == 2 * len(COM_META) and all(m[i] <= m[i + 1] for i in range(0, 10, 2)) for m in METAS.values())
    assert METAS["PT"] == (63, 83, 36, 63, 18, 38, 7, 15, 15, 53)


def test_json_stat():
    d = {"id": ["airpol", "src_nfr", "geo", "time"], "size": [1, 2, 1, 2], "value": {"0": 5, "3": 7},
         "dimension": {"airpol": {"category": {"index": {"SOX": 0}}}, "src_nfr": {"category": {"index": {"NFR1A1A": 0, "NFR_TOT_NAT": 1}}},
                       "geo": {"category": {"index": {"PT": 0}}}, "time": {"category": {"index": {"2023": 0, "2024": 1}}}}}
    assert valores(d) == {("SOX", "1A1A", "PT"): {2023: 5}, ("SOX", "_TOT_NAT", "PT"): {2024: 7}}
