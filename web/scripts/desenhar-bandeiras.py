#!/usr/bin/env python3
"""
As bandeiras da história de Portugal, desenhadas de raiz em SVG a partir das descrições heráldicas: número e posição dos escudetes, besantes, castelos, coroa e esfera.
A atual é a que o site já usa. Grava em web/public/historia/bandeiras/*.svg.

    python3 web/scripts/desenhar-bandeiras.py
"""
import math
import shutil
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1] / "public"
SAIDA = RAIZ / "historia" / "bandeiras"
AZUL, ENCARNADO, OURO, VERDE, BRANCO, ESCURO = "#1c4ba3", "#cf1b2b", "#f8c714", "#0b7a3e", "#ffffff", "#8a5d00"


def n(v: float) -> str:
    return f"{v:.2f}".rstrip("0").rstrip(".")


def escudete(x: float, y: float, s: float, volta: float = 0, besantes: int = 5) -> str:
    """Um escudete azul com besantes de prata, de altura 26 à escala 1; `volta` é a rotação em graus."""
    if besantes == 5:
        p, r = [(-5, -7), (5, -7), (0, -0.5), (-5, 6), (5, 6)], 2.35
    else:
        p, r = [(-5.8, -9), (0, -9), (5.8, -9), (-2.9, -4.6), (2.9, -4.6), (-5.8, -0.2), (0, -0.2), (5.8, -0.2), (-2.9, 4.2), (2.9, 4.2), (0, 8.6)], 1.55
    pontos = "".join(f'<circle cx="{n(a)}" cy="{n(b)}" r="{r}"/>' for a, b in p)
    return f'<g transform="translate({n(x)} {n(y)}) rotate({n(volta)}) scale({n(s)})"><path d="M-10-13H10V1.500C10 8 5.500 11.500 0 13-5.500 11.500-10 8-10 1.500z" fill="{AZUL}"/><g fill="{BRANCO}">{pontos}</g></g>'


def quinas(x: float, y: float, dx: float, dy: float, s: float, para_dentro: bool, besantes: int) -> str:
    v = 90 if para_dentro else 0
    return escudete(x, y - dy, s, 0, besantes) + escudete(x, y, s, 0, besantes) + escudete(x, y + dy, s, 0, besantes) + escudete(x - dx, y, s, -v, besantes) + escudete(x + dx, y, s, v, besantes)


def castelo(x: float, y: float, s: float = 1, volta: float = 0) -> str:
    """Um castelo de ouro de três torres, com cerca de 20 de lado à escala 1."""
    return (f'<path transform="translate({n(x)} {n(y)}) rotate({n(volta)}) scale({n(s)})" fill="{OURO}" fill-rule="evenodd" '
            'd="M-10 10V7h1V-3h-1v-4h1.800v1.500h1.400V-7h1.600v1.500h1.200V-3h-1V0h2V-5.500h-1.200V-10h1.700v1.700h1.500V-10h2v1.700h1.500V-10h1.700v4.500H3V0h2v-3H4v-2.500h1.200V-7h1.600v1.500h1.400V-7H10v4H9V7h1v3zM-2 10V6a2 2 0 0 1 4 0v4z"/>')


def flor(x: float, y: float, volta: float, s: float = 1) -> str:
    """A ponta florida da cruz de Avis: nasce na borda de dentro da orla (y = 0) e acaba antes da de fora, sem pisar o campo branco."""
    lado = "M2.500-10.500C3.500-17 10-22.500 14.800-19.300 19-16.300 17-9.800 12.200-10.200 14.300-12.300 13-15 10.700-14.200 8.400-13.300 8-11 8-8.500H2.500z"
    return (f'<g transform="translate({n(x)} {n(y)}) rotate({n(volta)}) scale({n(s)})" fill="{VERDE}"><path d="M0-30.500C5.500-24.500 7.600-18.500 4.300-9H-4.300C-7.600-18.500-5.500-24.500 0-30.500z"/>'
            f'<path d="{lado}"/><path d="{lado}" transform="scale(-1 1)"/><path d="M-9.500-9.500h19v4.200H4.500L6 0H-6l1.500-5.300h-5z"/></g>')


# O escudo do reino, com 80 de largo e 97 de alto. BORDA é a largura da orla dos castelos, igual a toda a volta; CASTELO, o tamanho deles, que tem de caber nela.
BORDA, CASTELO = 14.6, 0.56
FORMAS = {
    "bico": "M0 0H80V50C80 71 62 86 40 97 18 86 0 71 0 50z",
    "redondo": "M0 0H80V57a40 40 0 0 1-80 0z",
    "frances": "M0 0H80V78q0 9-9 9H51q-9 0-11 9-2-9-11-9H9q-9 0-9-9z",
}
# Os castelos: posição do centro e inclinação. Os de baixo deitam-se com a curva, como na bandeira de hoje
_C = [(7.6, 8.3, 0), (40, 8.3, 0), (72.4, 8.3, 0)]
CASTELOS = {
    "bico": [*_C, (7.3, 39, 0), (72.7, 39, 0), (17.2, 70.6, 47), (62.8, 70.6, -47), (40, 87.4, 0)],
    "redondo": [*_C, (7.3, 43, 0), (72.7, 43, 0), (16.9, 80.1, 45), (63.1, 80.1, -45)],
    "frances": [*_C, (7.3, 43, 0), (72.7, 43, 0), (9.4, 78.2, 0), (70.6, 78.2, 0)],
}


def escudo(forma: str) -> str:
    """O escudo: a orla vermelha é um traço por dentro do contorno, para ter a mesma largura em todo o lado, com os castelos ao meio dela e as cinco quinas de pé."""
    d = FORMAS[forma]
    return (f'<clipPath id="{forma}"><path d="{d}"/></clipPath><g clip-path="url(#{forma})"><path d="{d}" fill="{BRANCO}" stroke="{ENCARNADO}" stroke-width="{n(2 * BORDA)}"/></g>'
            + "".join(castelo(x, y, CASTELO, v) for x, y, v in CASTELOS[forma]) + quinas(40, {"bico": 42.5, "redondo": 45, "frances": 43.4}[forma], 16.6, 18, 0.61, False, 5)
            + f'<path d="{d}" fill="none" stroke="{ESCURO}" stroke-width="0.9"/>')


def coroa(arcos: int, barrete: str | None = None) -> str:
    """A coroa, com o eixo em x = 0 e a base em y = 0, que é onde assenta no escudo: aberta (0 arcos), ou fechada com 3 ou 5 arcos à vista. A base passa um pouco por cima da orla."""
    linha = f'fill="{OURO}" stroke="{ESCURO}" stroke-width="0.9" stroke-linejoin="round"'
    s, topo = "", -45.5
    arco = lambda k: f"M{n(33 * k)}-13C{n(47 * k)}-35 {n(25 * k)}-49 0 {topo}"  # noqa: E731
    if arcos:
        if barrete:
            s += f'<path d="{arco(-1)}{arco(1).replace("M", "L", 1).split("C")[0].replace("L33-13", "")}C25-49 47-35 33-13Q0-5-33-13z" fill="{barrete}"/>'
        for k in ((-1, 1, 0) if arcos == 3 else (-1, 1, -0.52, 0.52, 0)):
            c = arco(k) if k else f"M0-13V{topo}"
            s += (f'<path d="{c}" fill="none" stroke="{ESCURO}" stroke-width="5.800"/><path d="{c}" fill="none" stroke="{OURO}" stroke-width="4.100"/>'
                  f'<path d="{c}" fill="none" stroke="{BRANCO}" stroke-width="2.100" stroke-linecap="round" stroke-dasharray="0 5.400" stroke-dashoffset="-6"/>')
        s += f'<circle cy="{topo - 4}" r="5" {linha}/><path d="M-5 {topo - 4.6}Q0 {topo - 2.6} 5 {topo - 4.6}" fill="none" stroke="{ESCURO}" stroke-width="0.9"/><path d="M-1.500 {topo - 19}h3v3.500h3.600v3h-3.600v4h-3v-4h-3.600v-3h3.600z" {linha}/>'
    folha = "M-3 1.500C-3.200-1.200-6.600-1.900-7-5.500-4.900-5.100-3.900-6-3.500-7.600-3-10-1.500-11.200 0-14 1.500-11.200 3-10 3.500-7.600 3.900-6 4.900-5.100 7-5.500 6.600-1.900 3.200-1.200 3 1.500z"
    borda = lambda x: -11.5 + 3.3 * (1 - (x / 35) ** 2)  # noqa: E731
    s += "".join(f'<path d="M{n(x - 2.6)} {n(borda(x) + 1)}L{n(x)} {n(borda(x) - 7.5)}l2.600 8.500z" {linha}/><circle cx="{n(x)}" cy="{n(borda(x) - 8.6)}" r="2.200" fill="{BRANCO}" stroke="{ESCURO}" stroke-width="0.8"/>' for x in (-25, -8.6, 8.6, 25))
    s += "".join(f'<path transform="translate({n(x)} {n(borda(x))})" d="{folha}" {linha}/>' for x in (-32.5, -17, 0, 17, 32.5))
    s += f'<path d="M-33 1H33L35.300-11.500Q0-4.900-35.300-11.500z" {linha}/>'
    joia = lambda i, x: f'<ellipse cx="{x}" cy="{n(borda(x) + 6.2)}" rx="2.700" ry="2.100" fill="{ENCARNADO}"/>' if i % 2 == 0 else f'<path d="M{x} {n(borda(x) + 3.7)}l2.500 2.500-2.500 2.500-2.500-2.500z" fill="{AZUL}"/>'  # noqa: E731
    return s + "".join(joia(i, x) for i, x in enumerate((-26, -13, 0, 13, 26)))


def esfera(r: float = 60) -> str:
    """A esfera armilar de ouro em campo azul, com o centro na origem: os meridianos, os paralelos, a faixa inclinada da eclíptica e o aro."""
    aro = lambda d, w: f'<path d="{d}" fill="none" stroke="{ESCURO}" stroke-width="{n(w + 1.7)}"/><path d="{d}" fill="none" stroke="{OURO}" stroke-width="{n(w)}"/>'  # noqa: E731
    paralelo = lambda y, desce: f"M{n(-math.sqrt(r * r - y * y))} {n(y)}Q0 {n(y + desce)} {n(math.sqrt(r * r - y * y))} {n(y)}"  # noqa: E731
    meridiano = lambda k: f"M0{n(-r)}Q{n(k * r * 1.1)} 0 0 {n(r)}"  # noqa: E731
    return (f'<circle r="{n(r)}" fill="{AZUL}"/>' + aro(meridiano(-1), 3.6) + aro(meridiano(1), 3.6) + aro(f"M0{n(-r)}V{n(r)}", 3.6)
            + "".join(aro(paralelo(y * r, 13), w) for y, w in ((-0.74, 3.4), (-0.4, 3.4), (0.36, 3.4), (0.7, 3.4))) + aro(paralelo(-0.03 * r, 16), 4.4)
            + f'<g transform="rotate(-27)">{aro(paralelo(0, 12), 8.5)}</g>' + aro(f"M{n(-r)} 0a{n(r)} {n(r)} 0 1 0 {n(2 * r)} 0a{n(r)} {n(r)} 0 1 0 {n(-2 * r)} 0z", 6))


def svg(w: int, h: int, corpo: str) -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{corpo}</svg>'


def campo(w: int, h: int, cor: str) -> str:
    return f'<path d="M0 0H{w}V{h}H0z" fill="{cor}"/>'


def armas(forma: str, arcos: int, barrete: str | None = None) -> str:
    """O escudo com a coroa assente em cima, o conjunto ao meio do pano."""
    alta, s = (65, 1.07) if arcos else (23, 1.22)
    return f'<g transform="translate({n(150 - 40 * s)} {n(100 - (97 - alta) * s / 2)}) scale({s})">{escudo(forma)}<g transform="translate(40 0)">{coroa(arcos, barrete)}</g></g>'


def bordadura(avis: bool, oito: bool) -> str:
    corpo = campo(200, 200, ENCARNADO) + f'<path d="M34 34H166V166H34z" fill="{BRANCO}"/>'
    if oito:
        c = [(17, 17), (100, 17), (183, 17), (17, 100), (183, 100), (17, 183), (100, 183), (183, 183)]
        return corpo + "".join(castelo(x, y, 1.12) for x, y in c)
    volta = [(17 + i * 33.2, 17) for i in range(6)] + [(183, 17 + i * 33.2) for i in range(1, 6)] + [(183 - i * 33.2, 183) for i in range(1, 6)] + [(17, 183 - i * 33.2) for i in range(1, 5)]
    if avis:
        volta = [(x, y) for x, y in volta if not (75 < x < 125 or 75 < y < 125)]
    return corpo + "".join(castelo(x, y, 1) for x, y in volta) + ("".join(flor(x, y, v) for x, y, v in ((100, 34, 0), (166, 100, 90), (100, 166, 180), (34, 100, 270))) if avis else "")


DESENHOS = {
    "1143": svg(200, 200, campo(200, 200, BRANCO) + f'<path d="M80 0h40v80h80v40h-80v80H80v-80H0V80h80z" fill="{AZUL}"/>'),
    "1185": svg(200, 200, campo(200, 200, BRANCO) + quinas(100, 100, 60, 62, 2.05, True, 11)),
    "1248": svg(200, 200, bordadura(False, False) + quinas(100, 100, 40, 41, 1.38, True, 11)),
    "1385": svg(200, 200, bordadura(True, False) + quinas(100, 100, 40, 41, 1.38, True, 5)),
    "1485": svg(200, 200, bordadura(False, True) + quinas(100, 100, 38, 41, 1.38, False, 5)),
    "1495": svg(300, 200, campo(300, 200, BRANCO) + armas("bico", 0)),
    "1578": svg(300, 200, campo(300, 200, BRANCO) + armas("redondo", 3)),
    "1640": svg(300, 200, campo(300, 200, BRANCO) + armas("redondo", 5)),
    "1707": svg(300, 200, campo(300, 200, BRANCO) + armas("frances", 5, "#b3122a")),
    "1816": svg(300, 200, campo(300, 200, BRANCO) + f'<g transform="translate(150 123)">{esfera(64)}</g><g transform="translate({n(150 - 40 * 0.82)} 82) scale(0.82)">{escudo("frances")}</g><g transform="translate(150 59.500) scale(0.72)">{coroa(5, "#b3122a")}</g>'),
    "1830": svg(300, 200, campo(300, 200, BRANCO) + f'<path d="M0 0H150V200H0z" fill="{AZUL}"/>' + armas("frances", 5, "#b3122a")),
}


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    for k, v in DESENHOS.items():
        (SAIDA / f"{k}.svg").write_text(v, encoding="utf-8")
    shutil.copyfile(RAIZ / "bandeiras" / "pt.svg", SAIDA / "1911.svg")
    print(len(DESENHOS) + 1, "bandeiras;", max(math.ceil(len(v) / 1024) for v in DESENHOS.values()), "kB a maior")


if __name__ == "__main__":
    main()
