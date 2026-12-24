"""Brasões dos 308 municípios e o nome do presidente da câmara, tal como aparecem na página de cada
concelho no Portal Autárquico da DGAL (https://portalautarquico.dgal.gov.pt/pt-PT/entidades-locais/concelhos/).

O presidente da câmara vai para `data/autarquias/presidentes.json` (o nome, a página e a data em que a
página foi lida). É um cargo público; o site mostra só o nome, com a fonte.

Cada brasão é guardado em `web/public/brasoes/<código>.webp`, numa versão pequena (altura de
BRASAO_ALTURA píxeis, o dobro do maior tamanho em que o site o mostra). O índice
`data/autarquias/brasoes.json` guarda a página e a imagem de origem de cada um, para só voltar a
descarregar uma imagem quando a DGAL a troca.

Os brasões mudam muito raramente, por isso este passo não faz parte da recolha diária:
    python -m pipeline brasoes [--forcar]

Aviso legal do portal: "O utilizador pode copiar, importar ou utilizar gratuitamente informações
ou símbolos nacionais disponíveis neste Portal, para uso pessoal ou público, desde que sem
finalidades lucrativas ou ofensivas, devendo contudo mencionar expressamente a fonte de informação."
"""

from __future__ import annotations

import html
import io
import json
import re
from datetime import date
from pathlib import Path
from urllib.parse import urljoin

from .financas_locais import Municipios
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
INDICE = RAIZ / "data" / "autarquias" / "brasoes.json"
PRESIDENTES = RAIZ / "data" / "autarquias" / "presidentes.json"
PASTA = RAIZ / "web" / "public" / "brasoes"
SERVIDOR = "https://portalautarquico.dgal.gov.pt"
LISTA = f"{SERVIDOR}/pt-PT/entidades-locais/concelhos/"
BRASAO_ALTURA = 128
TAMANHO = 4 * 1024 * 1024


def concelhos(pagina: str) -> list[tuple[str, str]]:
    """[(nome, endereço)] das páginas dos concelhos, pela ordem da lista da DGAL."""
    vistos: dict[str, str] = {}
    for m in re.finditer(r'<a[^>]+href="(/pt-PT/entidades-locais/concelhos/[^"/]+/)"[^>]*>(.*?)</a>', pagina, flags=re.S):
        nome = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", m.group(2)))).strip()
        if nome and m.group(1) not in vistos:
            vistos[m.group(1)] = nome
    return [(n, urljoin(SERVIDOR, u)) for u, n in vistos.items()]


def imagem_brasao(pagina: str) -> str | None:
    """Endereço da imagem do brasão na página de um concelho (o ficheiro tem "CoatOfArms" no nome)."""
    m = re.search(r'<img[^>]+src="([^"]*CoatOfArms[^"]*)"', pagina)
    return urljoin(SERVIDOR, html.unescape(m.group(1))) if m else None


_PARTICULAS = {"de", "da", "do", "das", "dos", "e", "d'"}


def nome_proprio(nome: str) -> str:
    """O nome como na DGAL; só quando vem todo em maiúsculas passa a ter só as iniciais em maiúscula."""
    nome = re.sub(r"\s+", " ", nome).strip()
    if nome != nome.upper():
        return nome
    partes = nome.lower().split(" ")
    return " ".join(p if (k and p in _PARTICULAS) else p[:1].upper() + p[1:] for k, p in enumerate(partes))


def presidente_camara(pagina: str) -> str | None:
    """O nome em "Presidente Câmara - <nome>" na caixa de informação da página do concelho."""
    m = re.search(r"<strong>\s*Presidente\s+C(?:&#226;|â)mara\s*-\s*</strong>\s*([^<]+)</div>", pagina)
    if not m:
        return None
    nome = nome_proprio(html.unescape(m.group(1)))
    return nome or None


def fundo_transparente(im):
    """Os brasões que vêm em JPG têm o fundo branco: o branco ligado às margens passa a transparente,
    com uma orla suave, para o brasão assentar em qualquer fundo (também no modo escuro)."""
    from collections import deque

    im = im.convert("RGBA")
    px = im.load()
    w, h = im.size
    # A cor do fundo é a dos cantos, quando é clara e igual nos quatro (branco ou cinzento muito claro)
    cantos = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    if any(c[3] < 255 for c in cantos):
        return im
    ref = tuple(sorted(c[i] for c in cantos)[1] for i in range(3))
    if min(ref) < 170 or any(max(abs(c[i] - ref[i]) for i in range(3)) > 24 for c in cantos):
        return im
    branco = lambda x, y: max(abs(px[x, y][i] - ref[i]) for i in range(3)) <= 24  # noqa: E731
    visto = bytearray(w * h)
    fila = deque((x, y) for x in range(w) for y in (0, h - 1)) + deque((x, y) for y in range(h) for x in (0, w - 1))
    fundo = []
    while fila:
        x, y = fila.popleft()
        if visto[y * w + x] or not branco(x, y):
            continue
        visto[y * w + x] = 1
        fundo.append((x, y))
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visto[ny * w + nx]:
                fila.append((nx, ny))
    if len(fundo) < w * h * 0.05:
        return im
    for x, y in fundo:
        px[x, y] = (255, 255, 255, 0)
    # Orla: os píxeis claros encostados ao fundo ficam meio transparentes
    for x, y in fundo:
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visto[ny * w + nx]:
                r, g, b, a = px[nx, ny]
                perto = max(abs(r - ref[0]), abs(g - ref[1]), abs(b - ref[2]))
                if perto < 70 and a == 255:
                    px[nx, ny] = (r, g, b, round(255 * perto / 70))
    return im


def reduzir(conteudo: bytes) -> bytes:
    """A imagem em WebP, com BRASAO_ALTURA píxeis de altura (nunca aumentada) e fundo transparente
    quando o original o tem."""
    from PIL import Image

    with Image.open(io.BytesIO(conteudo)) as im:
        im = fundo_transparente(im)
        # Corta as margens vazias (transparentes ou brancas) à volta do escudo
        fundo = Image.new("RGBA", im.size, (255, 255, 255, 255))
        diferenca = Image.alpha_composite(fundo, im).convert("L").point(lambda v: 255 if v < 246 else 0)
        caixa = diferenca.getbbox()
        if caixa:
            im = im.crop(caixa)
        if im.height > BRASAO_ALTURA:
            im = im.resize((max(1, round(im.width * BRASAO_ALTURA / im.height)), BRASAO_ALTURA), Image.LANCZOS)
        saida = io.BytesIO()
        im.save(saida, "WEBP", quality=86, method=6)
        return saida.getvalue()


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    """Atualiza os brasões. Devolve True quando algum mudou."""
    cliente = cliente or Cliente(tempo_limite=120)
    municipios = Municipios()
    anterior = json.loads(INDICE.read_text(encoding="utf-8")) if INDICE.exists() else {}
    antes = anterior.get("municipios", {})
    PASTA.mkdir(parents=True, exist_ok=True)
    resultado: dict[str, dict] = {}
    presidentes: dict[str, dict] = {}
    mudou = False
    falhas: list[str] = []
    for nome, pagina in concelhos(cliente.obter(LISTA).texto):
        codigo = municipios.codigo(nome)
        if not codigo:
            falhas.append(f"{nome}: sem código")
            continue
        try:
            texto = cliente.obter(pagina).texto
            img = imagem_brasao(texto)
            presidente = presidente_camara(texto)
            if presidente:
                presidentes[codigo] = {"nome": presidente, "pagina": pagina}
            else:
                falhas.append(f"{nome}: página sem presidente da câmara")
        except (FonteIndisponivel, PedidoInvalido) as e:
            falhas.append(f"{nome}: {e}")
            if codigo in antes:
                resultado[codigo] = antes[codigo]
            continue
        if not img:
            falhas.append(f"{nome}: página sem brasão")
            continue
        ficheiro = PASTA / f"{codigo}.webp"
        if not forcar and antes.get(codigo, {}).get("imagem") == img and ficheiro.exists():
            resultado[codigo] = antes[codigo]
            continue
        try:
            ficheiro.write_bytes(reduzir(cliente.obter(img, tamanho_maximo=TAMANHO).conteudo))
        except (FonteIndisponivel, PedidoInvalido, OSError) as e:
            falhas.append(f"{nome}: {e}")
            continue
        resultado[codigo] = {"pagina": pagina, "imagem": img}
        mudou = True
    # Largura e altura de cada imagem, para a página reservar o espaço antes de a imagem chegar
    from PIL import Image

    for codigo, info in resultado.items():
        ficheiro = PASTA / f"{codigo}.webp"
        if ficheiro.exists():
            with Image.open(ficheiro) as im:
                resultado[codigo] = {**info, "largura": im.width, "altura": im.height}
    for f in falhas:
        print(f"  brasões: {f}")
    if not resultado:
        raise FonteIndisponivel("Portal Autárquico: nenhum brasão encontrado")
    if mudou or resultado != antes:
        INDICE.parent.mkdir(parents=True, exist_ok=True)
        INDICE.write_text(json.dumps({
            "fonte": "Direção-Geral das Autarquias Locais (DGAL), Portal Autárquico",
            "url": LISTA,
            "atualizado": date.today().isoformat(),
            "municipios": dict(sorted(resultado.items())),
        }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if presidentes:
        PRESIDENTES.write_text(json.dumps({
            "fonte": "Direção-Geral das Autarquias Locais (DGAL), Portal Autárquico",
            "url": LISTA,
            "verificado": date.today().isoformat(),
            "municipios": dict(sorted(presidentes.items())),
        }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Brasões: {len(resultado)} municípios; presidentes da câmara: {len(presidentes)} ({len(falhas)} por resolver)")
    return mudou
