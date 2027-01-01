"""A conferência dos contratos: os dados do site batem certo, e qualquer número trocado é apanhado."""

import copy
import json
import zipfile
from collections import Counter
from pathlib import Path

import pytest

from pipeline import contratos, contratos_conferir as cf, contratos_nomes as nm

PASTA = Path(__file__).resolve().parents[2] / "data" / "contratos"


@pytest.fixture(scope="module")
def feita():
    return cf.conferir(PASTA)


def test_todos_os_numeros_dos_contratos_no_site_batem_certo(feita):
    assert feita.erros == []
    assert sum(feita.feitas.values()) > 30_000 and {"totais", "câmaras", "mandatos", "recentes", "natal", "análise", "fichas", "alterações"} <= set(feita.feitas)


def com_erro(feita, ficheiro, mudar, parte):
    """Os erros que a conferência encontra quando se estraga um ficheiro."""
    c = copy.copy(feita)
    c.erros, c.feitas = [], Counter()
    certo = cf.Conferencia.ler
    d = certo(c, ficheiro)
    mudar(d)
    c.ler = lambda nome: d if nome == ficheiro else certo(c, nome)
    getattr(c, parte)()
    return c.erros


def _ano(d, ano=2026):
    return next(a for a in d["anos"] if a["ano"] == ano)


@pytest.mark.parametrize("nome,ficheiro,mudar,parte", [
    ("um contrato a menos no ano", "contratos.json", lambda d: _ano(d).update(n=_ano(d)["n"] - 1), "totais"),
    ("o valor de um ano", "contratos.json", lambda d: _ano(d).update(valor=_ano(d)["valor"] + 1000), "totais"),
    ("o valor de um ano antigo", "contratos.json", lambda d: _ano(d, 2015).update(valor=_ano(d, 2015)["valor"] - 5), "totais"),
    ("uma entidade com contratos a mais", "contratos.json", lambda d: _ano(d)["entidades"][4].update(n=9), "totais"),
    ("uma entidade grande fora da lista", "contratos.json", lambda d: _ano(d)["entidades"].pop(2), "totais"),
    ("contratos de uma câmara por contar", "contratos.json", lambda d: _ano(d, 2024)["municipios"][7].update(n=1), "totais"),
    ("uma câmara que desapareceu", "contratos.json", lambda d: _ano(d, 2024)["municipios"].pop(3), "totais"),
    ("o último dia errado", "contratos.json", lambda d: d.update(ate="2020-01-01"), "totais"),
    ("um contrato recente a menos", "recentes.json", lambda d: d["contratos"].pop(0), "recentes"),
    ("o valor de um contrato recente", "recentes.json", lambda d: d["contratos"][0].__setitem__(5, 1), "recentes"),
    ("um contrato de Natal com outro valor", "natal.json", lambda d: d["contratos"][0].__setitem__(7, 1), "natal"),
    ("a ficha de uma entidade", "lupa-entidades.json", lambda d: next(iter(d["entidades"].values()))["t"].__setitem__(1, 1), "analise_"),
    ("a análise com menos contratos", "lupa.json", lambda d: _ano(d).update(n=1), "analise_"),
    ("uma linha da rede", "rede.json", lambda d: d["todos"]["l"][0].__setitem__(2, 999), "analise_"),
    ("um mandato", "mudancas.json", lambda d: d["mandatos"]["1106"]["2021"].update(n=3), "camaras"),
    ("um mês das alterações", "alteracoes.json", lambda d: d["meses"][5].__setitem__(2, 7), "alteracoes"),
    ("as alterações dos doze meses", "alteracoes.json", lambda d: d["doze"].update(mais=7), "alteracoes"),
    ("um concurso repetido", "concursos.json", lambda d: d["abertos"].append(d["abertos"][0]), "concursos"),
])
def test_um_numero_trocado_e_apanhado(feita, nome, ficheiro, mudar, parte):
    assert com_erro(feita, ficheiro, mudar, parte), nome


def test_um_contrato_a_menos_na_lista_de_uma_camara_e_apanhado(feita):
    nif = next(iter(json.loads((PASTA / "camaras.json").read_text())["camaras"]))
    assert com_erro(feita, f"camara-{nif}.json", lambda d: d["contratos"].pop(0), "camaras")


# ---- O ficheiro do IMPIC ----

def um(i, valor=100.0, pub="2026-03-02", nif="506841561", nome="Município de Fafe", proc="Ajuste Direto Regime Geral"):
    return {"idcontrato": str(i), "tipoprocedimento": proc, "objectoContrato": 'Um objeto com {"idcontrato": dentro', "adjudicante": [{"nifEntContrato": nif, "descEntContrato": nome}],
            "adjudicatarios": [{"nifEntContrato": "508426936", "descEntContrato": "Fictícia, Lda."}], "dataPublicacao": pub, "dataCelebracaoContrato": pub, "precoContratual": valor}


def zip_de(pasta, lista):
    with zipfile.ZipFile(pasta / "2026.zip", "w") as z:
        z.writestr("2026.json", json.dumps(lista, ensure_ascii=False))
    return pasta / "2026.zip"


@pytest.mark.parametrize("bloco", [97, 1000, 10**6])
def test_o_ficheiro_conta_se_no_texto_dele(tmp_path, bloco):
    z = zip_de(tmp_path, [um(1), um(2, 50.5), um(3, 7, proc="Concurso público", nif="501413197", nome="Universidade do Porto"), um(4, 9, pub="2026-03-09")])
    b = cf.ler_bruto(z, "2026-03-09", bloco)
    assert (b.todos, b.n, round(b.valor, 2), b.ajuste) == (4, 3, 157.5, [2, 150.5])
    contas = contratos.somar_zip(z, 2026, "2026-03-09")
    cf.ficheiro(b, contas, 2026)
    contas.entidades["501413197"]["n"] += 1
    with pytest.raises(cf.NaoBateCerto, match="501413197"):
        cf.ficheiro(b, contas, 2026)


def test_se_nao_bater_certo_refaz_as_contas_e_so_depois_desiste(monkeypatch, tmp_path):
    vezes = []

    class C:
        lista, feitas = {}, Counter(a=1)
        erros: list = []

    def conferir(_):
        c = C()
        c.erros = ["totais: um erro"] if len(vezes) < conferir.falha else []
        vezes.append(1)
        return c

    monkeypatch.setattr(cf, "conferir", conferir)
    feitas = []
    monkeypatch.setattr(cf, "reparar", lambda p: feitas.append(p))
    conferir.falha = 1
    assert cf.conferir_e_reparar(tmp_path) and feitas == [tmp_path]
    vezes.clear()
    conferir.falha = 9
    assert not cf.conferir_e_reparar(tmp_path)


# ---- Os nomes trocados ----

def test_um_nome_trocado_no_ficheiro_corrige_se_pelo_portal():
    portal = {"600000001": Counter({"Universidade de Fictícia": 9, "Universidade de Fictícia - Serviços": 2}), "600000002": Counter({"Direção-Geral das Coisas Novas": 4}),
              "600000004": Counter({"Município de Cima": 1})}
    site = {"600000001": "Universidade de Fictícia", "600000002": "Instituto Antigo das Coisas", "600000003": "Município de Baixo", "600000004": "Município de Cima", "600000005": "Faz Cultura"}
    ficheiro = {"600000001": Counter({"Universidade de Fictícia - Faculdade de Letras": 90}),  # o nome de uma unidade
                "600000002": Counter({"Direção-Geral das Coisas Novas, IP": 12}),  # mudou mesmo de nome: o portal também o diz
                "600000003": Counter({"CÂMARA MUNICIPAL DE BAIXO": 8}),  # o mesmo, escrito de outra maneira
                "600000004": Counter({"Almeida & Almeida, S.A.": 5}),  # o nome de outra pessoa
                "600000005": Counter({"Faz Cultura - Empresa Municipal, EM": 5})}  # sem contratos no portal e com palavras em comum
    assert nm.trocados(ficheiro, portal, site) == {"600000001": ["Universidade de Fictícia", "Universidade de Fictícia - Faculdade de Letras"], "600000004": ["Município de Cima", "Almeida & Almeida, S.A."]}


def test_os_nomes_encontrados_passam_a_usar_se(tmp_path):
    (tmp_path / "base-2026-01a.json").write_text(json.dumps({"ano": 2026, "ate": "", "nomes": [["600000004", "Município de Cima"]], "textos": [""], "contratos": [["1", "", "", 0, 0, 0, "", 0, 0, 0, 0, []]]}))
    try:
        nm.apurar(tmp_path, {"600000004": Counter({"Almeida & Almeida, S.A.": 5})})
        assert contratos.nome_certo("600000004", "Almeida & Almeida, S.A.") == "Município de Cima" and json.loads((tmp_path / nm.SAIDA).read_text())["certos"]
        nm.apurar(tmp_path, {"600000004": Counter({"Município de Cima": 5})})  # o ficheiro seguinte já o traz certo
        assert json.loads((tmp_path / nm.SAIDA).read_text())["certos"] == {} and contratos.nome_certo("600000004", "Município de Cima - Obras") == "Município de Cima - Obras"
    finally:
        contratos.usar_nomes(None)


@pytest.mark.parametrize("nome,e", [("Munícipio de Fafe", "Fafe"), ("MUNICÍPIO DO PORTO", "PORTO"), ("Câmara Municipal da Calheta", "Calheta"), ("Municípia, Empresa de Cartografia", None), ("Serviços Municipalizados de Faro", None)])
def test_o_municipio_reconhece_se_com_o_acento_trocado(nome, e):
    m = contratos.MUNICIPIO.match(nome)
    assert (m and m[1]) == e
