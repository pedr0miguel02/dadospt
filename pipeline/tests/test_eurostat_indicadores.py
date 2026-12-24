import json

import httpx

from pipeline import eurostat_indicadores as eu
from pipeline.rede import Cliente

INDICE = "title\tcode\ttype\tlast update of data\tlast table structure change\tdata start\tdata end\n" + "".join(
    f'"Tabela {i}"\ttab{i:05d}\ttable\t01.01.2026\t\t2010\t2025\n' for i in range(1100)
) + '"Risco"\tsdg_01_10\ttable\t20.11.2026\t\t2015\t2025\n"Base"\tEI_BSSI_M_R2\tdataset\t27.11.2026\t\t2000-01\t2026-11\n'

# JSON-stat: indic (1) × geo (3: PT, ES, US) × time (2)
DOC = {
    "label": "Economic sentiment", "updated": "2026-11-27",
    "id": ["indic", "geo", "time"], "size": [1, 3, 2],
    "dimension": {
        "indic": {"label": "Indicator", "category": {"index": {"BS-ESI-I": 0}, "label": {"BS-ESI-I": "Economic sentiment indicator"}}},
        "geo": {"label": "Geo", "category": {"index": {"PT": 0, "ES": 1, "US": 2}, "label": {"PT": "Portugal", "ES": "Spain", "US": "United States"}}},
        "time": {"label": "Time", "category": {"index": {"2026-10": 0, "2026-11": 1}}},
    },
    "value": {"0": 100.5, "1": 101.2, "2": 99.0, "4": 80.0},  # o 80,0 é dos EUA
    "status": {"1": "p", "2": "d", "3": "e|C"},
}

CATALOGO = {"indicadores": {
    "sdg_01_10": {"tabela": "sdg_01_10", "nome": "Risco de pobreza ou exclusão social"},
    "teibs010": {"dataset": "ei_bssi_m_r2", "filtros": {"indic": "BS-ESI-I", "s_adj": ["SA"]}, "desde": "2000-01", "nome": "Sentimento"},
}}


def test_datas_do_indice_tabelas_e_bases():
    d = eu.datas_do_indice(INDICE)
    assert d["sdg_01_10"] == "20.11.2026" and d["ei_bssi_m_r2"] == "27.11.2026"


def test_pedido_de_consulta_com_filtros_paises_e_inicio():
    url, params = eu.pedido_de(CATALOGO["indicadores"]["teibs010"])
    assert url.endswith("/data/ei_bssi_m_r2")
    assert ("indic", "BS-ESI-I") in params and ("s_adj", "SA") in params and ("sinceTimePeriod", "2000-01") in params
    assert ("geo", "PT") in params and ("geo", "EU27_2020") in params and ("geo", "US") not in params
    url, params = eu.pedido_de(CATALOGO["indicadores"]["sdg_01_10"])
    assert url.endswith("/data/sdg_01_10") and params == [("lang", "EN")]


def test_compactar_so_ue_e_sinais_uteis():
    c = eu.compactar(DOC)
    geo = [d for d in c["dimensoes"] if d["id"] == "geo"][0]
    assert [k for k, _ in geo["categorias"]] == ["ES", "PT"]  # pela ordem da UE; sem os EUA
    # Lista densa: indic(1) × geo(2: ES, PT) × time(2)
    assert c["valores"] == [99.0, None, 100.5, 101.2]
    # "p" e "e" ficam; "d" (definição diferente) e "|C" saem
    assert c["estados"] == {"3": "p", "1": "e"}
    assert eu.compactar({**DOC, "dimension": {**DOC["dimension"], "geo": {"category": {"index": {"ES": 0, "FR": 1, "US": 2}}}}}) is None


def _fabrica(pedidos):
    def tratar(req: httpx.Request) -> httpx.Response:
        pedidos.append(req.url)
        if "toc" in req.url.path:
            return httpx.Response(200, text=INDICE)
        return httpx.Response(200, json=DOC)
    return lambda: Cliente(transporte=httpx.MockTransport(tratar), dormir=lambda s: None)


def test_atualizar_so_pede_o_que_mudou(tmp_path):
    (tmp_path / "catalogo").mkdir()
    (tmp_path / "catalogo" / "eurostat-indicadores.json").write_text(json.dumps(CATALOGO), encoding="utf-8")
    pasta = tmp_path / "data" / "eurostat"
    pasta.mkdir(parents=True)
    (pasta / "antigo.json").write_text("{}", encoding="utf-8")
    pedidos = []
    contas = eu.atualizar(tmp_path, minutos=1, cliente_fabrica=_fabrica(pedidos))
    assert contas["gravados"] == 2 and contas["retirados"] == 1
    g = json.loads((pasta / "teibs010.json").read_text(encoding="utf-8"))
    assert g["codigo"] == "teibs010" and g["fonte"] == "ei_bssi_m_r2" and g["indice_atualizado"] == "27.11.2026"
    # Na volta seguinte, nada mudou no Eurostat: só se lê o índice
    pedidos.clear()
    contas = eu.atualizar(tmp_path, minutos=1, cliente_fabrica=_fabrica(pedidos))
    assert contas["iguais"] == 2 and contas["gravados"] == 0 and len(pedidos) == 1
    # A consulta mudou no catálogo: pede-se outra vez
    CATALOGO2 = json.loads(json.dumps(CATALOGO))
    CATALOGO2["indicadores"]["teibs010"]["desde"] = "2010-01"
    (tmp_path / "catalogo" / "eurostat-indicadores.json").write_text(json.dumps(CATALOGO2), encoding="utf-8")
    contas = eu.atualizar(tmp_path, minutos=1, cliente_fabrica=_fabrica(pedidos))
    assert contas["gravados"] == 1 and contas["iguais"] == 1
