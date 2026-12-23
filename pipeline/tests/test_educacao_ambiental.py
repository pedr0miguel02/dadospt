import json
import re

from pipeline import educacao_ambiental as e


def test_equipamento_limpa_o_registo():
    f = {"attributes": {"id": "{AB-1}", "eqnome": " Casa  do Ambiente. ", "eqenquad": "Museu", "eqoenqua": None, "eqanoc": 2110, "eqhfunc": "9h -  17h ", "eqacess": "Parcialmente", "equrl": "www.cm-x.pt/casa"}, "geometry": {"x": -8.1234567, "y": 38.7}}
    x = e.equipamento(f, 2026)
    assert x == {"id": "ab-1", "nome": "Casa do Ambiente", "tipo": "museu", "lon": -8.12346, "lat": 38.7, "ano": None, "horario": "9h - 17h", "acesso": 1, "sitio": "http://www.cm-x.pt/casa"}
    assert e.equipamento({"attributes": {"id": "1", "eqnome": "Sem lugar"}}, 2026) is None


def test_associacao_sem_dados_de_pessoas():
    f = {"attributes": {"objectid": 5, "nome": "Associação X", "acronimo": "AX", "ativa": 1, "ambito": "Sem Ambito", "morada": "a/c Fulano de Tal", "telefone": "210000000", "e_mail": "fulano@x.pt", "web_page": " "}, "geometry": {"x": -9.1, "y": 38.7}}
    x = e.associacao(f)
    assert x == {"id": 5, "nome": "Associação X", "sigla": "AX", "ambito": "sem", "sitio": "", "lon": -9.1, "lat": 38.7}
    f["attributes"]["ativa"] = 0
    assert e.associacao(f) is None


def test_sitios():
    assert e.sitio("javascript:alert(1)") == "" and e.sitio("não tem") == "" and e.sitio("https://a.pt/x y") == ""
    assert e.sitio("https://a.pt/x") == "https://a.pt/x"


def test_ficheiro():
    t = e.SAIDA.read_text(encoding="utf-8")
    d = json.loads(t)
    assert len(d["equipamentos"]) > 300 and len(d["associacoes"]) > 80 and not re.search(r'a/c |"telefone|"email|"morada', t)
    assert all(x.get("concelho") for x in d["equipamentos"])


def test_so_se_liga_ao_que_ainda_e_da_entidade():
    n = "Transumância e Natureza - Associação"
    assert e.e_o_sitio(200, "<title>Omfattande guide till V-Bucks</title>", "https://atnatureza.org/", n) is False
    assert e.e_o_sitio(200, "<p>Associação de Conservação da Natureza e da transumância</p>", "https://atnatureza.org/", n) is True
    assert e.e_o_sitio(200, "<p>Bem-vindo</p>", "https://www.cm-x.pt/museu", n) is True
    assert e.e_o_sitio(404, "", "https://www.cm-x.pt/museu", n) is False
    assert e.e_o_sitio(403, "", "https://www.cm-x.pt/museu", n) is True and e.e_o_sitio(403, "", "https://x.org", n) is None
    assert e.sitio("http://127.0.0.1/x") == "" and e.sitio("http://localhost.a/x") == ""
