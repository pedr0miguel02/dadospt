"""Os campos do mapa do tempo: a codificação num byte e as diferenças para o ponto do lado (o navegador desfaz as duas)."""

import math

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
