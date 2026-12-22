"""Os jovens e a casa: situação dos que vivem com os pais e famílias jovens donas da casa."""
import json

import pytest

from pipeline import jovens_casa as j


class _Resposta:
    def __init__(self, texto):
        self.texto = texto


class _Eurostat:
    """Doze anos, com uma situação em falta no último."""

    def obter(self, _url, params):
        anos = [str(a) for a in range(2012, 2024)]
        parte = {"EMP_FT": 60.0, "EMP_PT": 10.0, "UNE": 10.0, "EDUC": 12.0, "INAC_OTH": 8.0}[params["wstatus"]]
        valores = {str(i): parte for i in range(len(anos)) if not (params["wstatus"] == "UNE" and i == len(anos) - 1)}
        return _Resposta(json.dumps({"dimension": {"time": {"category": {"index": {a: i for i, a in enumerate(anos)}}}}, "value": valores}))


def test_so_ficam_os_anos_com_todas_as_situacoes():
    r = j.situacoes(_Eurostat())
    assert list(r["PT"])[-1] == "2022" and "2023" not in r["PT"]
    assert r["PT"]["2022"] == [60.0, 10.0, 10.0, 12.0, 8.0]


class _Grelha:
    def __init__(self, linhas):
        self.linhas = linhas


def _quadro(monkeypatch, linhas):
    import io
    import zipfile

    from pipeline import desemprego_registado

    monkeypatch.setattr(desemprego_registado, "_xlsx", lambda _c, aceitar: {"B3": _Grelha(linhas)} if aceitar("B3 HMR") else {})
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("quadros.xlsx", b"")
    return b.getvalue()


PAISES = ["AT", "BE", "CY", "DE", "ES", "FI", "FR", "GR", "IT", "LU", "MT", "NL", "PT", "SI", "SK"]


def test_le_a_linha_dos_16_aos_34_anos(monkeypatch):
    z = _quadro(monkeypatch, [[None, "euro\narea", *PAISES], ["Age of reference person"], ["16-34", 30.0, *[40.0] * 12, 38.46, 40.0, "M"]])
    r = j.donos(z)
    assert r["PT"] == 38.5 and r["EA"] == 30.0 and r["EL"] == 40.0
    assert "SK" not in r  # o BCE não publica o valor («M»)


def test_sem_portugal_a_recolha_para(monkeypatch):
    z = _quadro(monkeypatch, [[None, "euro area", *PAISES], ["16-34", 30.0, *[40.0] * 12, "M", 40.0, 40.0]])
    with pytest.raises(ValueError):
        j.donos(z)


def test_encontra_as_vagas_na_pagina_do_bce():
    class C:
        def obter(self, _u):
            return _Resposta('<a href="/home/pdf/research/hfcn/HFCS_Statistical_Tables_Wave_2010.zip?a1">x</a><a href="/home/pdf/research/hfcn/HFCS_Statistical_Tables_Wave_2023_July.zip">y</a>')

    v = j.vagas(C())
    assert sorted(v) == [2010, 2023] and v[2023].startswith("https://www.ecb.europa.eu/home/pdf/")
