import yaml
from pathlib import Path

import pytest

from pipeline.catalogo import CatalogoInvalido, carregar

RAIZ = Path(__file__).resolve().parents[2]


def test_catalogo_do_projeto_e_valido():
    definicoes = carregar(RAIZ / "catalogo" / "series.yaml")
    com_pagina = [d for d in definicoes if d.slug]
    assert len(com_pagina) >= 16  # pelo menos os 16 indicadores do MVP


def test_series_confirmadas_nao_tem_codigos_provisorios():
    for d in carregar(RAIZ / "catalogo" / "series.yaml"):
        if not d.por_confirmar:
            assert "POR_CONFIRMAR" not in str(d.fonte.parametros), d.id


def test_detecta_ids_repetidos(tmp_path):
    entrada = """
series:
  - {id: a, nome: A, tema: economia, unidade: "%", tipo_valor: taxa, frequencia: mensal,
     polaridade: neutra, atraso_tipico_dias: 1, fonte: {adaptador: bce, entidade: BCE, parametros: {}}}
  - {id: a, nome: B, tema: economia, unidade: "%", tipo_valor: taxa, frequencia: mensal,
     polaridade: neutra, atraso_tipico_dias: 1, fonte: {adaptador: bce, entidade: BCE, parametros: {}}}
"""
    caminho = tmp_path / "s.yaml"
    caminho.write_text(entrada, encoding="utf-8")
    with pytest.raises(CatalogoInvalido, match="id repetido"):
        carregar(caminho)


def test_detecta_campos_desconhecidos(tmp_path):
    entrada = """
series:
  - {id: a, nome: A, tema: economia, unidade: "%", tipo_valor: taxa, frequencia: mensal,
     polaridade: neutra, atraso_tipico_dias: 1, frequência: mensal,
     fonte: {adaptador: bce, entidade: BCE, parametros: {}}}
"""
    caminho = tmp_path / "s.yaml"
    caminho.write_text(entrada, encoding="utf-8")
    with pytest.raises(CatalogoInvalido):
        carregar(caminho)


def test_serie_confirmada_exige_citacao_da_fonte():
    from pipeline.modelos import Definicao
    from tests.conftest import definicao
    base = definicao().model_dump()
    base["fonte"]["citacao"] = None
    with pytest.raises(Exception, match="citacao"):
        Definicao.model_validate(base)
    base["por_confirmar"] = True  # ainda por confirmar: pode faltar
    Definicao.model_validate(base)


def test_variantes_geram_series_e_grupos(tmp_path):
    cat = tmp_path / "series.yaml"
    cat.write_text("""
series:
  - id: europa.x
    nome: X
    tema: europa
    unidade: "%"
    tipo_valor: taxa
    frequencia: mensal
    polaridade: neutra
    atraso_tipico_dias: 1
    fonte: {adaptador: eurostat, entidade: Eurostat, citacao: Eurostat, parametros: {dataset: d}, seletor: {unit: A}}
    por_confirmar: false
    variantes: {dimensao: geo, titulo: Europa, incluir_base: false, valores: {PT: Portugal, ES: Espanha}}
  - id: pt.y
    slug: y
    pergunta: Y?
    nome: Y
    tema: economia
    unidade: "%"
    tipo_valor: taxa
    frequencia: trimestral
    polaridade: neutra
    atraso_tipico_dias: 1
    fonte: {adaptador: ine, entidade: INE, citacao: INE, parametros: {varcd: "1"}, seletor: {geocod: PT}}
    por_confirmar: false
    comparar_com: [europa.x]
    variantes: {dimensao: geocod, titulo: Regiões, valores: {"11": Norte, 1A: Grande Lisboa}}
""", encoding="utf-8")
    ds = {d.id: d for d in carregar(cat)}
    assert "europa.x" not in ds  # incluir_base: false
    assert ds["europa.x.es"].fonte.seletor == {"unit": "A", "geo": "ES"} and ds["europa.x.es"].rotulo == "Espanha"
    assert ds["pt.y.1a"].fonte.seletor == {"geocod": "1A"} and ds["pt.y.1a"].slug is None
    y = ds["pt.y"]
    assert [(g.titulo, g.ids) for g in y.grupos_comparacao] == [
        ("Regiões", ["pt.y.11", "pt.y.1a"]), ("Europa", ["europa.x.pt", "europa.x.es"]),
    ]


def test_comparar_sem_tira_series_do_grupo(tmp_path):
    variantes = ", variantes: {dimensao: cofog99, titulo: Funções, incluir_base: false, valores: {A: Saúde, B: Educação, C: Defesa}}"
    entrada = "series:\n" + _serie("f", "anual", variantes) \
        + _serie("p", "anual", ", comparar_com: [f], comparar_sem: [f.a]")
    caminho = tmp_path / "s.yaml"
    caminho.write_text(entrada, encoding="utf-8")
    p = {d.id: d for d in carregar(caminho)}["p"]
    assert [(g.titulo, g.ids) for g in p.grupos_comparacao] == [("Funções", ["f.b", "f.c"])]
    caminho.write_text("series:\n" + _serie("f", "anual", variantes) + _serie("p", "anual", ", comparar_com: [f], comparar_sem: [f.x]"), encoding="utf-8")
    with pytest.raises(CatalogoInvalido, match="comparar_sem"):
        carregar(caminho)


def test_vista_tem_de_apontar_para_serie_existente(tmp_path):
    from tests.conftest import definicao
    base = definicao().model_dump(exclude={"grupos_comparacao"})
    base["vistas"] = [{"serie": "nao.existe", "rotulo": "Índice"}]
    base["fonte"] = {k: v for k, v in base["fonte"].items()}
    (tmp_path / "s.yaml").write_text(yaml.safe_dump({"series": [base]}, allow_unicode=True), encoding="utf-8")
    with pytest.raises(CatalogoInvalido, match="vista"):
        carregar(tmp_path / "s.yaml")


def _serie(id_, freq, extra=""):
    return f"""  - {{id: {id_}, nome: X, tema: economia, unidade: "%", tipo_valor: taxa, frequencia: {freq},
     polaridade: neutra, atraso_tipico_dias: 1, fonte: {{adaptador: bce, entidade: BCE, parametros: {{}}}}{extra}}}
"""


def test_frequencias_resolvem_a_variante_correspondente(tmp_path):
    variantes = ", variantes: {dimensao: geo, valores: {ES: Espanha, DE: Alemanha}}"
    entrada = "series:\n" + _serie("t", "trimestral", ", frequencias: {semestral: false, anual: {serie: t.anual}}" + variantes) \
        + _serie("t.anual", "anual", variantes)
    caminho = tmp_path / "s.yaml"
    caminho.write_text(entrada, encoding="utf-8")
    por_id = {d.id: d for d in carregar(caminho)}
    assert por_id["t"].frequencias["anual"].serie == "t.anual"
    assert por_id["t.es"].frequencias["anual"].serie == "t.anual.es"
    assert por_id["t.de"].frequencias["semestral"] is False


def test_frequencias_exigem_serie_existente_e_metodo_quando_mais_alta(tmp_path):
    caminho = tmp_path / "s.yaml"
    caminho.write_text("series:\n" + _serie("m", "mensal", ", frequencias: {anual: {serie: nao.existe}}"), encoding="utf-8")
    with pytest.raises(CatalogoInvalido, match="inexistente"):
        carregar(caminho)
    caminho.write_text("series:\n" + _serie("m", "mensal", ", frequencias: {anual: {serie: m.media12}}") + _serie("m.media12", "mensal"), encoding="utf-8")
    with pytest.raises(CatalogoInvalido, match="indique o 'metodo'"):
        carregar(caminho)
    caminho.write_text("series:\n" + _serie("m", "mensal", ", frequencias: {anual: {serie: m.media12, metodo: fim}}") + _serie("m.media12", "mensal"), encoding="utf-8")
    assert len(carregar(caminho)) == 2


def test_frequencias_so_mais_baixas(tmp_path):
    caminho = tmp_path / "s.yaml"
    caminho.write_text("series:\n" + _serie("q", "trimestral", ", frequencias: {trimestral: false}"), encoding="utf-8")
    with pytest.raises(CatalogoInvalido, match="não é mais baixa"):
        carregar(caminho)


def test_taxas_de_variacao_nao_se_agregam_por_media():
    """No catálogo do projeto, nenhuma taxa de variação tem média como forma de mudar de frequência."""
    for d in carregar(RAIZ / "catalogo" / "series.yaml"):
        if d.taxa_de_variacao:
            assert d.agregacao != "media", d.id
            for v in d.frequencias.values():
                assert v is False or v.serie is not None, d.id


def _catalogo_com_sufixos(tmp_path, sufixos):
    cat = tmp_path / "series.yaml"
    cat.write_text(f"""
series:
  - id: pt.j
    slug: j
    pergunta: J?
    nome: J
    tema: economia
    unidade: "%"
    tipo_valor: taxa
    frequencia: mensal
    polaridade: neutra
    atraso_tipico_dias: 1
    fonte: {{adaptador: bce, entidade: BCE, citacao: BCE, parametros: {{fluxo: IRS, chave: x}}, seletor: {{REF_AREA: PT}}}}
    por_confirmar: false
    variantes: {{dimensao: REF_AREA, titulo: Europa, valores: {{U2: Zona Euro, GR: Grécia, ES: Espanha}}, sufixos: {sufixos}}}
""", encoding="utf-8")
    return cat


def test_sufixos_das_variantes_mudam_o_id_mas_nao_o_seletor(tmp_path):
    ds = {d.id: d for d in carregar(_catalogo_com_sufixos(tmp_path, "{U2: ea, GR: el}"))}
    assert ds["pt.j.ea"].fonte.seletor == {"REF_AREA": "U2"} and ds["pt.j.ea"].rotulo == "Zona Euro"
    assert ds["pt.j.el"].fonte.seletor == {"REF_AREA": "GR"}
    assert "pt.j.es" in ds and "pt.j.gr" not in ds
    assert ds["pt.j"].grupos_comparacao[0].ids == ["pt.j.ea", "pt.j.el", "pt.j.es"]


def test_sufixos_das_variantes_sao_validados(tmp_path):
    with pytest.raises(CatalogoInvalido):
        carregar(_catalogo_com_sufixos(tmp_path, "{XX: ea}"))      # código que não existe
    with pytest.raises(CatalogoInvalido):
        carregar(_catalogo_com_sufixos(tmp_path, "{GR: es}"))      # repete o id de Espanha


def test_variantes_descontinuadas_ficam_marcadas(tmp_path):
    cat = tmp_path / "series.yaml"
    cat.write_text("""
series:
  - id: pt.c
    nome: C
    tema: economia
    unidade: "%"
    tipo_valor: taxa
    frequencia: mensal
    polaridade: neutra
    atraso_tipico_dias: 1
    fonte: {adaptador: ine, entidade: INE, citacao: INE, parametros: {varcd: "1"}, seletor: {dim_3: T}}
    por_confirmar: false
    variantes: {dimensao: geocod, valores: {GB: Reino Unido, XU: Reino Unido sem a Irlanda do Norte}, descontinuadas: [GB]}
""", encoding="utf-8")
    ds = {d.id: d for d in carregar(cat)}
    assert ds["pt.c.gb"].descontinuada and not ds["pt.c.xu"].descontinuada and not ds["pt.c"].descontinuada
    cat.write_text(cat.read_text(encoding="utf-8").replace("descontinuadas: [GB]", "descontinuadas: [FR]"), encoding="utf-8")
    with pytest.raises(CatalogoInvalido):
        carregar(cat)


def test_variantes_do_bpstat_mudam_o_numero_da_serie(tmp_path):
    cat = tmp_path / "series.yaml"
    cat.write_text("""
series:
  - id: pt.s
    nome: S
    tema: economia
    unidade: "milhões de euros"
    tipo_valor: nivel
    frequencia: mensal
    polaridade: neutra
    atraso_tipico_dias: 1
    fonte: {adaptador: bpstat, entidade: Banco de Portugal, citacao: BdP, parametros: {serie: "1"}}
    por_confirmar: false
    variantes: {dimensao: serie, incluir_base: false, valores: {"12509679": Espanha}, sufixos: {"12509679": espanha}}
""", encoding="utf-8")
    ds = {d.id: d for d in carregar(cat)}
    v = ds["pt.s.espanha"]
    assert v.fonte.parametros["serie"] == "12509679"
    assert v.fonte.url_publica == "https://bpstat.bportugal.pt/serie/12509679"
    assert "série 12509679" in v.fonte.citacao


def test_variantes_com_nome_proprio(tmp_path):
    cat = tmp_path / "series.yaml"
    cat.write_text("""
series:
  - id: pt.e
    nome: Exportações de bens por destino
    tema: economia
    unidade: "milhões de euros"
    tipo_valor: nivel
    frequencia: anual
    polaridade: neutra
    atraso_tipico_dias: 1
    fonte: {adaptador: ine, entidade: INE, citacao: INE, parametros: {varcd: "1"}, seletor: {dim_3: T}}
    por_confirmar: false
    variantes: {dimensao: geocod, incluir_base: false, valores: {ES: Espanha}, nome: "Exportações de bens de Portugal, destino: {rotulo}"}
""", encoding="utf-8")
    ds = {d.id: d for d in carregar(cat)}
    assert ds["pt.e.es"].nome == "Exportações de bens de Portugal, destino: Espanha"
    cat.write_text(cat.read_text(encoding="utf-8").replace("destino: {rotulo}", "destino"), encoding="utf-8")
    with pytest.raises(CatalogoInvalido):
        carregar(cat)
