"""Os endereços dos ficheiros de dados abertos da Assembleia, com a página que os lista a responder e a recusar."""
import json

import pytest

from pipeline import parlamento, parlamento_ficheiros as pf
from pipeline.rede import PedidoInvalido

INDICE = '<a title="Pasta XVI Legislatura" href="/p16">x</a><a title="Pasta XVII Legislatura" href="/p17">x</a>'
PASTA = """
<a href="https://app.parlamento.pt/webutils/docs/doc.xml?path=x&amp;fich=IniciativasXVII.xml&amp;Inline=true">xml</a>
<a href="https://app.parlamento.pt/webutils/docs/doc.txt?path=y&amp;fich=IniciativasXVII_json.txt&amp;Inline=true">json</a>
<a href="https://app.parlamento.pt/webutils/docs/doc.txt?path=a&amp;fich=OEPropostasAlteracao2026Or_json.txt&amp;Inline=true">2026</a>
<a href="https://app.parlamento.pt/webutils/docs/doc.txt?path=b&amp;fich=OEPropostasAlteracao2027Or_json.txt&amp;Inline=true">2027</a>
"""
URL = "https://app.parlamento.pt/webutils/docs/doc.txt?path=y&fich=IniciativasXVII_json.txt&Inline=true"


@pytest.fixture(autouse=True)
def guardados(tmp_path, monkeypatch):
    monkeypatch.setattr(pf, "GUARDADOS", tmp_path / "enderecos.json")
    return tmp_path / "enderecos.json"


def cliente(paginas):
    class C:
        def obter(self, url, **_):
            if url not in paginas:
                raise PedidoInvalido(f"HTTP 403 em {url}")
            return type("R", (), {"texto": paginas[url]})()
    return C()


def test_a_pagina_responde_e_o_endereco_fica_guardado(guardados):
    c = cliente({"indice": INDICE, "https://www.parlamento.pt/p17": PASTA})
    assert pf.ficheiro(c, "indice", "Iniciativas") == ("XVII", URL)
    assert json.loads(guardados.read_text(encoding="utf-8")) == {"IniciativasXVII_json.txt": URL}
    # Depois a página recusa: serve o que ficou guardado
    assert pf.ficheiro(cliente({}), "indice", "Iniciativas") == ("XVII", URL)


def test_varios_ficheiros_com_o_ano_no_nome():
    c = cliente({"indice": INDICE, "https://www.parlamento.pt/p17": PASTA})
    _, res = pf.ficheiros(c, "indice", r"OEPropostasAlteracao\d{4}Or_json\.txt")
    assert sorted(res) == ["OEPropostasAlteracao2026Or_json.txt", "OEPropostasAlteracao2027Or_json.txt"]


def test_guardado_de_duas_legislaturas_usa_a_mais_recente(guardados):
    guardados.write_text(json.dumps({"PeticoesXVI_json.txt": pf.SERVIDOR + "16", "PeticoesXVII_json.txt": pf.SERVIDOR + "17"}), encoding="utf-8")
    assert pf.ficheiro(cliente({}), "indice", "Peticoes") == ("XVII", pf.SERVIDOR + "17")


def test_sem_pagina_e_sem_guardado_falha():
    with pytest.raises(PedidoInvalido):
        pf.ficheiro(cliente({}), "indice", "Peticoes")


def test_endereco_fora_da_assembleia_e_recusado(guardados):
    fora = PASTA.replace("https://app.parlamento.pt/webutils/docs/doc.txt?path=y", "https://exemplo.pt/doc.txt?path=y")
    with pytest.raises(ValueError):
        pf.ficheiro(cliente({"indice": INDICE, "https://www.parlamento.pt/p17": fora}), "indice", "Iniciativas")
    guardados.write_text(json.dumps({"IniciativasXVII_json.txt": "https://exemplo.pt/x"}), encoding="utf-8")
    with pytest.raises(PedidoInvalido):
        pf.ficheiro(cliente({}), "indice", "Iniciativas")


def test_recolha_com_a_pagina_a_recusar(tmp_path, monkeypatch, guardados):
    guardados.write_text(json.dumps({"InformacaoBaseXVII_json.txt": pf.SERVIDOR + "b", "IniciativasXVII_json.txt": pf.SERVIDOR + "i"}), encoding="utf-8")
    monkeypatch.setattr(parlamento, "SAIDA", tmp_path / "legislatura.json")
    monkeypatch.setattr(parlamento, "atualizar_governo", lambda *a: None)
    vistos = {}

    def compor(base, ini):
        vistos.update(base=base, ini=ini)
        raise RuntimeError("chega")

    monkeypatch.setattr(parlamento, "compor", compor)
    with pytest.raises(RuntimeError, match="chega"):
        parlamento.recolher(forcar=True, cliente=cliente({pf.SERVIDOR + "b": '{"a": 1}', pf.SERVIDOR + "i": "[2]"}))
    assert vistos == {"base": {"a": 1}, "ini": [2]}
