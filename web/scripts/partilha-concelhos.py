"""Gera a imagem de partilha (1200×630) de cada concelho: o brasão, o nome, o distrito e o lugar do concelho no
mapa de Portugal. Sem números (não ficam desatualizadas). Saída: web/public/partilha/concelhos/<código>.jpg (JPEG, cerca de 35 kB cada).

Usa o brasão de web/public/brasoes (DGAL), os desenhos dos concelhos de lib/mapaConcelhos.ts (CAOP, DGT) e a
letra do site (Google Sans Flex). Correr quando mudarem os brasões ou os concelhos:
    python3 -I scripts/partilha-concelhos.py
"""

from __future__ import annotations

import io
import re
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

WEB = Path(__file__).resolve().parents[1]
SAIDA = WEB / "public" / "partilha" / "concelhos"
W, H, S = 1200, 630, 2  # tamanho final e supersampling
PEDRA, TINTA, TINTA2, AZUL, CINZA = (255, 255, 255), (10, 22, 38), (70, 86, 107), (23, 100, 242), (211, 226, 251)
DISTRITOS = {
    "01": "Aveiro", "02": "Beja", "03": "Braga", "04": "Bragança", "05": "Castelo Branco", "06": "Coimbra", "07": "Évora", "08": "Faro",
    "09": "Guarda", "10": "Leiria", "11": "Lisboa", "12": "Portalegre", "13": "Porto", "14": "Santarém", "15": "Setúbal",
    "16": "Viana do Castelo", "17": "Vila Real", "18": "Viseu",
}


def letra(peso: int, tamanho: int) -> ImageFont.FreeTypeFont:
    woff = WEB / "node_modules" / "@fontsource-variable" / "google-sans-flex" / "files" / "google-sans-flex-latin-wght-normal.woff2"
    f = TTFont(str(woff))
    f.flavor = None
    b = io.BytesIO()
    f.save(b)
    b.seek(0)
    fonte = ImageFont.truetype(b, tamanho * S)
    fonte.set_variation_by_axes([peso])
    return fonte


def formas() -> list[tuple[str, str, list[list[tuple[float, float]]]]]:
    s = (WEB / "lib" / "mapaConcelhos.ts").read_text(encoding="utf-8")
    res = []
    for m in re.finditer(r'\{ codigo: "(\d{4})", nome: "([^"]+)"[^}]*?d: "([^"]+)"', s):
        aneis = []
        for sub in re.findall(r"M[^M]+", m.group(3)):
            pts = [(float(a), float(b)) for a, b in re.findall(r"(-?[\d.]+),(-?[\d.]+)", sub)]
            if len(pts) > 2:
                aneis.append(pts)
        res.append((m.group(1), m.group(2), aneis))
    return res


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    todas = formas()
    xs = [x for _, _, a in todas for r in a for x, _ in r]
    ys = [y for _, _, a in todas for r in a for _, y in r]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    altura_mapa = 520
    escala = altura_mapa / (y1 - y0)
    largura_mapa = (x1 - x0) * escala
    mx, my = W - 56 - largura_mapa, (H - altura_mapa) / 2
    nome_f, dist_f, marca_f = letra(600, 78), letra(430, 28), letra(600, 30)
    for codigo, nome, _ in todas:
        im = Image.new("RGB", (W * S, H * S), PEDRA)
        d = ImageDraw.Draw(im)
        # O mapa: todos os concelhos a cinzento, este a azul
        for c, _, aneis in todas:
            for r in aneis:
                d.polygon([((mx + (x - x0) * escala) * S, (my + (y - y0) * escala) * S) for x, y in r], fill=AZUL if c == codigo else CINZA, outline=PEDRA if c != codigo else AZUL, width=1)
        # O brasão
        x = 64
        b = WEB / "public" / "brasoes" / f"{codigo}.webp"
        if b.exists():
            br = Image.open(b).convert("RGBA")
            h = 210 * S
            br = br.resize((round(br.width * h / br.height), h), Image.LANCZOS)
            im.paste(br, (x * S, 64 * S), br)
        # O nome (encolhe até caber) e o distrito
        tam = 78
        f = nome_f
        while d.textlength(nome, font=f) > (mx - x - 40) * S and tam > 40:
            tam -= 4
            f = letra(600, tam)
        d.text((x * S, 318 * S), nome, font=f, fill=TINTA)
        reg = codigo[:2]
        sub = "Região Autónoma dos Açores" if reg[0] == "4" else "Região Autónoma da Madeira" if reg[0] == "3" else f"Distrito de {DISTRITOS.get(reg, '')}"
        d.text((x * S, (318 + tam * 1.18) * S), f"Concelho · {sub}".replace(" · ", ", "), font=dist_f, fill=TINTA2)
        # A marca: a Agulha (components/Marca.tsx) e o nome ao lado
        k, ax, ay = 0.42 * S, (x - 4) * S, 528 * S
        aro = [ax + (46 - 38) * k, ay + (62 - 38) * k, ax + (46 + 38) * k, ay + (62 + 38) * k]
        d.ellipse(aro, outline=TINTA, width=round(13 * k))
        p1, p2 = (ax + 75.86 * k, ay + 23.78 * k), (ax + 80.79 * k, ay + 17.48 * k)
        d.line((p1, p2), fill=AZUL, width=round(13 * k))
        for px, py in (p1, p2):
            d.ellipse([px - 6.5 * k, py - 6.5 * k, px + 6.5 * k, py + 6.5 * k], fill=AZUL)
        d.text(((x + 44) * S, 536 * S), "Lusómetro", font=marca_f, fill=TINTA)
        im = im.resize((W, H), Image.LANCZOS)
        im.save(SAIDA / f"{codigo}.jpg", "JPEG", quality=82, optimize=True, progressive=True)
    print(f"{len(todas)} imagens em {SAIDA}")


if __name__ == "__main__":
    main()
