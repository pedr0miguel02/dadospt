"""As pessoas em situação de sem-abrigo, lidas dos relatórios da ENIPSSA. Os valores são fictícios."""

import json
from pathlib import Path

import pytest

from pipeline import sem_abrigo as s
from pipeline.adapters import Contexto, enipssa

QUADRO = """
 De acordo com o apurado à data de 31 de dezembro de 2031 (…), tendo-se obtido 277
 respostas. A taxa de resposta validada foi de 99,6%.
                  NUTS II          sem-abrigo   Sem teto   Sem casa
                  Norte      n.º       2 000      1 200        800
                             %           100         60         40
                  Centro     n.º       1500        900        600
                             %           100         60         40
                  AML        n.º      4 000      1 500      2 500
                  Alentejo   n.º      1 000        900        100
                  Algarve    n.º        500        400        100
                  TOTAL      n.º      9 000      4 900      4 100
                             %           100         54         46
"""
VARIACAO = """
 TOTAL        2000      2500       25%        1000      1400      40%      1000      1100      10%
 TOTAL                 10000        8900      -11%       5000      4800      - 4%     5000      4100      – 18%
"""


def test_le_o_quadro_por_regiao_e_quantos_concelhos_responderam():
    r = s.ler_relatorio(QUADRO + VARIACAO, 2031)
    assert (r["total"], r["semTeto"], r["semCasa"], r["respostas"], r["contadas"]) == (9000, 4900, 4100, 277, 277)
    assert r["regioes"]["aml"] == [4000, 1500, 2500] and r["regioes"]["algarve"] == [500, 400, 100]
    assert r["variacao"] == [-11, -4, -18]  # o outro quadro tem outro total (só as mulheres, por exemplo)
    assert r["nota"] is None and r["saidas"] is None


def test_recusa_contas_que_nao_batem_certo_ou_outro_ano():
    with pytest.raises(ValueError, match="contas certas"):
        s.ler_relatorio(QUADRO.replace("1 200        800", "1 300        700"), 2031)
    with pytest.raises(ValueError, match="não é o de 2030"):
        s.ler_relatorio(QUADRO, 2030)
    assert s.ler_variacao(" TOTAL 9000 9900 40% 4000 4900 22% 5000 5000 0%", 9900) is None  # a percentagem não é a dos valores


def test_procura_relatorios_novos_so_no_site_da_enipssa():
    pagina = """<a href="https&#x3a;&#x2f;&#x2f;www&#x2e;enipssa&#x2e;pt&#x2f;documents&#x2f;10180&#x2f;11876&#x2f;x&#x2f;1"><span>Síntese de resultados 2031</span> - Inquérito</a>
      <a href="/documents/10180/11876/y/2">Síntese de resultados 2030 - Inquérito</a> <a href="https://exemplo.pt/documents/10180/3">Síntese de resultados 2032</a>
      <a href="/documents/10180/11876/z/4">Relatório ENIPSSA – Dados 2031</a>"""
    assert s.novos(pagina) == {2031: "https://www.enipssa.pt/documents/10180/11876/x/1", 2030: "https://www.enipssa.pt/documents/10180/11876/y/2"}


def test_os_dados_guardados_estao_certos_e_o_adaptador_le_os():
    d = json.loads(s.SAIDA.read_text(encoding="utf-8"))
    s.conferir(d)
    a = {x["ano"]: x for x in d["anos"]}
    assert (a[2018]["total"], a[2022]["contadas"], a[2024]["semTeto"], a[2024]["variacao"]) == (6044, 274, 9403, [10, 22, -7])
    raiz = Path(s.RAIZ)
    t = enipssa.obter(None, {}, Contexto(pasta_catalogo=raiz / "catalogo"))
    v = {(x.dimensoes["situacao"], x.periodo_bruto): x.valor for x in t.linhas}
    assert v[("sem-teto", "2024")] + v[("sem-casa", "2024")] == v[("total", "2024")] == 14476
