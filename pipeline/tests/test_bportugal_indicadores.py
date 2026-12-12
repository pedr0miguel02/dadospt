import json

import httpx

from pipeline import bportugal_indicadores as bp
from pipeline.rede import Cliente

META = [{"id": 12560943, "label": "Execução orçamental das administrações públicas - saldo", "description": "Saldo acumulado",
         "obs_updated_at": "2026-12-03T10:30:00Z", "dataset_id": "abc123", "domain_ids": [10]}]

DOC = {
    "class": "dataset", "label": "x",
    "id": ["40", "70", "29", "reference_date"], "size": [1, 1, 1, 3],
    "dimension": {
        "40": {"label": "Periodicidade", "category": {"index": {"1": 0}, "label": {"1": "Mensal"}}},
        "70": {"label": "Unidade de medida", "category": {"index": {"7": 0}, "label": {"7": "Milhões de euros"}}},
        "29": {"label": "Métrica", "category": {"index": {"3": 0}, "label": {"3": "Valores acumulados desde o início do ano (YTD)"}}},
        "reference_date": {"label": "Data", "category": {"index": {"2026-08-31": 0, "2026-09-30": 1, "2026-10-31": 2}}},
    },
    "value": [100.5, None, 120.0],
    "status": ["F", "F", "E"],
}

CATALOGO = {"grupos": {}, "unidades": {}, "indicadores": {"12560943": {"nome": "Saldo", "tema": "financas-publicas", "assunto": "Execução orçamental"}}}


def test_compactar_periodos_do_site_e_sem_estimativas():
    c = bp.compactar(DOC, META[0])
    assert c["freq"] == "mensal" and c["unidade"] == "Milhões de euros" and c["metrica"].startswith("Valores acumulados")
    # Outubro vem como estimativa ("E"): não se guarda
    assert c["pontos"] == [["2026-08", 100.5, ""]]


def _fabrica(pedidos):
    def tratar(req: httpx.Request) -> httpx.Response:
        pedidos.append(req.url)
        if req.url.path.endswith("/series/"):
            return httpx.Response(200, json=META)
        return httpx.Response(200, json=DOC)
    return lambda: Cliente(transporte=httpx.MockTransport(tratar), dormir=lambda s: None)


def test_atualizar_so_pede_o_que_mudou(tmp_path):
    (tmp_path / "catalogo").mkdir()
    (tmp_path / "catalogo" / "bportugal-indicadores.json").write_text(json.dumps(CATALOGO), encoding="utf-8")
    pasta = tmp_path / "data" / "bportugal"
    pasta.mkdir(parents=True)
    (pasta / "1.json").write_text("{}", encoding="utf-8")
    pedidos = []
    contas = bp.atualizar(tmp_path, minutos=1, cliente_fabrica=_fabrica(pedidos))
    assert contas["gravadas"] == 1 and contas["retiradas"] == 1
    assert pedidos[1].path == "/data/v1/domains/10/datasets/abc123/"
    pedidos.clear()
    contas = bp.atualizar(tmp_path, minutos=1, cliente_fabrica=_fabrica(pedidos))
    assert contas["iguais"] == 1 and len(pedidos) == 1  # só os metadados
