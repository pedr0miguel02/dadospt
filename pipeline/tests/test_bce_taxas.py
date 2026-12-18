from datetime import datetime, timezone

import pytest

from pipeline import bce_taxas
from pipeline.bce_taxas import anunciadas, decisoes, tabela


def _linha(ano, data, dep, fixa, minima, ced):
    return f"<tr><td class='number'><strong>{ano}</strong></td><td>{data}</td><td>{dep}</td><td>{fixa}</td><td>{minima}</td><td>{ced}</td></tr>"


def _pagina(extra=""):
    linhas = [_linha("2026", "23 Dec.", "2.75", "2.90", "-", "3.15"), _linha("2026", "16 Sep.", "2.50", "2.65", "-", "2.90")]
    linhas += [_linha("2025" if k == 0 else "", f"{20 - k} Jun.", "2.00", "2.15", "-", "2.40") for k in range(18)]
    linhas += [_linha("2019", "18 Sep. 5", "&minus;0.50", "0.00", "-", "0.25"), _linha("", "9 Mar. 3", "3.25", "-", "3.75", "4.25")]
    return f"<table><thead><tr><th>Date</th></tr></thead><tbody>{extra}{''.join(linhas)}</tbody></table>"


RSS = """<rss><channel>
<item><title>Christine Lagarde: Monetary policy statement</title><pubDate>Thu, 17 Dec 2026 15:00:00 +0100</pubDate><link>https://www.ecb.europa.eu//press/x.en.html</link></item>
<item><title> Monetary policy decisions</title><pubDate>Thu, 17 Dec 2026 14:15:00 +0100</pubDate><link>https://www.ecb.europa.eu//press/pr/date/2026/html/ecb.mp261217~97b834c192.en.html</link></item>
<item><title>Monetary policy decisions</title><pubDate>Thu, 10 Sep 2026 14:15:00 +0200</pubDate><link>https://www.ecb.europa.eu//press/pr/date/2026/html/ecb.mp260910~1.en.html</link></item>
</channel></rss>"""


def test_tabela_le_as_linhas_com_notas_sinais_e_anos_em_branco():
    t = tabela(_pagina())
    assert t[0] == {"efeito": "2026-12-23", "deposito": 2.75, "refinanciamento": 2.9, "cedencia": 3.15}
    assert t[-2]["efeito"] == "2019-09-18" and t[-2]["deposito"] == -0.5
    # Ano em branco: o da linha anterior; sem taxa fixa, a taxa mínima das operações de taxa variável
    assert t[-1] == {"efeito": "2019-03-09", "deposito": 3.25, "refinanciamento": 3.75, "cedencia": 4.25}


def test_tabela_com_forma_inesperada_falha():
    with pytest.raises(ValueError):
        tabela(_pagina(_linha("2027", "amanhã", "3.00", "3.15", "-", "3.40")))
    with pytest.raises(ValueError):
        tabela("<table><tbody>" + _linha("2026", "23 Dec.", "2.75", "2.90", "-", "3.15") + "</tbody></table>")


def test_decisoes_do_canal_rss():
    assert decisoes(RSS) == [
        ("2026-12-17", "https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp261217~97b834c192.en.html"),
        ("2026-09-10", "https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp260910~1.en.html"),
    ]


def test_anunciadas_so_as_que_ainda_nao_estao_em_vigor_com_o_comunicado():
    t = tabela(_pagina())
    a = anunciadas(t, decisoes(RSS), "2026-12-18", [])
    assert [x["efeito"] for x in a] == ["2026-12-23"]
    assert a[0]["decisao"] == "2026-12-17" and a[0]["comunicado"].endswith("mp261217~97b834c192.en.html")
    assert anunciadas(t, decisoes(RSS), "2026-12-23", []) == []


def test_sem_o_comunicado_no_canal_fica_o_guardado_ou_nenhum():
    t = tabela(_pagina())
    guardado = [{"efeito": "2026-12-23", "decisao": "2026-12-17", "comunicado": "https://x"}]
    assert anunciadas(t, [], "2026-12-18", guardado)[0]["decisao"] == "2026-12-17"
    assert anunciadas(t, [], "2026-12-18", [])[0]["decisao"] is None
    # Um comunicado com mais de 21 dias antes da entrada em vigor não é o desta decisão
    assert anunciadas(t, [("2026-11-20", "https://y")], "2026-12-18", [])[0]["decisao"] is None


def test_recolher_grava_so_quando_muda(tmp_path, monkeypatch):
    monkeypatch.setattr(bce_taxas, "SAIDA", tmp_path / "bce" / "taxas-anunciadas.json")

    class Resp:
        def __init__(self, texto):
            self.texto = texto

    class Cliente:
        def obter(self, url):
            return Resp(_pagina() if url == bce_taxas.URL_TAXAS else RSS)

    agora = datetime(2026, 12, 18, 12, 0, tzinfo=timezone.utc)
    assert bce_taxas.recolher(cliente=Cliente(), agora=agora) is True
    assert bce_taxas.recolher(cliente=Cliente(), agora=agora) is False
    assert bce_taxas.recolher(cliente=Cliente(), agora=datetime(2026, 12, 23, 9, 0, tzinfo=timezone.utc)) is True
    assert '"anunciadas":[]' in bce_taxas.SAIDA.read_text(encoding="utf-8")
