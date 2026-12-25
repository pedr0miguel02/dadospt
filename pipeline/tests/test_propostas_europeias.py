"""O texto das propostas votadas no Parlamento Europeu, para a procura."""

import gzip
import io
import json
import zipfile
from datetime import date
from types import SimpleNamespace

from pipeline import propostas_europeias as pr
from pipeline.rede import PedidoInvalido


def _docx(*linhas):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("word/document.xml", "<w:document><w:body>" + "".join(f'<w:p w:rsid="1"><w:r><w:t xml:space="preserve">{t}</w:t></w:r></w:p>' for t in linhas) + "</w:body></w:document>")
    return b.getvalue()


RELATORIO = _docx("Documento de sessão", "&lt;Depute&gt;Fulana de Tal&lt;/Depute&gt;", "PROJETO DE RESOLUÇÃO LEGISLATIVA DO PARLAMENTO EUROPEU5", "PARECER DA COMISSÃO DOS ORÇAMENTOS9",
                  "PROJETO DE RESOLUÇÃO LEGISLATIVA DO PARLAMENTO EUROPEU", "sobre a criação do euro digital", "EXPOSIÇÃO DE MOTIVOS", "O euro digital &amp; as notas",
                  "ANEXO: ENTIDADES OU PESSOAS SINGULARES DE QUEM O RELATOR RECEBEU CONTRIBUTOS", "Uma Pessoa")


def test_fica_so_a_proposta():
    t = pr.corpo(pr.paragrafos(RELATORIO))
    assert t.splitlines() == ["PROJETO DE RESOLUÇÃO LEGISLATIVA DO PARLAMENTO EUROPEU", "sobre a criação do euro digital", "EXPOSIÇÃO DE MOTIVOS", "O euro digital & as notas"]
    assert "Fulana" not in t and "Uma Pessoa" not in t


def test_resolucao_e_texto_sem_titulo():
    assert pr.corpo(["Fulano, em nome do Grupo", "Resolução do Parlamento Europeu sobre a paz", "O Parlamento Europeu,", "1. Apela"]).startswith("Resolução do Parlamento Europeu sobre a paz")
    assert pr.corpo(["Capa", "O Parlamento Europeu,", "1. Apela"]).startswith("O Parlamento Europeu,") and pr.corpo(["Capa"]) == ""


def test_marcas_do_word():
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("word/document.xml", '<w:p><w:r><w:t>C10</w:t><w:noBreakHyphen/><w:t>0178/2026</w:t><w:tab/><w:t>fim</w:t><w:instrText>TOC</w:instrText><w:delText>antes</w:delText></w:r></w:p>')
    assert pr.paragrafos(b.getvalue()) == ["C10-0178/2026 fim"]


class _Cliente:
    def __init__(self):
        self.pedidos = []

    def obter(self, url, params=None, cabecalhos=None):
        self.pedidos.append(url.removeprefix(pr.BASE))
        if "adopted-texts" in url:
            return SimpleNamespace(texto=json.dumps({"data": [{"id": "eli/dl/doc/TA-10-2026-0266", "document_date": "2026-07-09", "adopts": ["eli/dl/doc/C-10-2026-0178"]},
                                                              {"id": "eli/dl/doc/TA-10-2026-0270", "document_date": "2026-07-09"}, {"id": "eli/dl/doc/TA-10-2026-0271", "document_date": "2026-07-09"}]}))
        if "TA-10-2026-0270" in url:
            return SimpleNamespace(conteudo=RELATORIO)
        if "TA-10-2026-0271" in url:
            return SimpleNamespace(conteudo=_docx("Resolução legislativa do Parlamento Europeu sobre as pescas", "(COM(2026)0001 – C10-0009/2026)"))
        if "A-10-2026-0185" in url or "TA-10-2026-0266" in url:
            return SimpleNamespace(conteudo=RELATORIO)
        raise PedidoInvalido("HTTP 404")


def test_so_se_pede_o_que_falta(tmp_path, monkeypatch):
    monkeypatch.setattr(pr, "PASTA", tmp_path)
    votados = {"A10-0185/2026": {"2026-07-09"}, "C10-0178/2026": {"2026-07-07", "2026-07-09"}, "C10-0009/2026": {"2026-07-09"}, "RC-B10-0100/2026": {"2026-07-09"}, "B10-0001/2024": {"2024-09-01"}}
    c = _Cliente()
    assert pr.recolher(votados, date(2026, 7, 20), c) == 3
    assert sorted(x.name for x in tmp_path.iterdir()) == ["A10-0185-2026.txt.gz", "C10-0009-2026.txt.gz", "C10-0178-2026.txt.gz"]
    assert "euro digital" in gzip.decompress((tmp_path / "A10-0185-2026.txt.gz").read_bytes()).decode()
    assert "pescas" in gzip.decompress((tmp_path / "C10-0009-2026.txt.gz").read_bytes()).decode()      # sem ligação, conta o número do documento escrito no texto
    assert "distribution/reds_iPlRc/RC-10-2026-0100/RC-10-2026-0100_pt.docx" in c.pedidos and not any("B-10-2024" in p for p in c.pedidos)
    d = _Cliente()
    assert pr.recolher(votados, date(2026, 7, 21), d) == 0
    assert not any("0185" in p or "0266" in p for p in d.pedidos)      # o que já se leu não volta a pedir-se
    assert pr.recolher(votados, date(2027, 7, 21), e := _Cliente()) == 0 and not e.pedidos
