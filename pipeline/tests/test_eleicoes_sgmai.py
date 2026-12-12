"""Leitura dos ficheiros antigos da SGMAI (resultados eleitorais de 1975 a 1999)."""

from pipeline.eleicoes import sgmai


def _linha_87(cod: str, nome: str, msg: str, ins: int, vot: int, bra: int, nul: int, listas: list[tuple[str, int, int]]) -> str:
    l = f"{cod}{nome:<30}{msg}{'019':>3}{'206 ':>4}{'0  ':>3}{ins:<7}{vot:<7}{bra:<7}{nul:<7}"
    for s, v, m in listas:
        l += f"{s:<9}{v:<7}{m:<3}"
    return l


def test_texto_87_le_contagens_e_listas():
    l = _linha_87("010000", "AVEIRO", "000", 479698, 356056, 3832, 4396, [("CDS", 73502, 0), ("PSD", 156554, 2)])
    (cod, nivel, nome, r), = sgmai._texto_87([l])
    assert (cod, nivel, nome) == ("010000", "D", "AVEIRO")
    assert (r["inscritos"], r["votantes"], r["brancos"], r["nulos"]) == (479698, 356056, 3832, 4396)
    assert r["votos"] == {"PSD": 156554, "CDS": 73502}
    assert r["mandatos"] == {"PSD": 2}


def test_texto_87_salta_linhas_sem_votacao():
    l = _linha_87("111600", "ODIVELAS", "500", 0, 0, 0, 0, [("PS", 0, 0)])
    assert sgmai._texto_87([l]) == []


def test_niveis_pelos_codigos():
    assert sgmai._nivel("230000") == "P"
    assert sgmai._nivel("010000") == "D"
    assert sgmai._nivel("190000") == "R"
    assert sgmai._nivel("010100") == "C"
    assert sgmai._nivel("010101") == "F"


def test_distritos_das_ilhas_passam_a_regioes():
    assert sgmai.distrito_site("190000") == "20"
    assert sgmai.distrito_site("210000") == "20"
    assert sgmai.distrito_site("220000") == "30"
    assert sgmai.distrito_site("110000") == "11"


def test_colunas_em_grupos_e_por_lista():
    cab = ["codigo", "div admin", "denominacao", "msg", "inscritos", "votantes", "%", "brancos", "%", "nulos", "%",
           "sigla 1", "votos 1", "%", "mand 1"]
    col = sgmai._colunas(cab)
    assert col["opcoes"] == [{"sigla": 11, "votos": 12, "mandatos": 14}]
    largo = ["cod_stape", "denominacao", "inscritos", "votantes", "perc_votan", "em_branco", "perc_branco", "nulos",
             "perc_nulos", "b.e.", "perc_vot", "cds-pp", "perc_vot", "mand"]
    col = sgmai._colunas(largo)
    assert col["colunas"] == [9, 11] and col["brancos"] == 5 and not col["candidatos"]


def test_siglas_como_nos_sitios():
    assert sgmai._sigla("PCP/PEV") == "PCP-PEV"
    assert sgmai._sigla("PCP - PEV") == "PCP-PEV"
    assert sgmai._sigla("GR.II") == "II"
    assert sgmai._candidato("OTELO SARAIVA DE CARVALHO") == "Otelo Saraiva de Carvalho"
