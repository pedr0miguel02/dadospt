import json

import pytest

from pipeline import catalogo_ine
from pipeline.catalogo_ine import CatalogoInvalido, gravar, ler


def _indicador(codigo, titulo="Taxa de desemprego (%)", descricao=None, tema="Mercado de trabalho", sub="Desemprego"):
    descricao = descricao if descricao is not None else f"{titulo} por Sexo e Grupo etário; Trimestral - INE, Inquérito ao emprego"
    return f"""
  <indicator id="{codigo}">
    <theme><![CDATA[{tema}]]></theme>
    <subtheme><![CDATA[{sub}]]></subtheme>
    <title><![CDATA[{titulo}]]></title>
    <varcd><![CDATA[{codigo}]]></varcd>
    <description><![CDATA[{descricao}]]></description>
    <geo_lastlevel><![CDATA[NUTS II]]></geo_lastlevel>
    <source><![CDATA[INE, Inquérito ao emprego]]></source>
    <dates>
      <last_period_available><![CDATA[S5A20263]]></last_period_available>
      <last_update><![CDATA[05-11-2026]]></last_update>
    </dates>
    <periodicity><![CDATA[ Trimestral]]></periodicity>
  </indicator>"""


def _xml(n=3, extra=""):
    corpo = "".join(_indicador(f"{i:07d}") for i in range(1, n + 1))
    return f"""

<catalog>
  <extraction_date><![CDATA[Tuesday, 01 December 2026, 02:03:23.480 PM]]></extraction_date>
  {corpo}{extra}
</catalog>"""


@pytest.fixture(autouse=True)
def _poucos(monkeypatch):
    monkeypatch.setattr(catalogo_ine, "MINIMO_INDICADORES", 2)


def test_le_o_catalogo_compacto():
    c = ler(_xml(extra=_indicador("0000099", titulo="Taxa de mortalidade por cancro (‰)", descricao="Taxa de mortalidade por cancro (‰); Anual - INE")))
    assert c["extraido_em"] == "2026-12-01T14:03:23"
    assert c["subtemas"] == [["Mercado de trabalho", "Desemprego"]]
    assert c["periodicidades"] == ["Trimestral"]
    assert c["niveis"] == ["NUTS II"]
    assert c["indicadores"][0] == ["0000001", "Taxa de desemprego (%)", 0, 0, 0, "S5A20263", "2026-11-05", 0, "Sexo e Grupo etário"]
    # Título com "por" lá dentro e sem outras dimensões: nada a escolher além do período e do território.
    assert c["indicadores"][-1][1] == "Taxa de mortalidade por cancro (‰)"
    assert c["indicadores"][-1][-1] == ""


def test_ignora_codigos_repetidos_ou_invalidos():
    c = ler(_xml(extra=_indicador("0000001") + _indicador("abc")))
    assert [x[0] for x in c["indicadores"]] == ["0000001", "0000002", "0000003"]


def test_recusa_resposta_cortada(monkeypatch):
    monkeypatch.setattr(catalogo_ine, "MINIMO_INDICADORES", 10)
    with pytest.raises(CatalogoInvalido):
        ler(_xml(3))


def test_so_grava_quando_muda(tmp_path):
    c = ler(_xml())
    assert gravar(tmp_path, c) is True
    assert json.loads((tmp_path / "ine-indicadores.json").read_text(encoding="utf-8")) == c
    # A hora da extração muda todas as semanas; sozinha não conta como mudança.
    assert gravar(tmp_path, {**c, "extraido_em": "2026-12-08T02:00:00"}) is False
    c["indicadores"][0][6] = "2026-12-07"
    assert gravar(tmp_path, c) is True


def test_ine_sem_resposta_nao_falha_a_execucao(monkeypatch, capsys):
    """Quando o INE não responde, fica o catálogo guardado e a execução termina sem erro, com um aviso."""
    from pipeline import __main__ as principal
    from pipeline.rede import FonteIndisponivel

    def sem_resposta(raiz, xml=None):
        raise FonteIndisponivel("https://www.ine.pt/ine/xml_indic.jsp: Server disconnected")

    monkeypatch.setattr(catalogo_ine, "atualizar", sem_resposta)
    monkeypatch.setattr("sys.argv", ["pipeline", "catalogo-ine"])
    assert principal.main() == 0
    assert "::warning::Catálogo do INE" in capsys.readouterr().out
