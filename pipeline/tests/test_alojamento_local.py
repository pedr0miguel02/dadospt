from datetime import datetime, timezone

import pytest

from pipeline import alojamento_local as al

CABECALHO = "﻿X,Y,OBJECTID,NrRNAL,Denominacao,DataRegisto,DataAberturaPublico,Modalidade,NrUtentes,Endereco,CodigoPostal,LOCALIDADE,LatLong,FiabilidadeGeo,DTMNFR,Freguesia,Concelho,Distrito,NUTSIII,NUTSII,ERT,SeloCleanSafe\n"


def linha(data, mod, ut, freg, nome_freg, concelho):
    return f'1,2,3,4,Casa da Maria Silva,{data} 10:00:00+00,{data},{mod},{ut},Rua X 1,1000-001,Lugar,"38,7 ; -9,1",Fiavel,{freg},{nome_freg},{concelho},Lisboa,Grande Lisboa,Grande Lisboa,ERT,Não\n'


@pytest.fixture
def minimo(monkeypatch):
    monkeypatch.setattr(al, "MINIMO", 1)


def test_recusa_poucos_concelhos(minimo):
    texto = CABECALHO + linha("2026/12/01", "Apartamento", 4, "110601", "Misericórdia", "Lisboa")
    with pytest.raises(al.RegistoInvalido):
        al.agregar(texto)


def test_contagens(minimo):
    linhas = [linha("2026/12/01", "Apartamento", 4, f"{c:04d}01", "Freguesia", f"Concelho {c}") for c in range(1, 260)]
    linhas += [linha("2019/05/02", "Moradia", 8, "000101", "Freguesia", "Concelho 1"), linha("2005/01/02", "EstabelecimentoHospedagemHostel", 30, "000101", "Freguesia", "Concelho 1")]
    d = al.agregar(CABECALHO + "".join(linhas), datetime(2026, 12, 13, tzinfo=timezone.utc))
    assert d["total"] == 261 and d["utentes"] == 259 * 4 + 8 + 30
    assert d["concelhos"]["0001"] == {"nome": "Concelho 1", "n": 3, "utentes": 42, "mod": {"Apartamento": 1, "Moradia": 1, "Hostel": 1}}
    assert {m["nome"] for m in d["modalidades"]} == {"Apartamento", "Moradia", "Hostel"}
    assert d["por_ano"][0] == {"ano": "antes de 2008", "n": 1}
    assert {"ano": "2026", "n": 259} in d["por_ano"]
    assert d["por_mes"] == [{"mes": "2026-12", "n": 259}]
    assert d["ultimo_registo"] == "2026-12-01"
    # Nada de nomes, moradas ou coordenadas
    texto = str(d)
    assert "Maria" not in texto and "Rua X" not in texto and "38,7" not in texto


def test_recusa_colunas_diferentes(minimo):
    with pytest.raises(al.RegistoInvalido):
        al.agregar("a,b,c\n1,2,3\n")
