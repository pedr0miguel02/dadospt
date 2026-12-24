from pipeline import areas_protegidas as a

ANTES = {"fogos": 2025, "areas": {"PNPG": 69595, "RNB": 9541}}


def test_le_as_siglas_e_o_ultimo_ano_de_fogos():
    registo = {"features": [{"properties": {"sigla": "PNPG", "area_ha": 69594.6}}, {"properties": {"sigla": None, "area_ha": 3}}]}
    assert a.siglas(registo) == {"PNPG": 69595}
    assert a.ultimo_ano("<Name>BDG:ardida_1975_1989</Name><Name>BDG:ardida_2024</Name><Name>BDG:ardida_2025</Name>") == 2025
    assert a.ultimo_ano("") is None


def test_sem_mudancas_nao_ha_novidades():
    assert a.diferencas(ANTES, {"PNPG": 69597, "RNB": 9541}, 2025) == []


def test_diz_o_que_mudou():
    n = a.diferencas(ANTES, {"PNPG": 72000, "PNX": 10}, 2026)
    assert n == ["área nova: PNX", "saiu do registo: RNB", "mudou de limites: PNPG, de 69595 para 72000 hectares", "já há áreas ardidas de 2026"]
