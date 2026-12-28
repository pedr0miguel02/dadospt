"""Testes de ponta a ponta do pipeline, com fontes simuladas."""

import json
from datetime import datetime, timezone

import httpx
import yaml

from pipeline import armazenamento
from pipeline.executar import executar
from pipeline.rede import Cliente

from .test_adaptadores import JSONSTAT_EUROSTAT


def _serie(id_, geo, **extra):
    base = {
        "id": id_,
        "nome": f"Teste {geo}",
        "tema": "europa",
        "unidade": "%",
        "tipo_valor": "taxa",
        "frequencia": "mensal",
        "polaridade": "alvo",
        "alvo": 2.0,
        "atraso_tipico_dias": 17,
        "validacao": {"minimo": -10, "maximo": 30},
        "fonte": {
            "adaptador": "eurostat",
            "entidade": "Eurostat",
            "parametros": {"dataset": "prc_hicp_manr", "filtros": {"geo": ["PT", "ES"]}},
            "seletor": {"geo": geo},
            "citacao": "Eurostat (teste)",
        },
        "por_confirmar": False,
    }
    base.update(extra)
    return base


def _projeto(tmp_path, series):
    (tmp_path / "catalogo").mkdir()
    (tmp_path / "catalogo" / "series.yaml").write_text(yaml.safe_dump({"series": series}, allow_unicode=True), encoding="utf-8")
    (tmp_path / "data" / "series").mkdir(parents=True)
    return tmp_path


def _fonte(respostas):
    pedidos = []
    seq = iter(respostas)

    def tratar(req):
        # Índices de atualização (Eurostat, BPstat): nestes testes não existem, e a execução
        # usa a janela de publicação. Não contam como pedidos de dados.
        if "catalogue/toc" in str(req.url) or "bpstat.bportugal.pt/data/v1/series/" in str(req.url):
            return httpx.Response(404, text="sem índice nos testes")
        pedidos.append(req)
        return next(seq)

    return Cliente(transporte=httpx.MockTransport(tratar), dormir=lambda s: None), pedidos


AGORA = datetime(2026, 9, 18, 7, 0, tzinfo=timezone.utc)


def test_um_pedido_serve_varias_series_e_grava_tudo(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT"), _serie("es.t", "ES")])
    cliente, pedidos = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])

    rel = executar(raiz, agora=AGORA, cliente=cliente)

    assert len(pedidos) == 1  # deduplicação
    assert rel.pedidos_feitos == 1
    pt = armazenamento.ler(raiz / "data", "pt.t")
    assert [o.valor for o in pt.observacoes] == [2.1, 2.3]
    assert pt.estado == "ok"
    assert pt.datas.ultimo_periodo == "2026-08"
    assert pt.datas.publicado_pela_fonte.startswith("2026-09-17")
    assert pt.datas.recolhido_em == "2026-09-18T07:00:00Z"
    assert pt.datas.proxima_publicacao_esperada == "2026-10-17"
    estado = json.loads((raiz / "data" / "estado.json").read_text(encoding="utf-8"))
    assert {s["id"] for s in estado["series"]} == {"pt.t", "es.t"}
    assert not rel.falhas


def test_primeira_recolha_fica_registada_e_nao_muda_depois(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT")])
    cliente, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=AGORA, cliente=cliente)
    pt = armazenamento.ler(raiz / "data", "pt.t")
    assert pt.datas.entrou_no_site == pt.datas.recolhido_em == "2026-09-18T07:00:00Z"

    cliente2, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=AGORA.replace(day=19), forcar=True, cliente=cliente2)
    assert armazenamento.ler(raiz / "data", "pt.t").datas.entrou_no_site == "2026-09-18T07:00:00Z"


def test_ficheiros_antigos_ficam_sem_o_campo_da_primeira_recolha(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT")])
    cliente, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=AGORA, cliente=cliente)
    caminho = raiz / "data" / "series" / "pt.t.json"
    dados = json.loads(caminho.read_text(encoding="utf-8"))
    del dados["datas"]["entrou_no_site"]
    caminho.write_text(json.dumps(dados), encoding="utf-8")

    cliente2, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=AGORA.replace(day=19), forcar=True, cliente=cliente2)
    assert "entrou_no_site" not in json.loads(caminho.read_text(encoding="utf-8"))["datas"]


def test_fora_da_janela_nao_contacta_a_fonte(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT")])
    cliente, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=AGORA, cliente=cliente)

    cliente2, pedidos2 = _fonte([])
    rel = executar(raiz, agora=datetime(2026, 9, 20, 7, tzinfo=timezone.utc), cliente=cliente2)
    assert pedidos2 == []
    assert rel.pedidos_feitos == 0
    assert "fora da janela" in rel.series[0].motivo


def test_fonte_em_baixo_mantem_o_ultimo_valor_valido(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT")])
    cliente, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=AGORA, cliente=cliente)

    cliente2, _ = _fonte([httpx.Response(503)] * 4)
    rel = executar(raiz, agora=AGORA.replace(day=19), forcar=True, cliente=cliente2)

    pt = armazenamento.ler(raiz / "data", "pt.t")
    assert [o.valor for o in pt.observacoes] == [2.1, 2.3]  # nada se perdeu
    assert pt.estado == "fonte_indisponivel"
    assert pt.datas.recolhido_em == "2026-09-18T07:00:00Z"  # data do último valor válido
    assert len(rel.falhas) == 1


def test_so_assinala_falhas_que_duram_tres_dias(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT")])
    cliente, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=AGORA, cliente=cliente)
    assert "falha_desde" not in (raiz / "data" / "series" / "pt.t.json").read_text(encoding="utf-8")

    # 1.ª falha: fica registada, mas a execução não é assinalada (pode ser um soluço).
    cliente2, _ = _fonte([httpx.Response(503)] * 4)
    rel = executar(raiz, agora=AGORA.replace(day=19), forcar=True, cliente=cliente2)
    assert len(rel.falhas) == 1 and not rel.alertas
    assert armazenamento.ler(raiz / "data", "pt.t").datas.falha_desde == "2026-09-19T07:00:00Z"

    # Continua a falhar dois dias depois: ainda não.
    cliente3, _ = _fonte([httpx.Response(503)] * 4)
    rel = executar(raiz, agora=AGORA.replace(day=21), forcar=True, cliente=cliente3)
    assert not rel.alertas
    assert armazenamento.ler(raiz / "data", "pt.t").datas.falha_desde == "2026-09-19T07:00:00Z"

    # Três dias depois da primeira falha: assinala.
    cliente4, _ = _fonte([httpx.Response(503)] * 4)
    rel = executar(raiz, agora=AGORA.replace(day=22), forcar=True, cliente=cliente4)
    assert [s.id for s in rel.alertas] == ["pt.t"]
    assert "a falhar há 3 dias ou mais" in rel.texto()
    # Sem página própria (sem slug): não deixa a execução "falhada"; vai para o resumo semanal.
    assert not rel.alertas_essenciais

    # A fonte volta: a falha apaga-se e o ficheiro deixa de ter o campo.
    cliente5, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    rel = executar(raiz, agora=AGORA.replace(day=23), forcar=True, cliente=cliente5)
    assert not rel.falhas
    pt = armazenamento.ler(raiz / "data", "pt.t")
    assert pt.datas.falha_desde is None and pt.estado == "ok"
    assert "falha_desde" not in (raiz / "data" / "series" / "pt.t.json").read_text(encoding="utf-8")


def test_dados_absurdos_sao_rejeitados_e_os_antigos_ficam(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT")])
    cliente, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=AGORA, cliente=cliente)

    absurdo = json.loads(json.dumps(JSONSTAT_EUROSTAT))
    absurdo["value"] = {"0": 1.1, "1": 1.2, "2": 1.3, "3": 210.0, "5": 230.0}  # 100x: erro de unidade
    cliente2, _ = _fonte([httpx.Response(200, json=absurdo)])
    rel = executar(raiz, agora=AGORA.replace(day=19), forcar=True, cliente=cliente2)

    pt = armazenamento.ler(raiz / "data", "pt.t")
    assert [o.valor for o in pt.observacoes] == [2.1, 2.3]
    assert pt.estado == "validacao_falhou"
    assert rel.falhas[0].id == "pt.t"
    es = armazenamento.ler(raiz / "data", "es.t")
    assert es is None  # série que não estava no catálogo continua sem ficheiro


def test_meses_so_com_estimativas_nao_bloqueiam_os_dados_novos(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT")])
    primeira = json.loads(json.dumps(JSONSTAT_EUROSTAT))
    primeira["value"], primeira["status"] = {"0": 1.1, "3": 2.1}, {}
    cliente, _ = _fonte([httpx.Response(200, json=primeira)])
    executar(raiz, agora=AGORA, cliente=cliente)

    # Julho chega só como estimativa ("e") e agosto já como valor oficial.
    segunda = json.loads(json.dumps(JSONSTAT_EUROSTAT))
    segunda["value"] = {"0": 1.1, "1": 1.2, "2": 1.3, "3": 2.1, "4": 2.2, "5": 2.3}
    segunda["status"] = {"4": "e"}
    cliente2, _ = _fonte([httpx.Response(200, json=segunda)])
    rel = executar(raiz, agora=AGORA.replace(day=19), forcar=True, cliente=cliente2)

    pt = armazenamento.ler(raiz / "data", "pt.t")
    assert not rel.falhas
    assert pt.estado == "ok"
    assert [(o.periodo, o.valor) for o in pt.observacoes] == [("2026-06", 2.1), ("2026-08", 2.3)]


def test_series_por_confirmar_nao_sao_tocadas(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT", por_confirmar=True)])
    cliente, pedidos = _fonte([])
    rel = executar(raiz, agora=AGORA, cliente=cliente)
    assert pedidos == []
    assert rel.series[0].acao == "por confirmar"
    assert armazenamento.ler(raiz / "data", "pt.t") is None


def _manual(sid, freq, ficheiro, tipo="nivel"):
    return {
        "id": sid, "nome": sid, "tema": "economia", "unidade": "x", "tipo_valor": tipo,
        "frequencia": freq, "polaridade": "neutra", "atraso_tipico_dias": 0,
        "fonte": {"adaptador": "manual", "entidade": "Teste", "citacao": "Teste",
                  "parametros": {"ficheiro": ficheiro}},
        "por_confirmar": False,
    }


def test_serie_derivada_usa_os_dados_da_mesma_execucao_e_nao_regrava_sem_mudancas(tmp_path):
    derivada = {
        "id": "junta", "nome": "Junta", "tema": "economia", "unidade": "x", "tipo_valor": "nivel",
        "frequencia": "anual", "polaridade": "neutra", "atraso_tipico_dias": 45,
        "fonte": {"adaptador": "derivada", "entidade": "Teste", "citacao": "Teste",
                  "parametros": {"metodo": "encadear", "series": ["velha", "nova"]}},
        "por_confirmar": False,
    }
    # A derivada vem PRIMEIRO no catálogo: a execução tem de a juntar no fim.
    raiz = _projeto(tmp_path, [derivada, _manual("velha", "anual", "velha.csv"), _manual("nova", "anual", "nova.csv")])
    manual = raiz / "catalogo" / "manual"
    manual.mkdir()
    url = "https://exemplo.pt/x"
    (manual / "velha.csv").write_text(f"periodo,valor,fonte_url\n2023,10,{url}\n2024,11,{url}\n", encoding="utf-8")
    (manual / "nova.csv").write_text(f"periodo,valor,fonte_url\n2024,11,{url}\n2025,12,{url}\n", encoding="utf-8")

    rel = executar(raiz, agora=AGORA, cliente=Cliente(transporte=httpx.MockTransport(lambda r: pytest.fail("sem rede"))))
    assert not rel.falhas
    junta = armazenamento.ler(raiz / "data", "junta")
    assert [(o.periodo, o.valor) for o in junta.observacoes] == [("2023", 10.0), ("2024", 11.0), ("2025", 12.0)]

    depois = executar(raiz, agora=AGORA.replace(hour=15), cliente=Cliente(transporte=httpx.MockTransport(lambda r: pytest.fail("sem rede"))))
    assert "data/series/junta.json" not in depois.ficheiros_alterados


def _tres_pedidos():
    # Três séries em pedidos diferentes (datasets diferentes).
    return [
        _serie("a.t", "PT", fonte={**_serie("x", "PT")["fonte"], "parametros": {"dataset": "d1", "filtros": {"geo": ["PT", "ES"]}}}),
        _serie("b.t", "PT", fonte={**_serie("x", "PT")["fonte"], "parametros": {"dataset": "d2", "filtros": {"geo": ["PT", "ES"]}}}),
        _serie("c.t", "PT", fonte={**_serie("x", "PT")["fonte"], "parametros": {"dataset": "d3", "filtros": {"geo": ["PT", "ES"]}}}),
    ]


def test_verificacao_semanal_reparte_se_por_varias_execucoes(tmp_path, monkeypatch):
    from pipeline import executar as modulo

    raiz = _projeto(tmp_path, _tres_pedidos())
    cliente, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)] * 3)
    executar(raiz, agora=AGORA, cliente=cliente)

    monkeypatch.setattr(modulo, "LIMITE_REVISOES_POR_EXECUCAO", 2)
    semana = datetime(2026, 9, 26, 7, tzinfo=timezone.utc)  # fora da janela: só a revisão semanal
    cliente2, pedidos2 = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)] * 2)
    rel = executar(raiz, agora=semana, cliente=cliente2)
    assert len(pedidos2) == 2
    adiadas = [r for r in rel.series if "adiada" in (r.motivo or "")]
    assert len(adiadas) == 1

    cliente3, pedidos3 = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=semana.replace(hour=8), cliente=cliente3)
    assert len(pedidos3) == 1  # só a que tinha ficado para trás


def test_tempo_maximo_deixa_o_resto_para_a_execucao_seguinte(tmp_path, monkeypatch):
    from datetime import timedelta

    from pipeline import executar as modulo

    raiz = _projeto(tmp_path, _tres_pedidos())
    cliente, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)] * 3)
    executar(raiz, agora=AGORA, cliente=cliente)

    monkeypatch.setattr(modulo, "TEMPO_MAXIMO_PEDIDOS", timedelta(seconds=-1))
    cliente2, pedidos2 = _fonte([])
    rel = executar(raiz, agora=datetime(2026, 9, 26, 7, tzinfo=timezone.utc), cliente=cliente2)
    assert pedidos2 == []
    assert all("tempo máximo" in (r.motivo or "") for r in rel.series)
    a = armazenamento.ler(raiz / "data", "a.t")
    assert a.datas.ultima_verificacao == "2026-09-18T07:00:00Z"  # fica para a próxima


def test_so_falha_a_execucao_com_alertas_em_series_principais(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT", slug="teste", pergunta="Teste?"), _serie("pt.t.es", "ES")])
    cliente, _ = _fonte([httpx.Response(200, json=JSONSTAT_EUROSTAT)])
    executar(raiz, agora=AGORA, cliente=cliente)
    for dia in (19, 22):
        cliente2, _ = _fonte([httpx.Response(503)] * 8)
        rel = executar(raiz, agora=AGORA.replace(day=dia), forcar=True, cliente=cliente2)
    assert sorted(s.id for s in rel.alertas) == ["pt.t", "pt.t.es"]
    assert [s.id for s in rel.alertas_essenciais] == ["pt.t"]
    assert "série principal" in rel.texto()


def test_valor_que_passa_a_estimativa_na_fonte_sai_do_site(tmp_path):
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT")])
    primeira = json.loads(json.dumps(JSONSTAT_EUROSTAT))
    primeira["value"], primeira["status"] = {"3": 2.1, "4": 2.2, "5": 2.3}, {}
    cliente, _ = _fonte([httpx.Response(200, json=primeira)])
    executar(raiz, agora=AGORA, cliente=cliente)
    assert armazenamento.ler(raiz / "data", "pt.t").datas.ultimo_periodo == "2026-08"

    # A fonte revê agosto e passa a dá-lo só como estimativa ("e")
    segunda = json.loads(json.dumps(primeira))
    segunda["value"]["5"], segunda["status"] = 3.9, {"5": "e"}
    cliente2, _ = _fonte([httpx.Response(200, json=segunda)])
    rel = executar(raiz, agora=AGORA.replace(day=19), forcar=True, cliente=cliente2)

    pt = armazenamento.ler(raiz / "data", "pt.t")
    assert not rel.falhas
    assert [(o.periodo, o.valor) for o in pt.observacoes] == [("2026-06", 2.1), ("2026-07", 2.2)]
    assert pt.datas.ultimo_periodo == "2026-07"


def test_periodo_que_a_fonte_retira_so_sai_do_site_se_durar(tmp_path):
    """A fonte publicou agosto e depois apagou-o (aconteceu com os utentes sem médico de família, em dezembro de 2026)."""
    raiz = _projeto(tmp_path, [_serie("pt.t", "PT")])
    meses = [f"2025-{m:02d}" for m in range(9, 13)] + [f"2026-{m:02d}" for m in range(1, 9)]
    primeira = json.loads(json.dumps(JSONSTAT_EUROSTAT))
    primeira["size"][4] = len(meses)
    primeira["dimension"]["time"]["category"]["index"] = {m: i for i, m in enumerate(meses)}
    primeira["value"], primeira["status"] = {str(12 + i): 2.0 + i / 10 for i in range(12)}, {}
    sem_agosto = json.loads(json.dumps(primeira))
    del sem_agosto["value"]["23"]

    def correr(dia, resposta):
        cliente, _ = _fonte([httpx.Response(200, json=resposta)])
        rel = executar(raiz, agora=AGORA.replace(day=dia), forcar=True, cliente=cliente)
        assert not rel.falhas
        return armazenamento.ler(raiz / "data", "pt.t")

    correr(18, primeira)
    # Um dia sem agosto: pode ser uma resposta antiga da fonte, e o valor fica
    pt = correr(19, sem_agosto)
    assert pt.datas.ultimo_periodo == "2026-08" and pt.datas.retirado_desde
    # A fonte volta a tê-lo: a contagem recomeça
    pt = correr(20, primeira)
    assert pt.datas.ultimo_periodo == "2026-08" and pt.datas.retirado_desde is None
    assert "retirado_desde" not in pt.model_dump()["datas"]
    # Três dias seguidos sem agosto: a fonte retirou-o, e o site também
    correr(21, sem_agosto)
    pt = correr(24, sem_agosto)
    assert [o.periodo for o in pt.observacoes] == meses[:-1]
    assert pt.datas.ultimo_periodo == "2026-07" and pt.datas.retirado_desde is None
