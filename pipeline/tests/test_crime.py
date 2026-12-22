import json
from pathlib import Path

import pytest

from pipeline import crime
from pipeline.ine_dados import INE, municipio, numero

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "crime.json"


def test_codigo_do_concelho_com_e_sem_letras():
    assert municipio({"geocod": "1111603"}) == "1603" and municipio({"geocod": "11A1304"}) == "1304"
    assert municipio({"geocod": "PT"}) is None and municipio({"geocod": "11A"}) is None


def test_valores_escondidos_ficam_em_falta():
    assert numero({"valor": "49.9"}) == 49.9
    assert numero({"ind_string": "x"}) is None and numero({"valor": ""}) is None


class Resposta:
    def __init__(self, texto):
        self.texto = texto


def test_o_ine_responde_vazio_e_tenta_se_outra_vez(monkeypatch):
    monkeypatch.setattr("pipeline.ine_dados.time.sleep", lambda s: None)
    respostas = ["", json.dumps([{"Dados": {"2025": [{"geocod": "PT", "valor": "1"}]}}])]

    class Http:
        def obter(self, url, params=None, tamanho_maximo=None):
            return Resposta(respostas.pop(0))

    assert INE(Http()).ler("0000001", 2025)["2025"][0]["valor"] == "1"

    class Avariado:
        def obter(self, url, params=None, tamanho_maximo=None):
            return Resposta(json.dumps([{"Sucesso": {"Falso": "erro"}}]))

    with pytest.raises(ValueError, match="0000001"):
        INE(Avariado()).ler("0000001")


def test_os_dados_guardados_batem_certo():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    crime.conferir(d)
    u = d["porAno"]["2025"]
    # A soma dos concelhos fica abaixo do total: há crimes sem concelho e valores que o INE esconde
    soma = sum(l[0] or 0 for l in u["concelhos"].values())
    assert 0.9 * u["pais"]["total"] < soma <= u["pais"]["total"]
