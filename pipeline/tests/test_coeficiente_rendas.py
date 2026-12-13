from pipeline import coeficiente_rendas as c

FEED = """<rss version='2.0'><channel>
<item><title>Aviso n.º 24199/2026/2  -  Diário da República n.º 191/2026, Série II de 2026-10-01</title>
<description type="html"><![CDATA[Presidência do Conselho de Ministros - Instituto Nacional de Estatística, I. P. Coeficiente de atualização dos diversos tipos de arrendamento urbano e rural para vigorar no ano civil de 2027.]]></description>
<link><![CDATA[https://diariodarepublica.pt/dr/detalhe/aviso/24199-2026-1]]></link></item>
<item><title>Despacho n.º 1/2026  -  Diário da República</title>
<description type="html"><![CDATA[Comissão Nacional de Proteção de Dados Desempenho de funções.]]></description>
<link><![CDATA[https://diariodarepublica.pt/dr/detalhe/despacho/1]]></link></item>
</channel></rss>"""


def test_encontra_o_aviso_do_coeficiente():
    assert c.avisos(FEED) == [{"ano": 2027, "diploma": "Aviso n.º 24199/2026/2", "url": "https://diariodarepublica.pt/dr/detalhe/aviso/24199-2026-1"}]


def test_le_o_valor_no_texto_do_ato():
    pagina = "<p>O coeficiente de atualização dos diversos tipos de arrendamento urbano e rural, para vigorar no ano civil de 2027, é de 1,0256.</p>"
    assert c.valor_no_texto(pagina, 2027) == 1.0256
    assert c.valor_no_texto(pagina, 2028) is None
    assert c.valor_no_texto("<p>sem valor</p>", 2027) is None
