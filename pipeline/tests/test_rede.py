import httpx
import pytest

from pipeline import rede
from pipeline.rede import Cliente, FonteIndisponivel, PedidoInvalido, RedirecionamentoRecusado


def _cliente(respostas):
    """Cliente com respostas pré-definidas e sem esperas reais."""
    pedidos = []
    esperas = []
    sequencia = iter(respostas)

    def tratar(request):
        pedidos.append(request)
        r = next(sequencia)
        if isinstance(r, Exception):
            raise r
        return r

    c = Cliente(transporte=httpx.MockTransport(tratar), dormir=esperas.append)
    return c, pedidos, esperas


def test_tenta_de_novo_em_erro_temporario_e_depois_aceita():
    c, pedidos, esperas = _cliente([httpx.Response(503), httpx.Response(200, text="ok")])
    r = c.obter("https://exemplo.test/x")
    assert r.texto == "ok"
    assert len(pedidos) == 2
    assert 2.0 in esperas


def test_nao_tenta_de_novo_em_4xx():
    c, pedidos, _ = _cliente([httpx.Response(404, text="não existe")])
    with pytest.raises(PedidoInvalido):
        c.obter("https://exemplo.test/x")
    assert len(pedidos) == 1


def test_desiste_depois_de_4_tentativas():
    c, pedidos, esperas = _cliente([httpx.ConnectTimeout("lento")] * 4)
    with pytest.raises(FonteIndisponivel):
        c.obter("https://exemplo.test/x")
    assert len(pedidos) == 4
    assert [e for e in esperas if e >= 2] == [2.0, 8.0, 30.0]


def test_respeita_retry_after():
    c, _, esperas = _cliente([httpx.Response(429, headers={"Retry-After": "45"}), httpx.Response(200)])
    c.obter("https://exemplo.test/x")
    assert 45.0 in esperas


def test_identifica_o_projeto_no_user_agent():
    c, pedidos, _ = _cliente([httpx.Response(200)])
    c.obter("https://exemplo.test/x")
    assert "Lusometro" in pedidos[0].headers["User-Agent"]


def test_304_e_resposta_valida():
    c, _, _ = _cliente([httpx.Response(304)])
    assert c.obter("https://exemplo.test/x").nao_modificado


def test_segue_redirecionamento_para_fonte_oficial():
    c, pedidos, _ = _cliente([
        httpx.Response(302, headers={"Location": "https://www.ine.pt/y"}),
        httpx.Response(200, text="ok"),
    ])
    assert c.obter("https://exemplo.test/x").texto == "ok"
    assert str(pedidos[1].url) == "https://www.ine.pt/y"


def test_recusa_redirecionamento_para_fora_ou_sem_https():
    for destino in ("https://outro.test/y", "http://exemplo.test/y", "http://www.ine.pt/y"):
        c, pedidos, _ = _cliente([httpx.Response(302, headers={"Location": destino})])
        with pytest.raises(RedirecionamentoRecusado):
            c.obter("https://exemplo.test/x")
        assert len(pedidos) == 1


def test_recusa_resposta_demasiado_grande(monkeypatch):
    monkeypatch.setattr(rede, "TAMANHO_MAXIMO", 10)
    c, _, _ = _cliente([httpx.Response(200, text="x" * 11)])
    with pytest.raises(FonteIndisponivel, match="demasiado grande"):
        c.obter("https://exemplo.test/x")


def test_erro_de_pedido_qualquer_conta_como_fonte_indisponivel():
    c, pedidos, _ = _cliente([httpx.DecodingError("gzip estragado")] * 4)
    with pytest.raises(FonteIndisponivel):
        c.obter("https://exemplo.test/x")
    assert len(pedidos) == 4


def test_deixa_de_consultar_um_servidor_que_nao_liga():
    """Depois de três pedidos seguidos sem ligação, os seguintes ao mesmo servidor falham logo; os de outros servidores continuam."""
    c, pedidos, _ = _cliente([httpx.ConnectTimeout("sem ligação")] * 12 + [httpx.Response(200, text="ok")])
    for _ in range(3):
        with pytest.raises(FonteIndisponivel):
            c.obter("https://exemplo.test/x")
    with pytest.raises(FonteIndisponivel, match="não se voltou a consultar"):
        c.obter("https://exemplo.test/y")
    assert len(pedidos) == 12
    assert c.obter("https://outro.test/z").texto == "ok"


def test_uma_resposta_volta_a_dar_credito_ao_servidor():
    falhas = [httpx.ConnectTimeout("sem ligação")] * 4
    c, pedidos, _ = _cliente([*falhas, *falhas, httpx.Response(200), *falhas, *falhas, httpx.Response(200)])
    for esperado in (False, False, True, False, False, True):
        if esperado:
            c.obter("https://exemplo.test/x")
        else:
            with pytest.raises(FonteIndisponivel):
                c.obter("https://exemplo.test/x")
    assert len(pedidos) == 18


def test_um_pedido_muito_demorado_nao_se_repete(monkeypatch):
    relogio = iter([0.0] + [300.0 * k for k in range(1, 50)])
    monkeypatch.setattr(rede.time, "monotonic", lambda: next(relogio))
    c, pedidos, _ = _cliente([httpx.ReadTimeout("lento")] * 4)
    with pytest.raises(FonteIndisponivel, match="depois de 1 tentativa"):
        c.obter("https://exemplo.test/x")
    assert len(pedidos) == 1
