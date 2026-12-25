"""Símbolos dos partidos políticos, como estão no registo do Tribunal Constitucional
(https://www.tribunalconstitucional.pt/tc/partidos.html: "Partidos registados e suas denominações,
siglas e símbolos").

Cada símbolo é guardado em `web/public/partidos/<id>.webp` (o id é o do site, em web/lib/partidos.ts),
numa versão pequena com fundo transparente, e o índice em `data/eleicoes/simbolos.json` (a página, a
imagem de origem, a sigla e a denominação no registo). Uma coligação mostra os símbolos dos partidos que
a formam (como manda a lei dos partidos: os símbolos das coligações reproduzem os dos partidos).

O registo guarda o símbolo com que cada partido se inscreveu, que nalguns casos já não é o que o partido usa
(ex.: o PS). Para esses, o símbolo vem do sítio oficial do próprio partido (ATUAIS): só a marca gráfica, sem
o nome por extenso, que não se leria no tamanho em que o site a mostra. Os SVG passam a imagem com o
rsvg-convert (nunca se servem tal como vêm). Os partidos que já não estão no registo (extintos) ficam sem
símbolo. Muda raramente:
    python -m pipeline simbolos [--forcar]
"""

from __future__ import annotations

import html
import io
import json
import re
from datetime import date
from pathlib import Path
from urllib.parse import urljoin

from .brasoes import fundo_transparente
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
INDICE = RAIZ / "data" / "eleicoes" / "simbolos.json"
# O tamanho de cada símbolo, para o site (os componentes do browser não leem data/)
TAMANHOS = RAIZ / "web" / "lib" / "simbolosPartidos.json"
PASTA = RAIZ / "web" / "public" / "partidos"
PAGINA = "https://www.tribunalconstitucional.pt/tc/partidos.html"
ALTURA = 96
TAMANHO = 4 * 1024 * 1024

# Sigla no registo -> id do partido no site
IDS = {
    "PCP": "pcp", "CDS-PP": "cds", "PPD/PSD": "psd", "PS": "ps", "PCTP/MRPP": "pctp", "PPM": "ppm", "PEV": "pev",
    "MPT": "mpt", "B.E.": "be", "PTP": "ptp", "PAN": "pan", "MAS": "mas", "L": "livre", "JPP": "jpp", "ADN": "adn",
    "NC": "nc", "A)T": "atua", "IL": "il", "CH": "ch", "R.I.R.": "rir", "VP": "volt", "ND": "nd", "PLS": "pls",
    "TU": "tu",
}


# Símbolo atual, do sítio oficial do partido: (endereço, opções). "bloco": fica só a primeira marca a contar da
# esquerda, separada do resto por um espaço vazio, procurada na fração de cima da imagem indicada; "cor": a
# cor do partido, para os logótipos que o sítio só tem em branco (a cor é sempre a do próprio sítio); "caminhos":
# os <path> do SVG que são a marca, sem o nome por extenso; "na_pagina": o SVG está escrito na página, depois
# deste texto. Os do PCP, do BE e do JPP no registo têm 40 píxeis de altura e viam-se desfocados.
ATUAIS: dict[str, tuple[str, dict]] = {
    "ps": ("https://ps.pt/wp-content/uploads/2021/07/ps-logo-cor-letrasCOR.svg", {"bloco": 1.0}),
    "psd": ("https://www.psd.pt/themes/psd/logo.svg", {"bloco": 1.0, "cor": "#FF6500"}),
    "il": ("https://iniciativaliberal.pt/wp-content/uploads/Android-Devices-Icon.png", {}),
    "livre": ("https://partidolivre.pt/wp-content/uploads/2025/05/cropped-Simbolosemfundo-192x192.png", {}),
    "pan": ("https://www.pan.com.pt/files/themes/pan_theme/apple-touch-icon.png", {}),
    "pcp": ("https://www.pcp.pt/", {"na_pagina": '<a id="brand"', "caminhos": [1, 2], "cor": "#B20000"}),
    "be": ("https://bloco.org/themes/custom/b5subtema/logo.svg", {"caminhos": [1], "cor": "#EE4655"}),
    "jpp": ("https://juntospelopovo.pt/wp-content/uploads/2024/09/cropped-iconjpp-270x270.png", {}),
    "mpt": ("https://mpt.pt/uploads/imgsite/logo.png", {"bloco": 1.0}),
    "volt": ("https://voltportugal.org/img/containers/assets/illustrations-volt/volt_logo_stars.png/fc274ceeef0cf833b490d9bfe17ab45c/volt_logo_stars.png", {}),
}


def svg_da_marca(texto: str, opcoes: dict) -> str:
    """O SVG só com a marca: tirado da página, se for o caso, com os caminhos pedidos e na cor do partido."""
    if marca := opcoes.get("na_pagina"):
        m = re.search(r"<svg.*?</svg>", texto[texto.index(marca):], flags=re.S)
        if not m:
            raise ValueError("sem SVG na página")
        texto = m[0]
    if caminhos := opcoes.get("caminhos"):
        todos = re.findall(r"<path\b.*?/>", texto, flags=re.S)
        abre = re.search(r"<svg\b[^>]*>", texto, flags=re.S)
        if not abre or max(caminhos) >= len(todos):
            raise ValueError("o SVG mudou de desenho")
        texto = abre[0] + "".join(todos[k] for k in caminhos) + "</svg>"
    if cor := opcoes.get("cor"):
        texto = re.sub(r"#fff(?:fff)?\b|(?<=fill=\")white(?=\")", cor, texto, flags=re.I)
    return texto


def _rasterizar(conteudo: bytes, url: str, opcoes: dict) -> bytes:
    """PNG do SVG (com o rsvg-convert); os outros formatos ficam como estão."""
    if not url.lower().split("?")[0].endswith(".svg") and "na_pagina" not in opcoes:
        return conteudo
    import subprocess

    texto = svg_da_marca(conteudo.decode("utf-8", errors="replace"), opcoes)
    r = subprocess.run(["rsvg-convert", "-h", "400"], input=texto.encode("utf-8"), capture_output=True, check=True)
    return r.stdout


def _primeira_marca(im, fracao: float):
    """Recorta a primeira marca a contar da esquerda (colunas com tinta, até um espaço vazio)."""
    w, h = im.size
    alfa = im.getchannel("A").crop((0, 0, w, max(1, int(h * fracao))))
    colunas = [any(alfa.getpixel((x, y)) > 40 for y in range(0, alfa.height, 2)) for x in range(w)]
    inicio = next((x for x, c in enumerate(colunas) if c), 0)
    vazio = max(3, int(w * 0.015))
    fim, seguidos = inicio, 0
    for x in range(inicio, w):
        if colunas[x]:
            fim, seguidos = x, 0
        else:
            seguidos += 1
            if seguidos >= vazio:
                break
    parte = im.crop((inicio, 0, fim + 1, h))
    caixa = parte.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    return parte.crop(caixa) if caixa else parte


def _texto(t: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t))).strip()


def registo(pagina: str) -> list[dict]:
    """[{denominacao, sigla, imagem}] das linhas da tabela do registo (cada linha com um símbolo)."""
    tabela = pagina[pagina.find('<div id="partidos">'):]
    linhas = []
    for tr in re.findall(r"<tr>(.*?)</tr>", tabela, flags=re.S):
        celulas = re.findall(r"<td[^>]*>(.*?)</td>", tr, flags=re.S)
        img = re.search(r'<img[^>]+src="([^"]+)"', tr)
        if len(celulas) < 3 or not img:
            continue
        siglas = re.findall(r'<td class="h7b">(.*?)</td>', tr, flags=re.S)
        if not siglas:
            continue
        linhas.append({"denominacao": _texto(celulas[0]), "sigla": _texto(siglas[0]), "imagem": urljoin(PAGINA, html.unescape(img.group(1)))})
    return linhas


def reduzir(conteudo: bytes, bloco: float | None = None) -> bytes:
    from PIL import Image

    with Image.open(io.BytesIO(conteudo)) as im:
        im = fundo_transparente(im.convert("RGBA"))
        if bloco:
            im = _primeira_marca(im, bloco)
        fundo = Image.new("RGBA", im.size, (255, 255, 255, 255))
        diferenca = Image.alpha_composite(fundo, im).convert("L").point(lambda v: 255 if v < 246 else 0)
        caixa = diferenca.getbbox()
        if caixa:
            im = im.crop(caixa)
        if im.height > ALTURA:
            im = im.resize((max(1, round(im.width * ALTURA / im.height)), ALTURA), Image.LANCZOS)
        saida = io.BytesIO()
        im.save(saida, "WEBP", quality=90, method=6)
        return saida.getvalue()


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    cliente = cliente or Cliente()
    anterior = json.loads(INDICE.read_text(encoding="utf-8")) if INDICE.exists() else {}
    antes = anterior.get("partidos", {})
    PASTA.mkdir(parents=True, exist_ok=True)
    resultado: dict[str, dict] = {}
    mudou = False
    no_registo: dict[str, dict] = {}
    for linha in registo(cliente.obter(PAGINA).texto):
        pid = IDS.get(linha["sigla"])
        if not pid:
            print(f"  símbolos: sigla sem id no site: {linha['sigla']} ({linha['denominacao']})")
            continue
        no_registo[pid] = linha
        if pid in ATUAIS:
            continue  # o símbolo vem do sítio do partido (mais abaixo)
        ficheiro = PASTA / f"{pid}.webp"
        if not forcar and antes.get(pid, {}).get("imagem") == linha["imagem"] and ficheiro.exists():
            resultado[pid] = antes[pid]
            continue
        try:
            ficheiro.write_bytes(reduzir(cliente.obter(linha["imagem"], tamanho_maximo=TAMANHO).conteudo))
        except (FonteIndisponivel, PedidoInvalido, OSError) as e:
            print(f"  símbolos: {linha['sigla']}: {e}")
            if pid in antes:
                resultado[pid] = antes[pid]
            continue
        resultado[pid] = {**linha}
        mudou = True
    # Os símbolos atuais, dos sítios dos partidos, por cima dos do registo
    for pid, (url, opcoes) in ATUAIS.items():
        ficheiro = PASTA / f"{pid}.webp"
        if not forcar and antes.get(pid, {}).get("imagem") == url and ficheiro.exists():
            resultado[pid] = antes[pid]
            continue
        try:
            bruto = _rasterizar(cliente.obter(url, tamanho_maximo=TAMANHO).conteudo, url, opcoes)
            ficheiro.write_bytes(reduzir(bruto, opcoes.get("bloco")))
        except (FonteIndisponivel, PedidoInvalido, OSError, ValueError, __import__("subprocess").SubprocessError) as e:
            print(f"  símbolos: {pid} (sítio do partido): {e}")
            continue
        registo_pid = no_registo.get(pid, {})
        resultado[pid] = {"denominacao": registo_pid.get("denominacao"), "sigla": registo_pid.get("sigla"), "imagem": url, "origem": "sítio oficial do partido"}
        mudou = True
    from PIL import Image

    for pid, info in resultado.items():
        with Image.open(PASTA / f"{pid}.webp") as im:
            resultado[pid] = {**info, "largura": im.width, "altura": im.height}
    if not resultado:
        raise FonteIndisponivel("Tribunal Constitucional: nenhum símbolo encontrado")
    if mudou or resultado != antes:
        INDICE.parent.mkdir(parents=True, exist_ok=True)
        INDICE.write_text(json.dumps({
            "fonte": "Tribunal Constitucional, registo dos partidos políticos",
            "url": PAGINA,
            "atualizado": date.today().isoformat(),
            "partidos": dict(sorted(resultado.items())),
        }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    TAMANHOS.write_text(json.dumps({k: [v["largura"], v["altura"]] for k, v in sorted(resultado.items())}) + "\n", encoding="utf-8")
    print(f"Símbolos dos partidos: {len(resultado)}")
    return mudou
