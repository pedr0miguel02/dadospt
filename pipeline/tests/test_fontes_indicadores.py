import json

from pipeline import fontes_indicadores as fi
from pipeline.adapters import Linha, Tabela

CATALOGO = {"grupos": {}, "unidades": {}, "indicadores": {
    "bce.cambio.gbp": {"adaptador": "bce", "parametros": {"fluxo": "EXR"}, "seletor": {"moeda": "GBP"}, "freq": "mensal",
                       "entidade": "Banco Central Europeu", "url_publica": "https://data.ecb.europa.eu/", "serie_fonte": "EXR GBP"},
    "bce.cambio.chf": {"adaptador": "bce", "parametros": {"fluxo": "EXR"}, "seletor": {"moeda": "CHF"}, "freq": "mensal"},
}}


def _tabela():
    return Tabela(linhas=[
        Linha(dimensoes={"moeda": "GBP"}, periodo_bruto="2026-10", valor=0.84),
        Linha(dimensoes={"moeda": "GBP"}, periodo_bruto="2026-09", valor=0.83, provisorio=True),
        Linha(dimensoes={"moeda": "GBP"}, periodo_bruto="2026-11", valor=0.85, estimativa=True),
        Linha(dimensoes={"moeda": "CHF"}, periodo_bruto="2026-10", valor=0.93),
    ])


class _ClienteFalso:
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def test_um_pedido_por_fonte_valores_ordenados_e_sem_estimativas(tmp_path, monkeypatch):
    (tmp_path / "catalogo").mkdir()
    (tmp_path / "catalogo" / "fontes-indicadores.json").write_text(json.dumps(CATALOGO), encoding="utf-8")
    pasta = tmp_path / "data" / "fontes"
    pasta.mkdir(parents=True)
    (pasta / "retirado.json").write_text("{}", encoding="utf-8")
    pedidos = []

    def adaptador(cliente, parametros, contexto):
        pedidos.append(parametros)
        return _tabela()

    monkeypatch.setattr(fi, "obter_adaptador", lambda nome: adaptador)
    contas = fi.atualizar(tmp_path, minutos=1, cliente_fabrica=_ClienteFalso)
    assert contas["gravados"] == 2 and contas["retirados"] == 1
    assert len(pedidos) == 1  # os dois indicadores partilham o mesmo pedido
    gbp = json.loads((pasta / "bce.cambio.gbp.json").read_text(encoding="utf-8"))
    # Ordenado por período; novembro é uma estimativa e fica de fora
    assert gbp["pontos"] == [["2026-09", 0.83, "p"], ["2026-10", 0.84, ""]]
    assert gbp["entidade"] == "Banco Central Europeu" and gbp["url"].startswith("https://")

    contas = fi.atualizar(tmp_path, minutos=1, cliente_fabrica=_ClienteFalso)
    assert contas["iguais"] == 2 and contas["gravados"] == 0
