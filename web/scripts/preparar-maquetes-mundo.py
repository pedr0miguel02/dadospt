"""As maquetes 3D da sede da NATO e da sede da ONU (páginas /nato e /onu).

Corre-se à mão, uma vez, numa pasta com os ficheiros já descarregados:

    python web/scripts/preparar-maquetes-mundo.py PASTA

Fontes (todas oficiais e de uso livre):
- NATO, Bruxelas: UrbIS 3D, folha 04000 (Paradigm, CC0): PASTA/bruxelas.gpkg. A fotografia aérea oficial mostra a sede em quadrados
  grandes, por segurança: o telhado é desenhado.
- Nova Iorque: NYC 3-D Building Model (City of New York, OTI), os polígonos 24246, 24228, 3567 e 8515 da folha DA12, em metros e
  separados por corpo em PASTA/nova-iorque.pkl, e fotografia aérea do estado (NYS ITS Orthos): PASTA/o-novaiorque.jpg

As funções são as de preparar-maquetes.py; as fachadas são desenhadas em maquetes-ladrilhos.html. Os recortes tiram-se como lá se diz.
"""
import importlib.util
import json
import pickle
import sys
from pathlib import Path

import numpy as np
from PIL import Image

AQUI = Path(__file__).resolve().parent
_e = importlib.util.spec_from_file_location("preparar_maquetes", AQUI / "preparar-maquetes.py")
pm = importlib.util.module_from_spec(_e)
_e.loader.exec_module(pm)
PASTA, WEB, SAIDA = Path(sys.argv[1] if len(sys.argv) > 1 else "."), pm.WEB, pm.SAIDA
pm.LADRILHOS.update({"vidronato": (10.8, 14.8), "telhaclara": (7.2, 7.2), "vidroverde": (8.4, 14.64), "marmore": (7.2, 7.2)})


def nova_iorque():
    """O Secretariado, a Assembleia Geral, as conferências, a biblioteca e o anexo, em metros (os polígonos 24246, 24228, 3567 e 8515 da folha DA12)."""
    c = pickle.loads((PASTA / "nova-iorque.pkl").read_bytes())
    return [
        (lambda n, w, h, c: "vidroverde" if abs(n[0] * 0.88 - n[1] * 0.48) > 0.7 and h > 9 else "marmore", c["secretariado"]),
        (lambda n, w, h, c: "vidronato" if n[0] * 0.48 + n[1] * 0.88 > 0.75 and h > 9 else "marmore", c["assembleia"]),
        (lambda n, w, h, c: "marmore" if h < 6 else "vidrofaixa", c["conferencias"]),
        (lambda n, w, h, c: "marmore" if h < 8 else "vidrofaixa", c["biblioteca"]),
        (lambda n, w, h, c: "marmore" if h < 8 else "vidrofaixa", c["anexo"]),
    ]


def imagens(novos):
    import base64
    import io

    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        b = p.chromium.launch()
        g = b.new_page()
        g.goto((AQUI / "maquetes-ladrilhos.html").as_uri())
        for n, px in {"vidronato": 44, "telhaclara": 28, "vidroverde": 48, "marmore": 34}.items():
            d = g.evaluate(f"fazer('{n}',{px})")
            Image.open(io.BytesIO(base64.b64decode(d.split(",")[1]))).convert("RGB").save(SAIDA / f"{n}.webp", quality=74, method=6)
        b.close()
    for n in novos:
        im = Image.open(PASTA / f"o-{n}.jpg")
        im.thumbnail((1500, 1500), Image.LANCZOS)
        im.save(SAIDA / f"{n}-telhado.webp", quality=62, method=6)


if __name__ == "__main__":
    pm.PASTA = PASTA
    f = WEB / "lib" / "maquetes.json"
    m = json.loads(f.read_text())
    m["nato"] = pm.desenhado("nato", [(lambda n, w, h, c: "metal" if h < 4 else "vidronato", pm.de_bruxelas(659387))], "telhaclara", 14)
    m["novaiorque"] = pm.desenhado("novaiorque", nova_iorque())
    imagens([n for n in ("novaiorque",)])
    f.write_text(json.dumps(m))
