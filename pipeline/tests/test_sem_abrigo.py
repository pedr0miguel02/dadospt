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


class _Livro:
    """Um ficheiro com uma folha de concelhos feita à medida."""

    def __init__(self, linhas):
        self.folhas, self._l = ["Notas", "2024_Concelhos"], linhas

    def linhas(self, _folha):
        return [["NUT II", "Concelho", "PSSA", "PST", "PSC"], *self._l]


def _concelhos(monkeypatch, **trocas):
    guardados = json.loads(s.SAIDA_CONCELHOS.read_text(encoding="utf-8"))
    # A região de cada concelho não importa para a leitura: põem-se todos no Norte e o total esperado é a soma
    nomes, linhas, tapado = s.concelhos_referencia(), [], [0, 0, 0]
    for c, v in guardados["concelhos"].items():
        tres = trocas.get(nomes[c], v[-1])
        linhas.append(["Norte", nomes[c], *("…" if x == s.TAPADO else "x" if x == s.SEM_VALOR else float(x) for x in tres)])
        tapado = [t + (x == s.TAPADO) for t, x in zip(tapado, tres, strict=True)]
    monkeypatch.setattr(s, "Livro", lambda _b: _Livro(linhas))
    norte = [sum(max(0, v[-1][i]) for v in guardados["concelhos"].values()) + tapado[i] for i in range(3)]
    return s.ler_concelhos(b"", 2024, {r: norte if r == "norte" else [0, 0, 0] for r in s.REGIOES})


def test_le_os_concelhos_e_distingue_zero_confidencial_e_sem_valor(monkeypatch):
    d = _concelhos(monkeypatch)
    assert len(d) == 278 and d["1106"] == [3122, 439, 2683]
    assert d["0210"] == [634, s.TAPADO, s.TAPADO]  # Moura: o total é público, a divisão é confidencial
    assert sum(v[0] == 0 for v in d.values()) == 93 and sum(v[0] == s.TAPADO for v in d.values()) == 40


def test_recusa_concelhos_que_nao_somam(monkeypatch):
    with pytest.raises(ValueError, match="não somam o total"):
        _concelhos(monkeypatch, Lisboa=[3122, 440, 2683])
    with pytest.raises(ValueError, match="não batem certo"):
        _concelhos(monkeypatch, Lisboa=[2122, 439, 1683])


def test_procura_ficheiros_de_dados_novos_so_no_site_da_enipssa():
    certo = s._D + "Inqu%C3%A9rito+31+dezembro+2025+-+Dados.xlsx"
    assert s.novos_dados(f'<a href="{certo}">Dados</a><a href="https://exemplo.pt/dezembro+2026+-+Dados.xlsx">Dados</a>') == {2025: certo}


def test_os_concelhos_guardados_batem_certo_com_as_regioes():
    c, d = (json.loads(f.read_text(encoding="utf-8")) for f in (s.SAIDA_CONCELHOS, s.SAIDA))
    s.conferir_concelhos(c)
    for i, a in enumerate(c["anos"]):
        v, total = [x[i][0] for x in c["concelhos"].values()], next(x["total"] for x in d["anos"] if x["ano"] == a)
        # O que falta para o total são os números confidenciais, todos pequenos
        assert v.count(s.TAPADO) <= total - sum(x for x in v if x > 0) <= 2 * v.count(s.TAPADO)


_TEXTO = """Comparando estes dados com a população residente em Portugal continental1 verifica-se que a proporção de pessoas em situação de sem-abrigo por
1 000 residentes é de 1,41‰. O Alentejo, o Algarve e a AML são as regiões que registaram as proporções mais elevadas, com, respetivamente,

1 INE, Estimativas anuais da população residente, Data de divulgação: 18-jun-2025.
4,45‰, 2,55‰ e 1,57‰. Inversamente, as regiões Norte e Centro são as que registam as proporções mais baixas, respetivamente, 0,79‰ e 1,01‰ pessoas em
situação de sem-abrigo por 1 000 residentes. Importa realçar que, em 2024, 1 345 pessoas - das quais 332 pessoas do sexo feminino - deixaram a situação
de sem-abrigo e obtiveram uma habitação permanente, com especial enfoque para o Norte."""


def test_le_no_texto_as_pessoas_por_mil_residentes_e_as_que_passaram_a_ter_casa():
    quadro = [[2915, 0, 0], [2365, 0, 0], [4704, 0, 0], [3234, 0, 0], [1258, 0, 0], [14476, 0, 0]]
    assert s.ler_por_mil(_TEXTO, quadro) == {"continente": 1.41, "norte": 0.79, "centro": 1.01, "aml": 1.57, "alentejo": 4.45, "algarve": 2.55}
    assert s.ler_saidas(_TEXTO, 2024) == 1345 and s.ler_saidas(_TEXTO, 2025) is None
    # Com duas regiões trocadas, a população não bate certo e não se aceita
    assert s.ler_por_mil(_TEXTO.replace("O Alentejo, o Algarve", "O Algarve, o Alentejo"), quadro) is None


def test_por_mil_e_saidas_guardados():
    d = json.loads(s.SAIDA.read_text(encoding="utf-8"))["anos"]
    assert [a["saidas"] for a in d[:7]] == [232, 350, 485, 713, 717, 987, 1345]
    assert [a["porMil"] and a["porMil"]["continente"] for a in d[:7]] == [None, None, 0.84, 0.97, 1.08, 1.29, 1.41]
    for a in d:
        if a["porMil"]:
            assert s.populacoes_certas(a["porMil"], [*(a["regioes"][r] for r in s.REGIOES), [a["total"]]]), a["ano"]
