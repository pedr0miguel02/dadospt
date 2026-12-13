"""Converte as bandeiras SVG do pacote flag-icons (MIT) em WebP 120×90 para public/bandeiras/mundo.

Uso: python3 scripts/gerar-bandeiras.py <pasta flags/4x3 do flag-icons> public/bandeiras/mundo todas
"""
import asyncio, json, os, sys
from io import BytesIO
from PIL import Image
from playwright.async_api import async_playwright

ORIGEM, DESTINO, DADOS = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(DESTINO, exist_ok=True)
# "todas": todas as bandeiras do pacote (países e territórios); senão, só os países dos dados e a UE
codigos = sorted(f[:-4].upper() for f in os.listdir(ORIGEM) if f.endswith(".svg")) if DADOS == "todas" else sorted(json.load(open(DADOS))["paises"].keys()) + ["EU"]
codigos = [c for c in codigos if os.path.exists(os.path.join(ORIGEM, f"{c.lower()}.svg"))]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page(viewport={"width": 400, "height": 300}, device_scale_factor=1)
        for c in codigos:
            svg = open(os.path.join(ORIGEM, f"{c.lower()}.svg"), encoding="utf-8").read()
            await pg.set_content(f'<html><body style="margin:0;background:transparent"><div id="b" style="width:120px;height:90px">{svg}</div><style>#b svg{{width:120px;height:90px;display:block}}</style></body></html>')
            png = await pg.locator("#b").screenshot(omit_background=True)
            im = Image.open(BytesIO(png)).convert("RGBA")
            im.save(os.path.join(DESTINO, f"{c.lower()}.webp"), "WEBP", quality=86, method=6)
        await b.close()
    print(len(codigos), "bandeiras")

asyncio.run(main())
