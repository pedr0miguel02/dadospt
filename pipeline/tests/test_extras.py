"""As outras recolhas (python -m pipeline extras): migrações, balcões, Orçamento aprovado e águas balneares."""

from importlib import import_module
from inspect import signature
from types import SimpleNamespace

import pytest

from pipeline import aguas_balneares, extras, migracoes, orcamento_estado, servicos_publicos


def test_todas_as_recolhas_se_podem_chamar_da_mesma_maneira():
    # extras.recolher chama cada módulo com forcar=…; um que não o aceite falha todos os dias
    sem = [m for m in extras.RECOLHAS if "forcar" not in signature(import_module(f"pipeline.{m}").recolher).parameters]
    assert sem == []


def test_le_se_logo_o_que_o_ine_atualizou(tmp_path, monkeypatch):
    from pipeline import desporto

    saida = tmp_path / "desporto.json"
    monkeypatch.setattr(desporto, "SAIDA", saida)
    saida.write_text('{"atualizado": "2026-12-22T06:20:00+00:00"}', encoding="utf-8")
    assert not extras.ine_atualizou(desporto, {"0014367": "2026-12-21", "9999999": "2026-12-23"})  # nada depois da leitura
    assert extras.ine_atualizou(desporto, {"0014367": "2026-12-22"})  # no mesmo dia, depois das 11h
    saida.write_text('{"atualizado": "2026-12-22T14:20:00Z"}', encoding="utf-8")
    assert not extras.ine_atualizou(desporto, {"0014367": "2026-12-22"})  # já se leu depois de sair
    assert not extras.ine_atualizou(desporto, {})  # sem catálogo, fica o ritmo normal


def test_uma_fonte_parada_nao_leva_o_tempo_das_outras(monkeypatch, capsys):
    import time

    def parada(forcar=False):
        try:
            time.sleep(30)
        except Exception:  # noqa: BLE001 — os módulos apanham quase tudo; o limite tem de passar na mesma
            return True

    modulos = {"parada": SimpleNamespace(recolher=parada), "boa": SimpleNamespace(recolher=lambda forcar=False: True)}
    monkeypatch.setattr(extras, "RECOLHAS", {"parada": "Fonte parada", "boa": "Fonte boa"})
    monkeypatch.setattr(extras, "import_module", lambda nome, _pacote: modulos[nome.strip(".")])
    monkeypatch.setattr(extras, "ine_atualizou", lambda *_: False)
    inicio = time.monotonic()
    assert extras.recolher(limite=1) == {"parada": None, "boa": True}
    assert time.monotonic() - inicio < 5
    assert "Fonte parada: a recolha passou de" in capsys.readouterr().out


# --- Migrações (Eurostat, JSON-stat) --------------------------------------------------------------

def _doc(valores, status=None):
    """Um JSON-stat pequeno: cidadania × tempo."""
    return {
        "id": ["citizen", "time"],
        "size": [3, 2],
        "dimension": {
            "citizen": {"category": {"index": {"TOTAL": 0, "BR": 1, "PT": 2}}},
            "time": {"category": {"index": {"2024": 0, "2025": 1}}},
        },
        "value": valores,
        "status": status or {},
    }


def test_celulas_sem_estimativas():
    cels = migracoes.celulas(_doc({"0": 100, "1": 110, "2": 40, "3": 50, "5": 9}, {"3": "e"}))
    chaves = {(c["citizen"], c["time"]): v for c, v in cels}
    assert chaves[("TOTAL", "2025")] == 110
    assert ("BR", "2025") not in chaves  # estimativa: fica de fora
    assert chaves[("PT", "2025")] == 9


def test_simples_sem_portugal_na_lista_de_paises():
    cels = migracoes.celulas(_doc({"0": 100, "1": 110, "2": 40, "3": 50, "4": 3, "5": 9}))
    r = migracoes.simples(cels)
    assert r["ano"] == "2025" and r["total"] == 110
    assert r["paises"] == {"BR": 50}


# --- Lojas do Cidadão e Espaços Cidadão ----------------------------------------------------------

def test_balcoes_abertos_e_sabado():
    assert servicos_publicos._aberto("Aberta") and servicos_publicos._aberto(" aberto ")
    assert not servicos_publicos._aberto("Em Obra")
    assert servicos_publicos._sabado("2ª a 6ª das 09:00 às 17:00; Sábado das 09:00 às 13:00")
    assert not servicos_publicos._sabado("2ª a 6ª das 09:00 às 16:00")


# --- Orçamento do Estado aprovado (Entidade Orçamental) -----------------------------------------

def test_orcamento_funcional():
    linhas = [
        ["Ano", "Código", "Descrição", "Orçamento Aprovado"],
        *[[2026.0, f"{i:02d}", f"FUNÇÃO {i}", 1000.0 + i] for i in range(1, 11)],
        [2026.0, "99", "DIFERENÇAS DE CONSOLIDAÇÃO", 0.5],
    ]
    ano, f = orcamento_estado.ler(linhas, "funcional")
    assert ano == 2026 and len(f) == 11 and f[0] == {"c": "01", "n": "FUNÇÃO 1", "v": 1001.0}


def test_orcamento_indicadores_e_anos_misturados():
    linhas = [["Ano", "Indicador", "Orçamento Aprovado"], ["2026", "SALDO GLOBAL", "-8228,4"], ["2026", "DESPESA EFETIVA", 104249.0]]
    assert orcamento_estado.ler(linhas, "ac") == (2026, {"SALDO GLOBAL": -8228.4, "DESPESA EFETIVA": 104249.0})
    with pytest.raises(ValueError):
        orcamento_estado.ler(linhas + [["2025", "RECEITA EFETIVA", 1.0]], "ac")


@pytest.mark.parametrize("publicado, esperado_saldo, esperado_divida", [
    # Em percentagem
    ({"SALDO GLOBAL (CN)": -9132.0, "SALDO GLOBAL (CN) (%PIB)": -4.3, "DÍVIDA DE MAASTRICHT": 276256.9, "DÍVIDA DE MAASTRICHT (% PIB)": 130.9}, -4.3, 130.9),
    # Em fração (como no Orçamento para 2026)
    ({"SALDO GLOBAL (CN)": 262.59, "SALDO GLOBAL (CN) (%PIB)": 0.001, "DÍVIDA DE MAASTRICHT": 281530.7, "DÍVIDA DE MAASTRICHT (% PIB)": 0.878}, 0.1, 87.8),
    # Saldo pequeno em percentagem, dívida em percentagem (Orçamento para 2024)
    ({"SALDO GLOBAL (CN)": 529.5, "SALDO GLOBAL (CN) (%PIB)": 0.192, "DÍVIDA DE MAASTRICHT": 273400.9, "DÍVIDA DE MAASTRICHT (% PIB)": 98.884}, 0.2, 98.9),
])
def test_orcamento_percentagens_do_pib(publicado, esperado_saldo, esperado_divida):
    r = orcamento_estado.percentagens(publicado)
    assert r["SALDO GLOBAL (CN) (%PIB)"] == esperado_saldo
    assert r["DÍVIDA DE MAASTRICHT (% PIB)"] == esperado_divida


# --- Águas balneares (INE) -----------------------------------------------------------------------

META = {"Dimensoes": {"Descricao_Dim": [
    {"dim_num": "1", "abrv": "Período de referência dos dados"},
    {"dim_num": "2", "abrv": "Localização geográfica (NUTS - 2024)"},
    {"dim_num": "3", "abrv": "Tipo de água balnear"},
    {"dim_num": "4", "abrv": "Classes de qualidade"},
]}}


def test_aguas_dimensoes():
    assert aguas_balneares.dimensoes(META) == (3, 4)


def _linha(geo, classe, valor, ano="2025", estimativa=False):
    return SimpleNamespace(dimensoes={"geocod": geo, "dim_3": "T", "dim_4": classe}, periodo_bruto=ano, valor=valor, estimativa=estimativa)


def test_aguas_ler_concelhos_e_pais():
    linhas = [
        _linha("PT", "1", 600.0), _linha("PT", "T", 682.0),
        _linha("1111601", "1", 12.0),   # NUTS com o município
        _linha("0817", "1", 9.0),       # só o município
        _linha("16", "1", 300.0),       # região: não entra
        _linha("0817", "2", 1.0, estimativa=True),
        _linha("0817", "1", 7.0, ano="2024"),
    ]
    pais, concelhos = aguas_balneares.ler(linhas, 4, "2025")
    assert pais == {"1": 600.0, "T": 682.0}
    assert concelhos == {"1601": {"1": 12.0}, "0817": {"1": 9.0}}
