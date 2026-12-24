"""Prepara as bandeiras do pacote flag-icons (MIT) para public/bandeiras/mundo.

Uso: python3 scripts/gerar-bandeiras.py <pasta com 4x3 e 1x1, já passada pelo svgo> public/bandeiras/mundo

As bandeiras leves ficam em SVG (nítidas em qualquer tamanho). As que têm brasões pesados (mais de 9 KB) ficam em WebP a
800×600. Em mundo/ está a bandeira de 4:3 e em mundo/r/ a quadrada, para os círculos. A lista das que ficam em WebP sai para
lib/bandeirasImagem.ts.
"""
import asyncio, os, re, shutil, sys
from io import BytesIO
from PIL import Image
from playwright.async_api import async_playwright

ORIGEM, DESTINO, LIMITE = sys.argv[1], sys.argv[2], 9000


async def main():
    if os.path.isdir(DESTINO):
        shutil.rmtree(DESTINO)
    pesadas = set()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 800, "height": 600})
        for pasta, sub, larg in (("4x3", "", 800), ("1x1", "r", 600)):
            os.makedirs(os.path.join(DESTINO, sub), exist_ok=True)
            for f in sorted(os.listdir(os.path.join(ORIGEM, pasta))):
                nome, svg = f[:-4], open(os.path.join(ORIGEM, pasta, f), encoding="utf-8").read()
                w, h = (640, 480) if pasta == "4x3" else (512, 512)
                svg = re.sub(r"<svg\b(?![^>]*\swidth=)", f'<svg width="{w}" height="{h}"', svg, count=1)
                if len(svg) <= LIMITE:
                    open(os.path.join(DESTINO, sub, f), "w", encoding="utf-8").write(svg)
                    continue
                pesadas.add((sub + "/" if sub else "") + nome)
                await pg.set_content(f'<body style="margin:0"><div id="folha-b" style="width:{larg}px;height:600px">{svg}</div><style>#folha-b svg{{width:{larg}px;height:600px;display:block}}</style>')
                im = Image.open(BytesIO(await pg.locator("#folha-b").screenshot(omit_background=True))).convert("RGBA")
                im.save(os.path.join(DESTINO, sub, f"{nome}.webp"), "WEBP", quality=84, method=6)
        await b.close()
    lista = " ".join(sorted(pesadas))
    open("lib/bandeirasImagem.ts", "w", encoding="utf-8").write(
        "/** Gerado por scripts/gerar-bandeiras.py: as bandeiras com brasões pesados, guardadas em WebP; as outras estão em SVG. */\n"
        f'const EM_IMAGEM = new Set("{lista}".split(" "));\n\n'
        "/** O endereço da bandeira de um código ISO, em 4:3 ou quadrada (para os círculos). */\n"
        "export function enderecoBandeira(iso: string, quadrada = false): string {\n"
        "  const c = `${quadrada ? \"r/\" : \"\"}${iso.toLowerCase()}`;\n"
        "  return `/bandeiras/mundo/${c}.${EM_IMAGEM.has(c) ? \"webp\" : \"svg\"}`;\n"
        "}\n")
    print(len(pesadas), "em WebP")


asyncio.run(main())
