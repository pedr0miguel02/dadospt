import json
import re

import pytest

from pipeline import exames


def test_as_ligacoes_das_bases_e_dos_resumos():
    html = '''<a href="/sites/default/files/relatorios_estatisticas/enes_2024.zip">x</a><a href="https://www.dge.mec.pt/a/eneb2025_base.zip">y</a>
    <a href="/sites/default/files/enes2023_sintese.zip">z</a><a href="/sites/default/files/relatorio_2024.pdf">w</a>'''
    b = exames.bases_publicadas(html)
    assert set(b) == {("s", 2024), ("b", 2025)} and all(u.startswith("https://www.dge.mec.pt/") for u in b.values())
    html = '''<a href="https://eduqa.pt/resultados-do-exames-finais-nacionais-do-ensino-secundario-2026-1-a-fase/">a</a>
    <a href="https://eduqa.pt/resultados-do-exames-finais-nacionais-do-ensino-secundario-2026-2-a-fase/">b</a>
    <a href="https://eduqa.pt/resultados-das-provas-finais-do-ensino-basico-2026-1-a-fase/">c</a>'''
    assert set(exames.resumos_publicados(html)) == {("s", 2026), ("b", 2026)}


def test_o_quadro_oficial_traz_dois_anos():
    q = exames.ler_resumo(["Data/hora Código\n16/06 09:30 639 Português 2026: 81693 76736 4957 6% 114\n2025: 82127 76939 5188 6% 126\n"
                           "16/06 14:00 712 Economia A 2026: 17263 15147 2116 12% 120\n2025: 16100 14010 2090 13% 114"], "s")
    assert q == {2026: {"639": [76736, 11.4], "712": [15147, 12.0]}, 2025: {"639": [76939, 12.6], "712": [14010, 11.4]}}
    q = exames.ler_resumo(["17/06 91 Português 2026: 94455 55 3.5 0.59\n2025: 94728 58 3.5 0.57"], "b")
    assert q == {2026: {"91": [94455, 55]}, 2025: {"91": [94728, 58]}}


def test_uma_distribuicao_que_nao_soma_as_provas_e_recusada():
    def letra(t, x, y, ao_alto=False):
        return {"text": t, "x0": x, "x1": x + 4, "top": y, "upright": not ao_alto}

    pagina = [letra("0", 40, 500), letra("5", 40, 300), letra("0", 102, 515), letra("1", 131, 515), letra("0", 131, 521), letra("7", 101, 400, True), letra("3", 131, 380, True)]
    cod, d = exames.ler_distribuicao(pagina, "635 Matemática A 1ª Fase Provas: 10 Negativas: 9 Média: 42 Desvio: 7")
    assert cod == "635" and d["classes"] == {0: 7, 10: 3} and d["neg"] == 9
    with pytest.raises(exames.DadosIncompletos):
        exames.ler_distribuicao(pagina, "635 Matemática A 1ª Fase Provas: 11 Negativas: 9 Média: 42 Desvio: 7")


def test_a_mesma_escola_com_duas_identificacoes_junta_os_anos():
    e = {"n": "Nova", "c": "0101", "t": "pub", "ate": 2015, "s": {"639": [[2014, 10, 12.0], [2015, 30, 11.0]]}}
    exames.unir(e, {"n": "Antiga", "c": "0101", "t": "pub", "ate": 2014, "s": {"639": [[2013, 20, 10.0], [2014, 30, 8.0]]}})
    assert e["n"] == "Nova" and e["s"]["639"] == [[2013, 20, 10.0], [2014, 40, 9.0], [2015, 30, 11.0]]


def test_escola_publica_ou_privada():
    assert exames.tipo_de({"Descr": "Colégio X", "PubPriv": "PRI"}) == "pri" and exames.tipo_de({"Descr": "Colégio X", "PubPriv": ""}) is None
    assert exames.tipo_de({"Descr": "Centro de Educação e Desenvolvimento D. Maria Pia (Casa Pia)", "PubPriv": "PRI"}) == "pub"


def test_os_concelhos_das_ilhas_tem_os_codigos_do_site():
    nomes = dict(re.findall(r'codigo: "(\d{4})", nome: "([^"]+)"', (exames.RAIZ / "web" / "lib" / "mapaConcelhos.ts").read_text(encoding="utf-8")))
    assert len(exames.ILHAS) == 30 == len(set(exames.ILHAS.values())) and set(exames.ILHAS.values()) == {c for c in nomes if c > "2000"}
    assert [nomes[exames.codigo_concelho("19", c)] for c in ("02", "05", "13", "21")] == ["Calheta de São Jorge", "Praia da Vitória", "Lajes das Flores", "Lagoa"]
    assert nomes[exames.codigo_concelho("22", "01")] == "Calheta" and exames.codigo_concelho("11", "06") == "1106" and exames.codigo_concelho("99", "01") is None


def test_os_dados_guardados_batem_certo():
    d, locais = json.loads(exames.SAIDA.read_text(encoding="utf-8")), json.loads(exames.SAIDA_ESCOLAS.read_text(encoding="utf-8"))
    exames.conferir(d, locais)
    for nivel in "sb":
        p = d[nivel]
        for c, h in p["base"]["hist"].items():
            n, _, neg = next(x[1:] for x in p["serie"][c] if x[0] == p["base"]["ano"])
            assert sum(h) == n
            assert (sum(h[:9]) <= neg <= sum(h[:10])) if nivel == "s" else sum(h[:10]) == neg
        if p["recente"]:
            for v in p["recente"]["provas"].values():
                assert "hist" not in v or sum(v["hist"]) == v["n"]
        # as provas dos concelhos não podem passar das do país
        for c in ("639", "635") if nivel == "s" else ("91", "92"):
            for ano, n, m, _ in p["serie"][c]:
                if m is None or ano > p["base"]["ano"]:
                    continue
                soma = sum(x[1] for v in locais["concelhos"].values() for x in v.get(nivel, {}).get(c, []) if x[0] == ano)
                assert 0.97 * n <= soma <= n
    assert all(x[1] >= d["minimo"] for e in locais["escolas"].values() for n in "sb" for s in e.get(n, {}).values() for x in s)
