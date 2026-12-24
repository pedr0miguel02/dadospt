import json

from pipeline import armazenamento
from pipeline.modelos import FicheiroSerie

from .conftest import definicao, obs


def test_juntar_acrescenta_periodos_novos_e_regista_revisoes():
    antigas = obs([("2026-01", 1.0), ("2026-02", 2.0)])
    antigas[0].visto_pela_1a_vez = "2026-02-01T00:00:00Z"
    novas = obs([("2026-01", 1.0), ("2026-02", 2.5), ("2026-03", 3.0)])

    r = armazenamento.juntar(antigas, novas, "2026-04-01T07:00:00Z")

    assert r.novos_periodos == ["2026-03"]
    assert [(x.periodo, x.valor_anterior, x.valor_novo) for x in r.revisoes] == [("2026-02", 2.0, 2.5)]
    por_periodo = {o.periodo: o for o in r.observacoes}
    assert por_periodo["2026-02"].valor == 2.5
    assert por_periodo["2026-01"].visto_pela_1a_vez == "2026-02-01T00:00:00Z"  # mantém a 1.ª vez
    assert por_periodo["2026-03"].visto_pela_1a_vez == "2026-04-01T07:00:00Z"
    assert len(r.observacoes) == 3  # nunca duplica um período


def test_juntar_sem_mudancas():
    antigas = obs([("2026-01", 1.0)])
    r = armazenamento.juntar(antigas, obs([("2026-01", 1.0)]), "agora")
    assert not r.mudou


def test_gravar_so_escreve_quando_muda(tmp_path):
    f = FicheiroSerie.novo(definicao())
    f.observacoes = obs([("2026-02", 2.0), ("2026-01", 1.0)])
    assert armazenamento.gravar(tmp_path, f) is True
    assert armazenamento.gravar(tmp_path, f) is False  # conteúdo igual → não reescreve
    lido = armazenamento.ler(tmp_path, f.id)
    assert lido is not None
    assert [o.periodo for o in lido.observacoes] == ["2026-01", "2026-02"]  # ordenado
    assert not list((tmp_path / "series").glob(".tmp-*"))  # sem restos de escrita


def test_assinatura_muda_com_o_pedido_a_fonte():
    d = definicao()
    outra = d.model_copy(update={"fonte": d.fonte.model_copy(update={"escala": 0.001})})
    assert armazenamento.assinatura(d) == armazenamento.assinatura(definicao())
    assert armazenamento.assinatura(d) != armazenamento.assinatura(outra)


def test_diferencas_por_mudanca_no_catalogo_nao_sao_revisoes_da_fonte():
    d = definicao()
    f = FicheiroSerie.novo(d)
    r = armazenamento.juntar(obs([("2026-01", 1.0)]), obs([("2026-01", 1000.0)]), "agora").revisoes
    # Sem assinatura guardada (ficheiro antigo): regista como sempre.
    assert armazenamento.revisoes_da_fonte(f, r, armazenamento.assinatura(d)) == r
    # Mesmo pedido: é uma revisão da fonte.
    f.assinatura_fonte = armazenamento.assinatura(d)
    assert armazenamento.revisoes_da_fonte(f, r, armazenamento.assinatura(d)) == r
    # Pedido diferente (ex.: outra escala): a diferença é nossa e não fica registada.
    assert armazenamento.revisoes_da_fonte(f, r, "outra-assinatura") == []


def test_json_por_linhas_um_elemento_por_linha(tmp_path):
    p = tmp_path / "estado.json"
    linhas = [{"id": "a", "nome": "Ação"}, {"id": "b", "nome": None}]
    assert armazenamento.escrever_json_por_linhas(p, "series", linhas)
    assert not armazenamento.escrever_json_por_linhas(p, "series", linhas)  # sem mudanças não escreve
    texto = p.read_text(encoding="utf-8")
    assert json.loads(texto) == {"series": linhas}
    assert texto.count("\n") == len(linhas) + 2
