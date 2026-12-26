import json

import httpx

from pipeline import mapas_ine
from pipeline.mapas_ine import atualizar, nivel_mais_fino, unidade_do_site
from pipeline.rede import Cliente

CATALOGO = {"periodicidades": ["Anual"], "subtemas": [["População", "Óbitos"]],
            "indicadores": [["0000099", "Óbitos (N.º)", 0, 0, 6, "S7A2025", "2026-06-01", 0, "Local de residência"]]}


def _cat(num, cod, dsg, ordem):
    return {f"Dim_Num{num}_{cod}": [{"dim_num": str(num), "categ_cod": cod, "categ_dsg": dsg, "categ_ord": str(ordem), "categ_nivel": "1"}]}


META = {
    "IndicadorCod": "0000099", "IndicadorNome": "Óbitos (N.º) por Local de residência e Sexo; Anual - INE, Estatísticas vitais",
    "Periodic": "Anual", "UnidadeMedida": "Número (N.º)", "Potencia10": "0", "PrecisaoDecimal": "0",
    "Dimensoes": {
        "Descricao_Dim": [{"dim_num": "1", "abrv": "Período"}, {"dim_num": "2", "abrv": "Local de residência (NUTS - 2024)"}, {"dim_num": "3", "abrv": "Sexo"}],
        "Categoria_Dim": [
            _cat(1, "S7A2024", "2024", 20240101), _cat(1, "S7A2025", "2025", 20250101),
            _cat(2, "PT", "Portugal", 1), _cat(2, "16D0101", "Águeda", 2), _cat(2, "16D0102", "Albergaria-a-Velha", 3),
            _cat(2, "1840201", "Aljustrel", 4),
            _cat(3, "T", "Total", 1), _cat(3, "1", "Homens", 2),
        ],
    },
}


def _reg(geo, valor, sinal=None):
    r = {"geocod": geo, "dim_3": "T", "valor": str(valor), "ind_string": str(valor)}
    if sinal:
        r["sinal_conv"] = sinal
    return r


VALORES = {"IndicadorCod": "0000099", "Dados": {
    "2024": [_reg("PT", 60), _reg("16D0101", 30), _reg("16D0102", 20), _reg("1840201", 10)],
    # Em 2025 a soma não confere com o total (estimativa de Aljustrel fica de fora): só entra no mapa
    "2025": [_reg("PT", 66), _reg("16D0101", 32), _reg("16D0102", 21), _reg("1840201", 13, "e")],
}, "Sucesso": {"Verdadeiro": [{"Msg": "OK"}]}}


def _fabrica(pedidos):
    def tratar(r: httpx.Request):
        pedidos.append(r.url)
        if "pindicaMeta" in r.url.path:
            return httpx.Response(200, json=[META])
        return httpx.Response(200, json=[VALORES])
    return lambda: Cliente(transporte=httpx.MockTransport(tratar), dormir=lambda s: None)


def test_unidade_e_nivel():
    assert unidade_do_site("Número (N.º)", 0) == ""
    assert unidade_do_site("Euro (€)", 6) == "milhões de euros"
    assert unidade_do_site("Percentagem (%)", 0) == "%"
    assert unidade_do_site("Percentagem (%)", 3) == "%"
    assert unidade_do_site("Quilowatt hora/ Consumidor (kWh/ cons.)", 0) == "kWh por consumidor"
    assert unidade_do_site("Número/ Habitante (N.º/ hab.)", 0) == "por habitante"
    assert unidade_do_site("Euro/ Metro quadrado (€/ m²)", 0) == "euros por m²"
    assert unidade_do_site("Minuto (min)", 3) == "milhares de minutos"
    # Escalas e unidades corrigidas (web/lib/ine-correcoes.json)
    assert unidade_do_site("Euro (€)", 0, "0013800") == "milhares de euros"
    assert unidade_do_site("Normal metro cúbico (Nm³)", 0, "0014154") == "milhares de m³ normais"
    assert unidade_do_site("Tonelada equivalente de petróleo/ Euro (tep/ €)", 6, "0007257") == "tep por milhão de euros"
    assert nivel_mais_fino(["PT", "11", "12"]) is None  # poucas regiões


def test_atualizar_grava_mapa_e_distritos_que_conferem(tmp_path, monkeypatch):
    monkeypatch.setitem(mapas_ine.MINIMO_AREAS, "concelho", 3)
    monkeypatch.setitem(mapas_ine.ESPERADOS, ("concelho", None), 3)
    monkeypatch.setattr(mapas_ine, "NOMES", {"01": "Aveiro", "02": "Beja"})
    (tmp_path / "catalogo").mkdir()
    (tmp_path / "catalogo" / "ine-indicadores.json").write_text(json.dumps(CATALOGO), encoding="utf-8")
    (tmp_path / "data" / "mapas").mkdir(parents=True)
    (tmp_path / "data" / "mapas" / "ine.0000001.json").write_text("{}", encoding="utf-8")  # saiu do site
    pedidos = []
    contas = atualizar(tmp_path, minutos=1, cliente_fabrica=_fabrica(pedidos), codigos=["0000099"])
    assert contas["mapas"] == 1 and contas["distritos"] == 1 and contas["retirados"] == 1
    m = json.loads((tmp_path / "data" / "mapas" / "ine.0000099.json").read_text(encoding="utf-8"))
    assert m["nivel"] == "concelho" and m["periodos"] == ["2024"]  # 2025 só tem 2 de 3 concelhos (sem a estimativa)
    assert m["valores"]["2024"] == {"0101": 30.0, "0102": 20.0, "0201": 10.0} and m["total"]["2024"] == 60.0
    pedido = [u for u in pedidos if "pindica.jsp" in u.path][0]
    assert "Dim2" not in pedido.params and pedido.params["Dim3"] == "T"
    d = json.loads((tmp_path / "data" / "distritos" / "ine.0000099.json").read_text(encoding="utf-8"))
    assert d["metodo"] == "soma_concelhos" and d["periodos"] == ["2024"]
    assert {x["codigo"]: x["valores"]["2024"] for x in d["distritos"]} == {"01": 50.0, "02": 10.0}


def test_regioes_no_mesmo_pedido_e_distritos_diretos(tmp_path, monkeypatch):
    """Um indicador por concelho dá também as regiões NUTS III; um publicado por distrito dá os
    distritos tal como o INE os publica (método direto). Valores fictícios."""
    monkeypatch.setitem(mapas_ine.MINIMO_AREAS, "concelho", 3)
    monkeypatch.setitem(mapas_ine.MINIMO_AREAS, "nuts3", 2)
    monkeypatch.setitem(mapas_ine.ESPERADOS, ("concelho", None), 3)
    monkeypatch.setitem(mapas_ine.ESPERADOS, ("nuts3", "2024"), 2)
    monkeypatch.setattr(mapas_ine, "NOMES", {"01": "Aveiro", "20": "Região Autónoma dos Açores"})
    regioes = [_cat(2, "191", "Região de Coimbra", 5), _cat(2, "1D1", "Oeste", 6)]
    meta = {**META, "Dimensoes": {**META["Dimensoes"], "Categoria_Dim": META["Dimensoes"]["Categoria_Dim"] + regioes}}
    valores = {**VALORES, "Dados": {"2024": VALORES["Dados"]["2024"] + [_reg("191", 50), _reg("1D1", 10)]}}
    meta_d = {**META, "IndicadorCod": "0000098", "Dimensoes": {**META["Dimensoes"], "Categoria_Dim": [
        _cat(1, "S7A2025", "2025", 20250101), _cat(2, "PT", "Portugal", 1), _cat(2, "1", "Continente", 2),
        _cat(2, "01", "Aveiro", 3), _cat(2, "2", "Região Autónoma dos Açores", 4), _cat(3, "T", "HM", 1)]}}
    valores_d = {"IndicadorCod": "0000098", "Dados": {"2025": [_reg("PT", 9), _reg("1", 7), _reg("01", 7), _reg("2", 2)]}}
    pedidos = []

    def tratar(r: httpx.Request):
        pedidos.append(r.url)
        d = r.url.params.get("varcd") == "0000098"
        if "pindicaMeta" in r.url.path:
            return httpx.Response(200, json=[meta_d if d else meta])
        return httpx.Response(200, json=[valores_d if d else valores])

    (tmp_path / "catalogo").mkdir()
    (tmp_path / "catalogo" / "ine-indicadores.json").write_text(json.dumps(CATALOGO), encoding="utf-8")
    fabrica = lambda: Cliente(transporte=httpx.MockTransport(tratar), dormir=lambda s: None)  # noqa: E731
    contas = atualizar(tmp_path, minutos=1, cliente_fabrica=fabrica, codigos=["0000099"], codigos_distritos=["0000098"])
    assert contas["mapas"] == 1 and contas["regioes"] == 1 and contas["distritos"] == 1
    r = json.loads((tmp_path / "data" / "mapas" / "ine.0000099.regioes.json").read_text(encoding="utf-8"))
    assert r["id"] == "ine.0000099.regioes" and r["nivel"] == "nuts3" and r["valores"]["2024"] == {"191": 50.0, "1D1": 10.0}
    # Sem a lista das áreas (o INE recusa centenas de códigos de uma vez)
    assert all("Dim2" not in u.params for u in pedidos if "pindica.jsp" in u.path)
    d = json.loads((tmp_path / "data" / "distritos" / "ine.0000098.json").read_text(encoding="utf-8"))
    assert d["metodo"] == "direto" and {x["codigo"]: x["valores"]["2025"] for x in d["distritos"]} == {"01": 7.0, "20": 2.0}


def test_anos_letivos_nuts_antigas_e_erros_nao_param(tmp_path, monkeypatch):
    """Anos letivos ("2013 / 2014") contam pelo ano em que acabam; regiões com códigos de outras NUTS
    (ex.: as de 2002) não dão mapa por região; um indicador que falha não para os seguintes."""
    monkeypatch.setitem(mapas_ine.MINIMO_AREAS, "concelho", 3)
    monkeypatch.setitem(mapas_ine.MINIMO_AREAS, "nuts3", 2)
    monkeypatch.setitem(mapas_ine.ESPERADOS, ("concelho", None), 3)
    monkeypatch.setitem(mapas_ine.ESPERADOS, ("nuts3", "2013"), 2)
    letivo = {**META, "Dimensoes": {**META["Dimensoes"], "Categoria_Dim": [
        _cat(1, "7A2014_3", "2013 / 2014", 20130901),
        *[c for c in META["Dimensoes"]["Categoria_Dim"] if not next(iter(c)).startswith("Dim_Num1_")],
        _cat(2, "113", "Ave (NUTS 2002)", 7), _cat(2, "16B", "Oeste", 8)]}}
    valores = {"IndicadorCod": "0000099", "Dados": {"2013 / 2014": [
        _reg("PT", 60), _reg("16D0101", 30), _reg("16D0102", 20), _reg("1840201", 10), _reg("113", 25), _reg("16B", 35)]}}

    def tratar(r: httpx.Request):
        if r.url.params.get("varcd") == "0000097":
            return httpx.Response(200, json=[{"IndicadorCod": "0000097", "Periodic": "Anual"}])  # sem dimensões: falha
        if "pindicaMeta" in r.url.path:
            return httpx.Response(200, json=[letivo])
        return httpx.Response(200, json=[valores])

    (tmp_path / "catalogo").mkdir()
    (tmp_path / "catalogo" / "ine-indicadores.json").write_text(json.dumps(CATALOGO), encoding="utf-8")
    fabrica = lambda: Cliente(transporte=httpx.MockTransport(tratar), dormir=lambda s: None)  # noqa: E731
    contas = atualizar(tmp_path, minutos=1, cliente_fabrica=fabrica, codigos=["0000097", "0000099"])
    m = json.loads((tmp_path / "data" / "mapas" / "ine.0000099.json").read_text(encoding="utf-8"))
    assert m["frequencia"] == "letivo" and m["periodos"] == ["2014"]
    assert not (tmp_path / "data" / "mapas" / "ine.0000099.regioes.json").exists()  # "113" não é das NUTS 2013
    assert contas["mapas"] == 1
