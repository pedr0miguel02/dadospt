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
    """A ponta florida da cruz de Avis."""
    return (f'<path transform="translate({n(x)} {n(y)}) rotate({n(volta)}) scale({n(s)})" fill="{VERDE}" '
            'd="M0-17C5-11 6-7 4.500-1 7-6 13-7 15-2c1 4-3 7-6 5 1 3-1 5-4 4.500V9h4v4h-4v5h-10v-5h-4V9h4V7.500C-8 8-10 6-9 3c-3 2-7-1-6-5 2-5 8-4 10.500 1C-6-7-5-11 0-17z"/>')


FORMAS = {
    "bico": "M0 0H80V62C80 74 62 86 40 97 18 86 0 74 0 62z",
    "redondo": "M0 0H80V57a40 40 0 0 1-80 0z",
    "frances": "M0 0H80V78q0 9-9 9H51q-9 0-11 9-2-9-11-9H9q-9 0-9-9z",
}
CASTELOS = {
    "bico": [(6.8, 7), (40, 7), (73.2, 7), (6.8, 38), (73.2, 38), (14, 70), (66, 70), (40, 88)],
    "redondo": [(6.8, 7), (40, 7), (73.2, 7), (6.8, 42), (73.2, 42), (19.5, 82.500), (60.5, 82.5)],
    "frances": [(6.8, 7), (40, 7), (73.2, 7), (6.8, 42), (73.2, 42), (14, 79.5), (66, 79.5)],
}


def escudo(forma: str) -> str:
    """O escudo do reino, com 80 por 97: bordadura de castelos e as cinco quinas de pé."""
    d = FORMAS[forma]
    dentro = f'<path d="{d}" transform="translate(13.2 13.2) scale(0.67 {0.7 if forma == "bico" else 0.725})" fill="{BRANCO}"/>'
    return (f'<path d="{d}" fill="{ENCARNADO}" stroke="{ESCURO}" stroke-opacity="0.45" stroke-width="0.7"/>{dentro}' + "".join(castelo(x, y, 0.52) for x, y in CASTELOS[forma])
            + quinas(40, 43 if forma != "bico" else 41, 16.4, 18.4, 0.63, False, 5))


def coroa(arcos: int, barrete: str | None = None) -> str:
    """A coroa por cima do escudo, centrada em 40 e assente em -4: aberta (0 arcos), ou fechada com 3 ou 5 arcos à vista."""
    linha = f'fill="{OURO}" stroke="{ESCURO}" stroke-width="0.9" stroke-linejoin="round"'
    s = ""
    if arcos:
        t = -42
        if barrete:
            s += f'<path d="M13-14C8-32 24-39 40-39S72-32 67-14z" fill="{barrete}"/>'
        xs = [13, 40, 67] if arcos == 3 else [13, 26.5, 40, 53.5, 67]
        for x in xs:
            k = (x - 40) / 27
            c = f"M{n(x)}-15C{n(40 + k * 34)}-30 {n(40 + k * 22)}-39 40 {t + 2}"
            s += f'<path d="{c}" fill="none" stroke="{ESCURO}" stroke-width="5"/><path d="{c}" fill="none" stroke="{OURO}" stroke-width="3.300"/>'
            s += "".join(f'<circle cx="{n(40 + k * a)}" cy="{b}" r="1.050" fill="{BRANCO}"/>' for a, b in ((30.2, -23.5), (25.5, -30.5), (16.5, -36))) if k else "".join(f'<circle cx="40" cy="{b}" r="1.050" fill="{BRANCO}"/>' for b in (-21, -28, -35))
        s += f'<circle cx="40" cy="{t - 2}" r="4.200" {linha}/><path d="M38.700{t - 13}h2.600v3h3v2.600h-3v3.400h-2.600v-3.400h-3v-2.600h3z" {linha}/>'
    folha = "M0 0C-1.500-3-5-3.500-6-6.500-2.500-8-3-10.500 0-14 3-10.500 2.500-8 6-6.500 5-3.500 1.500-3 0 0z"
    s += "".join(f'<path transform="translate({x} -12) scale(0.86)" d="{folha}" {linha}/>' for x in (14, 40, 66))
    s += "".join(f'<path d="M{x - 3}-12L{x}-20l3 8z" {linha}/><circle cx="{x}" cy="-21" r="2" fill="{BRANCO}" stroke="{ESCURO}" stroke-width="0.7"/>' for x in (27, 53))
    return s + f'<path d="M10-13H70L68-4H12z" {linha}/>' + "".join(f'<{"rect" if i % 2 else "circle"} ' + (f'x="{x - 1.8}" y="-10.300" width="3.600" height="3.600" fill="{AZUL}"' if i % 2 else f'cx="{x}" cy="-8.500" r="2" fill="{ENCARNADO}"') + "/>" for i, x in enumerate((18, 29, 40, 51, 62)))


def esfera() -> str:
    """A esfera armilar de ouro em campo azul, com raio 58 e centro na origem."""
    aro = lambda d, w: f'<path d="{d}" fill="none" stroke="{ESCURO}" stroke-width="{w + 1.6}"/><path d="{d}" fill="none" stroke="{OURO}" stroke-width="{w}"/>'  # noqa: E731
    elipse = lambda rx, ry, y=0: f"M{-rx} {y}a{rx} {ry} 0 1 0 {2 * rx} 0a{rx} {ry} 0 1 0 {-2 * rx} 0z"  # noqa: E731
    return (f'<circle r="58" fill="{AZUL}"/>' + aro(elipse(23, 58), 4) + aro(elipse(56, 13), 4.5) + aro(elipse(47, 9, -33), 3.6) + aro(elipse(47, 9, 33), 3.6)
            + f'<g transform="rotate(-24)">{aro(elipse(57, 11), 8)}</g>' + aro(elipse(58, 58), 5.5))


def svg(w: int, h: int, corpo: str) -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{corpo}</svg>'


def campo(w: int, h: int, cor: str) -> str:
    return f'<path d="M0 0H{w}V{h}H0z" fill="{cor}"/>'


def armas(forma: str, arcos: int, barrete: str | None = None, s: float = 1.16, y: float = 72) -> str:
    return f'<g transform="translate({n(150 - 40 * s)} {n(y)}) scale({s})">{escudo(forma)}{coroa(arcos, barrete)}</g>'


def bordadura(avis: bool, oito: bool) -> str:
    corpo = campo(200, 200, ENCARNADO) + f'<path d="M34 34H166V166H34z" fill="{BRANCO}"/>'
    if oito:
        c = [(17, 17), (100, 17), (183, 17), (17, 100), (183, 100), (17, 183), (100, 183), (183, 183)]
        return corpo + "".join(castelo(x, y, 1.12) for x, y in c)
    volta = [(17 + i * 33.2, 17) for i in range(6)] + [(183, 17 + i * 33.2) for i in range(1, 6)] + [(183 - i * 33.2, 183) for i in range(1, 6)] + [(17, 183 - i * 33.2) for i in range(1, 5)]
    if avis:
        volta = [(x, y) for x, y in volta if not (75 < x < 125 or 75 < y < 125)]
    return corpo + "".join(castelo(x, y, 1) for x, y in volta) + ("".join(flor(x, y, v, 1.05) for x, y, v in ((100, 19, 0), (181, 100, 90), (100, 181, 180), (19, 100, 270))) if avis else "")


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
    "1816": svg(300, 200, campo(300, 200, BRANCO) + f'<g transform="translate(150 119) scale(1.18)">{esfera()}</g><g transform="translate({n(150 - 40 * 0.86)} 78) scale(0.86)">{escudo("frances")}</g><g transform="translate({n(150 - 40 * 0.8)} 56) scale(0.8)">{coroa(5, "#b3122a")}</g>'),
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
