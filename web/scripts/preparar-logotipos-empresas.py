"""Prepara os logótipos das empresas do Estado (web/public/empresas-estado/).

    python web/scripts/preparar-logotipos-empresas.py [pasta com os originais]

Lê catalogo/logotipos-empresas.json, que tem o endereço de cada ficheiro oficial e o que se lhe faz, e grava dois PNG com fundo transparente por
empresa: <id>.png, para fundo claro, e <id>-escuro.png, para fundo escuro. Os desenhos nunca se refazem: tira-se a caixa branca, apara-se e, quando
a empresa só publica uma versão, as letras pretas passam a brancas (ou o contrário). As medidas ficam em web/lib/logotiposEmpresas.json.

Operações: «semfundo» (tira o fundo branco), «semcaixa» (tira o retângulo branco de um SVG), «negativo» (cinzentos e pretos passam a branco), «positivo»
(branco passa a escuro), «inverter», «tinta:#rrggbb» (uma só cor), «troca:#a>#b» (uma cor por outra), «apagar». Com «@x0,y0,x1,y1» no fim (frações da
largura e da altura), a operação só se faz nessa zona.
"""

from __future__ import annotations

import io
import json
import re
import subprocess
import sys
from pathlib import Path

import imagequant
import numpy as np
from PIL import Image
from scipy import ndimage

RAIZ = Path(__file__).resolve().parents[2]
CATALOGO = RAIZ / "catalogo" / "logotipos-empresas.json"
DESTINO = RAIZ / "web" / "public" / "empresas-estado"
TAMANHOS = RAIZ / "web" / "lib" / "logotiposEmpresas.json"
LARGURA, ALTURA = 420, 180
BRANCO, ESCURO = (242, 245, 250), (22, 30, 46)


def cor(t: str) -> np.ndarray:
    return np.array([int(t.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)], float)


def abrir(f: Path, ops: list[str]) -> np.ndarray:
    if f.suffix != ".svg":
        return np.asarray(Image.open(f).convert("RGBA")).astype(float)
    t = f.read_text(encoding="utf-8").replace("fillRule", "fill-rule").replace("clipRule", "clip-rule")
    if "semcaixa" in ops:
        t = re.sub(r'<rect[^>]*fill="(?:white|#fff(?:fff)?)"[^>]*?(?:/>|></rect>)', "", t, count=1, flags=re.I)
    png = subprocess.run(["rsvg-convert", "-h", "640", "--keep-aspect-ratio"], input=t.encode(), capture_output=True, check=True).stdout
    return np.asarray(Image.open(io.BytesIO(png)).convert("RGBA")).astype(float)


def semfundo(a: np.ndarray) -> np.ndarray:
    """O branco passa a transparente; na borda, a transparência é a parte de branco que a cor tem."""
    rgb = a[..., :3] * (a[..., 3:] / 255) + 255 * (1 - a[..., 3:] / 255)
    dist = 255 - rgb
    peso = (dist ** 2).sum(-1)
    fundo = rgb.min(-1) > 244
    borda = ndimage.binary_dilation(fundo, iterations=2) & ~fundo
    # A cor cheia de um píxel da borda é a do vizinho mais afastado do branco
    cheia, melhor = dist.copy(), peso.copy()
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            v, w = np.roll(dist, (dy, dx), (0, 1)), np.roll(peso, (dy, dx), (0, 1))
            m = w > melhor
            cheia[m], melhor[m] = v[m], w[m]
    alfa = np.where(borda, np.clip((dist * cheia).sum(-1) / np.maximum(melhor, 1), 0, 1), 1.0)
    alfa[fundo | (borda & (cheia.max(-1) < 60))] = 0  # os pontos quase brancos que a compressão deixa à volta
    return np.dstack([np.where((borda | fundo)[..., None], 255 - cheia, rgb), alfa * 255])


def operar(a: np.ndarray, op: str) -> np.ndarray:
    op, _, zona = op.partition("@")
    if zona:
        x0, y0, x1, y1 = map(float, zona.split(","))
        h, w = a.shape[:2]
        z = np.s_[round(y0 * h):round(y1 * h), round(x0 * w):round(x1 * w)]
        a[z] = operar(a[z].copy(), op)
        return a
    nome, _, v = op.partition(":")
    rgb, lum, croma = a[..., :3], a[..., :3] @ [0.299, 0.587, 0.114], a[..., :3].max(-1) - a[..., :3].min(-1)
    if nome == "semfundo":
        return semfundo(a)
    if nome == "negativo":
        a[..., :3] = np.where(((croma < 40) & (lum < 175))[..., None], BRANCO, rgb)
    elif nome == "positivo":
        a[..., :3] = np.where(((croma < 40) & (lum > 200))[..., None], ESCURO, rgb)
    elif nome == "inverter":
        a[..., :3] = 255 - rgb
    elif nome == "tinta":
        a[..., :3] = cor(v)
    elif nome == "troca":
        de, para = map(cor, v.split(">"))
        a[..., :3] = np.where((np.abs(rgb - de).sum(-1) < 90)[..., None], para, rgb)
    elif nome == "apagar":
        a[..., 3] = 0
    elif nome != "semcaixa":
        raise ValueError(f"operação desconhecida: {op}")
    return a


def preparar(f: Path, ops: list[str]) -> Image.Image:
    a = abrir(f, ops).copy()
    for op in ops:
        a = operar(a, op)
    y, x = np.where(a[..., 3] > 12)
    a = a[y.min():y.max() + 1, x.min():x.max() + 1]
    # A redução faz-se com a cor já multiplicada pela transparência, para não aparecer uma orla
    p = a.copy()
    p[..., :3] *= a[..., 3:] / 255
    im = Image.fromarray(np.clip(p, 0, 255).astype(np.uint8), "RGBa")
    k = min(1, LARGURA / im.width, ALTURA / im.height)
    if k < 1:
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.Resampling.LANCZOS)
    return im.convert("RGBA")


def main() -> None:
    pasta = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "originais"
    tudo = json.loads(CATALOGO.read_text(encoding="utf-8"))
    cat = tudo["empresas"] | tudo["simbolos"]
    DESTINO.mkdir(parents=True, exist_ok=True)
    medidas = {}
    for i, e in cat.items():
        for sufixo, lado in (("", "claro"), ("-escuro", "escuro")):
            # Sem ficheiro próprio para fundo escuro, parte-se do outro
            proprio = lado == "escuro" and e[lado].get("ficheiro")
            f = next(x for x in (pasta / f"{i}{'-escuro' if proprio else ''}{t}" for t in (".svg", ".png", ".webp", ".jpg")) if x.exists())
            im = preparar(f, e[lado].get("operacoes", []))
            imagequant.quantize_pil_image(im, dithering_level=1.0, max_colors=256, min_quality=0, max_quality=95).save(DESTINO / f"{i}{sufixo}.png", optimize=True)
            medidas[f"{i}{sufixo}"] = [im.width, im.height]
    TAMANHOS.write_text(json.dumps(medidas, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(cat), "logótipos,", sum(f.stat().st_size for f in DESTINO.glob("*.png")) // 1024, "KB")


if __name__ == "__main__":
    main()
