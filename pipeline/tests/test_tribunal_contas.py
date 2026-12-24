import json
from pathlib import Path

from pipeline import tribunal_contas as t

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "tribunal-contas.json"
FICHA = """<article><header><h4><a target="_blank" href='/pt-pt/ProdutosTC/Relatorios/RelatoriosAuditoria/Documents/{u}'>{c}</a></h4></header>
<p>{p}</p> <footer><span class="tc-item-info"><span class="tc-date"><span>{d}</span></span></span></footer></article>"""


def test_ficha_antiga_e_ficha_nova():
    p = FICHA.format(u="2010/rel001-2010-1s.pdf", c="Relatório de Auditoria nº 1/2010 - 1ª Secção", p="Auditoria à empreitada &quot;Parque Anjos&quot;.", d="2010.07.01")
    p += FICHA.format(u="2025/rel 016-2025-sratc.pdf", c="SRATC<br>Relatório nº 016/2025-FS<br>de 2025-30-12", p="auditoria ao combate", d="")
    a, b = t.ler(p, 2010)[0], t.ler(p, 2025)[1]
    assert a == ["1/2010", "2010-07-01", "1", 'Auditoria à empreitada "Parque Anjos"', "https://www.tcontas.pt/pt-pt/ProdutosTC/Relatorios/RelatoriosAuditoria/Documents/2010/rel001-2010-1s.pdf"]
    # A data trocada na fonte (dia no lugar do mês) não se adivinha
    assert b[:4] == ["16/2025", None, "A", "Auditoria ao combate"] and " " not in b[4]


def test_seccoes():
    assert t.seccao("2ª Secção Relatório nº 01/2025", "") == "2"
    assert t.seccao("SRMTC Relatório nº 01/2025-FS", "") == "M"
    assert t.seccao("Relatório nº 1/2015", "/Documents/2015/rel001-2015-1s.pdf") == "1"


def test_os_dados_guardados_estao_completos():
    t.conferir(json.loads(DADOS.read_text(encoding="utf-8")))
