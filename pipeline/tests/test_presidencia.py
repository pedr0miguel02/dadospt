"""Anúncios da Presidência da República sobre diplomas do Governo (pipeline/presidencia.py).

As páginas abaixo têm a estrutura das do sítio da Presidência; títulos, datas e diplomas são FICTÍCIOS.
"""

from __future__ import annotations

import json

from pipeline import presidencia as pr

LISTA = """
<article><a href="/galeria-multimedia/videos">Galeria</a></article>
<article class="x"><a href="/atualidade/toda-a-atualidade/2026/12/presidente-da-republica-promulga-dois-diplomas-do-governo/">
<span>Categoria</span><span>Atividade Legislativa</span><span>Atividade Legislativa</span>
<h3>Presidente da República promulga dois diplomas do Governo</h3><time>07 de dezembro de 2026</time></a></article>
<article class="x"><a href="/atualidade/toda-a-atualidade/2026/11/presidente-da-republica-promulga-decreto-da-assembleia-da-republica/">
<span>Atividade Legislativa</span><h3>Presidente da República promulga Decreto da Assembleia da República</h3></a></article>
<article class="x"><a href="/atualidade/toda-a-atualidade/2026/11/presidente-da-republica-veta-diploma-do-governo/">
<span>Atividade Legislativa</span><h3>Presidente da República veta diploma do Governo</h3></a></article>
"""

DOIS = """<html><h1 class="t">Presidente da República promulga dois diplomas do Governo</h1>
<p>07 de dezembro de 2026</p><p>O Presidente da República promulgou como Decretos-Leis os seguintes diplomas do Governo:</p>
<p>- Diploma que cria o regime das bicicletas fictícias;</p><p>- Diploma que altera o Decreto-Lei n.º 1/2020, de 2 de janeiro, sobre faróis.</p>
<div>Partilhar</div><footer>Ligações</footer></html>"""

VETO = """<html><h1>Presidente da República veta diploma do Governo</h1><p>20 de novembro de 2026</p>
<p>O Presidente da República devolveu ao Governo, sem promulgação, o diploma do Governo que regula os moinhos fictícios do Instituto dos Moinhos, I. P., e as suas pás. Explicou que…</p>
<div>Partilhar</div></html>"""


def test_lista_e_relevancia():
    lista = pr.anuncios_da_lista(LISTA)
    assert [t for _, t in lista] == [
        "Presidente da República promulga dois diplomas do Governo",
        "Presidente da República promulga Decreto da Assembleia da República",
        "Presidente da República veta diploma do Governo",
    ]
    assert [pr.relevante(t) for _, t in lista] == [True, False, True]
    assert pr.data_iso("09 de dezembro de 2026") == "2026-12-09" and pr.data_iso("ontem") is None


def test_ler_anuncios():
    a = pr.ler_anuncio(DOIS, "/atualidade/toda-a-atualidade/2026/12/x/")
    assert (a["data"], a["decisao"], a["tipo"]) == ("2026-12-07", "promulgacao", "Decreto-Lei")
    assert a["diplomas"] == ["Diploma que cria o regime das bicicletas fictícias",
                             "Diploma que altera o Decreto-Lei n.º 1/2020, de 2 de janeiro, sobre faróis"]
    v = pr.ler_anuncio(VETO, "/atualidade/toda-a-atualidade/2026/11/y/")
    assert (v["data"], v["decisao"]) == ("2026-11-20", "veto")
    assert v["diplomas"] == ["Diploma do Governo que regula os moinhos fictícios do Instituto dos Moinhos, I. P., e as suas pás"]


def test_recolher_acumula(tmp_path):
    from pipeline.rede import Resposta

    paginas = {pr.LISTA: LISTA, pr.RSS: "<rss></rss>",
               pr.BASE + "/atualidade/toda-a-atualidade/2026/12/presidente-da-republica-promulga-dois-diplomas-do-governo/": DOIS,
               pr.BASE + "/atualidade/toda-a-atualidade/2026/11/presidente-da-republica-veta-diploma-do-governo/": VETO}
    pedidos = []

    class Cliente:
        def obter(self, url, **_):
            pedidos.append(url)
            return Resposta(200, paginas[url], {}, url, b"")

    saida = tmp_path / "presidencia.json"
    antigo = {"anuncios": [{"url": "https://www.presidencia.pt/antigo/", "titulo": "x", "data": "2026-10-01", "decisao": "promulgacao", "tipo": None, "diplomas": ["Diploma antigo"]}], "desde": "2026-10-01"}
    saida.write_text(json.dumps(antigo), encoding="utf-8")
    r = pr.recolher(Cliente(), saida)
    assert [a["data"] for a in r["anuncios"]] == ["2026-12-07", "2026-11-20", "2026-10-01"]
    assert r["desde"] == "2026-10-01"
    assert not any("assembleia" in u for u in pedidos)  # os decretos da Assembleia não se leem daqui
