"""Os campos do mapa do tempo: a codificação num byte e as diferenças para o ponto do lado (o navegador desfaz as duas)."""

import json
import math
from datetime import datetime, timedelta, timezone

import httpx
import pytest

from pipeline import tempo_mapas
from pipeline.tempo_mapas import codificar, diferencas


def abrir(b: bytes, largura: int, mn: float, mx: float, raiz: bool = False) -> list[float | None]:
    """O que web/components/meteorologia/mapa/dados.ts faz."""
    out: list[float | None] = []
    lo, hi = (math.sqrt(mn), math.sqrt(mx)) if raiz else (mn, mx)
    for i in range(0, len(b), largura):
        a = 0
        for x in b[i:i + largura]:
            a = (a + x) & 255
            f = lo + (a - 1) / 254 * (hi - lo)
            out.append(None if a == 0 else f * f if raiz else f)
    return out


def test_ida_e_volta():
    v = [-20.0, 0.0, 12.5, 44.0, None, 60.0]
    r = abrir(diferencas(codificar(v, -20, 44), 3), 3, -20, 44)
    assert r[4] is None
    assert r[5] == 44.0  # fora da escala: fica no limite
    assert all(abs(a - b) < 0.13 for a, b in zip(v[:4], r[:4]))


def test_chuva_em_raiz_guarda_o_pouco():
    v = [0.0, 0.2, 1.0, 40.0]
    r = abrir(diferencas(codificar(v, 0, 80, True), 4), 4, 0, 80, True)
    assert all(abs(a - b) <= 0.03 + b * 0.02 for a, b in zip(r, v))


AGORA = datetime(2026, 12, 22, 20, 18, tzinfo=timezone.utc)


def cliente(respostas: list) -> httpx.Client:
    """Um servidor de brincar que dá as respostas por ordem (uma exceção é uma ligação cortada)."""
    def responder(pedido: httpx.Request) -> httpx.Response:
        r = respostas.pop(0)
        if isinstance(r, Exception):
            raise r
        return httpx.Response(r)
    return httpx.Client(transport=httpx.MockTransport(responder))


def test_uma_ligacao_cortada_tenta_se_outra_vez(monkeypatch):
    monkeypatch.setattr(tempo_mapas.time, "sleep", lambda s: None)
    corte = httpx.RemoteProtocolError("Server disconnected without sending a response.")
    assert tempo_mapas.pedir(cliente([corte, 503, 200]), "GET", "https://x.pt").status_code == 200
    assert tempo_mapas.pedir(cliente([404]), "HEAD", "https://x.pt").status_code == 404  # corrida por publicar: não se insiste
    with pytest.raises(httpx.RemoteProtocolError):
        tempo_mapas.pedir(cliente([corte] * 5), "GET", "https://x.pt")


def test_falha_da_fonte_so_e_erro_quando_a_previsao_do_site_acaba(monkeypatch, tmp_path):
    def falhar(*_a):
        raise httpx.RemoteProtocolError("cortada")
    monkeypatch.setattr(tempo_mapas, "_recolher", falhar)
    for horas, serve in ((62, True), (10, False)):
        fim = (AGORA + timedelta(hours=horas)).strftime("%Y-%m-%dT%H:%MZ")
        (tmp_path / "indice.json").write_text(json.dumps({"corrida": "2026-12-22T00:00Z", "horas": [fim]}))
        if serve:
            assert tempo_mapas.recolher(tmp_path, AGORA) is False
        else:
            with pytest.raises(httpx.RemoteProtocolError):
                tempo_mapas.recolher(tmp_path, AGORA)
