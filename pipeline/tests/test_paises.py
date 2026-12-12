"""Ficha de cada Estado-membro da UE (pipeline/paises.py). Os excertos imitam as páginas do sítio da UE."""

from __future__ import annotations

from pipeline.paises import ficha

PT = """<h2>Panorâmica</h2><dl><dt>Capital</dt><dd>: Lisboa</dd><dt>Língua oficial da UE</dt><dd>: português</dd>
<dt>Estado-Membro da UE</dt><dd>: desde 1 de janeiro de 1986</dd><dt>Moeda</dt><dd>: euro (€)</dd>
<dt>Área do euro</dt><dd>: membro desde <span>1 de janeiro de 1999</span></dd><dt>Schengen</dt><dd>: membro desde <span>26 de março de 1995</span></dd>
<dt>Números importantes</dt><dd>: <p>Superfície: 92 226 km<sup>2</sup></p><p>População: 11 424 031</p>(Fonte: <a>Eurostat</a> — dados de 2026 relativos à <a>dimensão geográfica</a>)</dd></dl>
<h3>Sistema político</h3><p>Portugal é uma <a>república semipresidencialista</a>. O primeiro-ministro é o chefe de Governo.</p>
<h2>Comércio e economia</h2><p>...</p><h3>Parlamento Europeu</h3><p>Portugal tem 21 representantes no <a>Parlamento Europeu</a>.</p>
<p>Datas das presidências portuguesas:</p><ul><li>janeiro a junho de 1992</li><li>julho a dezembro de 2007</li></ul><h3>Comissão Europeia</h3>"""

RO = """<h2>Panorâmica</h2><dl><dt>Capital</dt><dd>: Bucareste</dd><dt>Língua oficial da UE</dt><dd>: romeno</dd>
<dt>Adesão à UE</dt><dd>: 1 de janeiro de 2007</dd><dt>Moeda</dt><dd>: Leu romeno (RON) A Roménia comprometeu-se a adotar o <a>euro</a> assim que preencha as condições necessárias.</dd>
<dt>Schengen</dt><dd>: A Irlanda negociou uma cláusula de não participação no <a>espaço Schengen</a>.</dd>
<dt>Números-chave</dt><dd>: <p>Dimensão geográfica: 238 398 km<sup>2</sup></p><p>População: 19 041 322</p></dd></dl>
<h3>Sistema político</h3><p>Malta é uma república democrática parlamentar unicamaral. O presidente...</p>
<h2>Comércio e economia</h2><p>Malta tem seis representantes no Parlamento Europeu.</p><p>Datas das presidências romenas: jan-jun 2019 jul-dez 2033</p><h3>Comissão Europeia</h3>"""


def test_ficha_completa():
    f = ficha(PT)
    assert f["capital"] == "Lisboa" and f["linguas"] == "português" and f["adesao"] == "1 de janeiro de 1986"
    assert f["moeda"] == "Euro (€)" and f["euro"] == "1 de janeiro de 1999" and f["schengen"] == "26 de março de 1995"
    assert f["superficie"] == 92226 and f["populacao"] == 11424031 and f["ano_dados"] == 2026
    assert f["sistema"] == "república semipresidencialista" and f["deputados_pe"] == 21
    assert f["presidencias"] == ["1.º semestre de 1992", "2.º semestre de 2007"]


def test_ficha_outro_modelo():
    f = ficha(RO)
    assert f["moeda"] == "Leu romeno (RON)" and f["euro"] is None and f["euro_texto"].startswith("A Roménia comprometeu-se a adotar o euro")
    assert f["schengen"] is None and "não participação" in f["schengen_texto"]
    assert f["superficie"] == 238398 and f["sistema"] == "república democrática parlamentar unicamaral"
    assert f["deputados_pe"] == 6 and f["presidencias"] == ["1.º semestre de 2019", "2.º semestre de 2033"]
