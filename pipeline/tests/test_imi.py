"""Taxas de IMI do Portal das Finanças (pipeline/imi.py).

As páginas abaixo são versões reduzidas das da AT, com a mesma estrutura; as taxas são FICTÍCIAS.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from pipeline import imi

DISTRITO_2025 = """
<p>Lista das taxas IMI por Município</p>
<table>
  <tr><th>Código</th><th>Município</th><th>Prédios urbanos avaliados</th><th>Prédios rústicos</th>
      <th>Taxa por freguesia</th><th>Dedução fixa por agregado</th></tr>
  <tr><td>0101</td><td>AGUEDA</td><td>0,35 %</td><td>0,8 %</td><td>-</td>
      <td><a href="external/matrizes/imi/consultaDeducao.action?anoConsulta=2025&amp;codigoMunicipio=0101">+Info</a></td></tr>
  <tr><td>0107</td><td>ESPINHO</td><td>-</td><td>-</td>
      <td><a href="/external/imi/consultaTaxasFreguesias.action?ano=2025&amp;municipio=0107">+Info</a></td><td>-</td></tr>
</table>
"""

DISTRITO_2004 = """
<p>Lista das taxas IMI por Município</p>
<table>
  <tr><th>Código</th><th>Município</th><th>Prédios urbanos</th><th>Prédios urbanos avaliados</th>
      <th>Prédios rústicos</th><th>Taxa por freguesia</th><th>Redução de taxa por agregado</th></tr>
  <tr><td>0101</td><td>AGUEDA</td><td>0,7 %</td><td>0,4 %</td><td>0,8 %</td><td>-</td><td>-</td></tr>
</table>
"""

DEDUCAO = """
<script>var existeDeducao = true;</script>
<table id="tabelaDeducoes">
  <tr><th>Dependentes</th><th>Dedução</th><th>Aplica</th></tr>
  <tr><td>1</td><td>30</td><td>Sim</td></tr>
  <tr><td>2</td><td>70</td><td>Sim</td></tr>
  <tr><td>3 ou mais</td><td>140</td><td>Sim</td></tr>
</table></td></tr></table>
"""

FREGUESIAS = """
<table><tr><td>Taxa Municipal por Freguesia</td></tr></table>
<table>
  <tr><th>Freguesia</th><th>Taxa Urbana</th><th>Taxa Rústica</th><th></th></tr>
  <tr><td>ANTA</td><td>0,37 %</td><td>0,8 %</td></tr>
  <tr><td>GUETIM</td><td>0,34 %</td><td>0,8 %</td></tr>
</table>
"""


def test_ler_distrito_recente():
    linhas = imi.ler_distrito(DISTRITO_2025)
    assert [l["codigo_at"] for l in linhas] == ["0101", "0107"]
    agueda, espinho = linhas
    assert agueda["taxa"] == 0.35 and agueda["rusticos"] == 0.8
    assert agueda["deducao_ligacao"].startswith("external/matrizes/imi/consultaDeducao.action")
    assert "&amp;" not in agueda["deducao_ligacao"]
    # Sem taxa geral: só há taxas por freguesia
    assert espinho["taxa"] is None and espinho["freguesias"] is True


def test_ler_distrito_antigo_usa_a_taxa_dos_avaliados():
    (agueda,) = imi.ler_distrito(DISTRITO_2004)
    assert agueda["taxa"] == 0.4
    # "Redução de taxa por agregado" (regime anterior) não é a dedução fixa atual
    assert agueda["deducao_ligacao"] is None


def test_ler_distrito_rejeita_taxa_ilegivel():
    with pytest.raises(ValueError):
        imi.ler_distrito(DISTRITO_2025.replace("0,35 %", "abc"))


def test_ler_deducao():
    assert imi.ler_deducao(DEDUCAO) == {"1": 30.0, "2": 70.0, "3": 140.0}
    assert imi.ler_deducao("<script>var existeDeducao = false;</script>") is None


def test_ler_freguesias():
    assert imi.ler_freguesias(FREGUESIAS) == {"ANTA": 0.37, "GUETIM": 0.34}


def test_nomes_das_freguesias_sem_acentos_na_at():
    f = imi._Freguesias()
    f.por_concelho = {"0505": ["Proença-a-Velha", "São Miguel de Acha", "Toulões"]}
    assert f.nome("0505", "PROEN?A-A-VELHA") == "Proença-a-Velha"
    assert f.nome("0505", "S. MIGUEL DE ACHA") == "São Miguel de Acha"
    assert f.nome("0505", "OUTRA") == "OUTRA"


def test_nomes_homonimos_e_grafias_da_at():
    n = imi._Nomes()
    assert n.codigo("CALHETA (AÇORES)", "19") == "4501"
    assert n.codigo("CALHETA", "22") == "3101"
    assert n.codigo("VILA PRAIA DA VITORIA", "19") == "4302"
    assert n.codigo("AGUEDA", "01") == "0101"
    with pytest.raises(ValueError):
        n.codigo("NENHURES", "01")


def test_recolher_respeita_o_intervalo(tmp_path, monkeypatch):
    saida = tmp_path / "taxas.json"
    saida.write_text(json.dumps({"ultima_verificacao": "2026-12-08T10:00:00Z", "anos": {}}), encoding="utf-8")
    monkeypatch.setattr(imi, "SAIDA", saida)

    class Falha:
        def obter(self, url):
            raise AssertionError("não devia perguntar à fonte")

    agora = datetime(2026, 12, 8, 20, 0, tzinfo=timezone.utc)
    assert imi.recolher(cliente=Falha(), agora=agora) is False


def test_recolher_le_os_anos_e_os_detalhes(tmp_path, monkeypatch):
    saida = tmp_path / "taxas.json"
    monkeypatch.setattr(imi, "SAIDA", saida)
    monkeypatch.setattr(imi, "PRIMEIRO_ANO", 2025)
    monkeypatch.setattr(imi, "DISTRITOS_AT", {"01": "AVEIRO"})

    class Freguesias:
        def nome(self, concelho, nome_at):
            return {"ANTA": "Anta"}.get(nome_at, nome_at)

    monkeypatch.setattr(imi, "_Freguesias", Freguesias)
    pedidos: list[str] = []

    class Cliente:
        def obter(self, url):
            pedidos.append(url)
            if "consultaDeducao" in url:
                return SimpleNamespace(texto=DEDUCAO)
            if "consultaTaxasFreguesias" in url:
                return SimpleNamespace(texto=FREGUESIAS)
            if "ano=2025" in url:
                return SimpleNamespace(texto=DISTRITO_2025)
            return SimpleNamespace(texto="<p>Não existem taxas para o ano escolhido</p>")

    agora = datetime(2026, 12, 8, 20, 0, tzinfo=timezone.utc)
    assert imi.recolher(cliente=Cliente(), agora=agora) is True
    dados = json.loads(saida.read_text(encoding="utf-8"))
    assert list(dados["anos"]) == ["2025"]
    assert dados["anos"]["2025"]["0101"] == {"taxa": 0.35, "rusticos": 0.8, "deducao": {"1": 30.0, "2": 70.0, "3": 140.0}}
    assert dados["anos"]["2025"]["0107"] == {"taxa": None, "freguesias": {"Anta": 0.37, "GUETIM": 0.34}}
    assert dados["detalhes_em"] == {"2025": "2026-12-08T20:00:00Z"}

    # No dia seguinte: só as páginas dos distritos (os detalhes repetem-se uma vez por semana)
    pedidos.clear()
    assert imi.recolher(cliente=Cliente(), agora=datetime(2026, 12, 9, 20, 0, tzinfo=timezone.utc)) is False
    assert pedidos and not any("consultaDeducao" in p or "consultaTaxasFreguesias" in p for p in pedidos)
