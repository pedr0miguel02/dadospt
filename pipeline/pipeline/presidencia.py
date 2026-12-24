"""Promulgações e vetos de diplomas do Governo, como a Presidência da República os anuncia no seu sítio
(presidencia.pt, secção Atividade Legislativa). Os dados abertos da Assembleia só têm os decretos da
Assembleia; os do Governo (decretos-leis e outros) só a Presidência os publica, em notícias.

Lê-se a lista da Atividade Legislativa e o RSS do sítio (as entradas mais recentes) e, de cada
anúncio novo sobre diplomas do Governo, a data, a decisão e a descrição de cada diploma. O registo vai
acumulando: data/parlamento/presidencia.json guarda todos os anúncios desde a primeira leitura.

O aviso legal da Presidência permite usar os conteúdos sem fins lucrativos, indicando a fonte.
"""

from __future__ import annotations

import html
import json
import re
from pathlib import Path

from .rede import Cliente

BASE = "https://www.presidencia.pt"
LISTA = BASE + "/atualidade/atividade-legislativa"
RSS = BASE + "/rss-feed/"
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
ANUNCIO = re.compile(r"^/atualidade/toda-a-atualidade/\d{4}/\d{2}/[a-z0-9-]+/$")


def _texto(t: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t or ""))).strip()


def data_iso(t: str) -> str | None:
    """ "09 de dezembro de 2026" → "2026-12-09"."""
    m = re.search(r"(\d{1,2}) de ([a-zç]+) de (\d{4})", (t or "").lower())
    if not m or m.group(2) not in MESES:
        return None
    return f"{m.group(3)}-{MESES.index(m.group(2)) + 1:02d}-{int(m.group(1)):02d}"


def _caminho(url: str) -> str | None:
    c = re.sub(r"^https?://(www\.)?presidencia\.pt", "", (url or "").strip())
    return c if ANUNCIO.match(c) else None


def relevante(titulo: str) -> bool:
    """Anúncios de decisões sobre diplomas do Governo (os decretos da Assembleia vêm dos dados da AR)."""
    t = (titulo or "").lower()
    return bool(re.search(r"\b(promulga|veta|devolve)", t)) and "governo" in t


def anuncios_da_lista(pagina: str) -> list[tuple[str, str]]:
    """(caminho, título) dos anúncios na página da Atividade Legislativa."""
    res = []
    for a in re.findall(r"<article[^>]*>(.*?)</article>", pagina, flags=re.S):
        h = re.search(r'href="([^"]+)"', a)
        c = _caminho(h.group(1)) if h else None
        if not c:
            continue
        titulo = _texto(re.sub(r"(?s).*Atividade Legislativa", "", a))
        titulo = re.sub(r"\s*\d{1,2} de [a-zç]+ de \d{4}\s*$", "", titulo).strip()
        res.append((c, titulo))
    return res


def anuncios_do_rss(xml: str) -> list[tuple[str, str]]:
    res = []
    for it in re.findall(r"<item>(.*?)</item>", xml, flags=re.S):
        t = re.search(r"<title>(.*?)</title>", it, flags=re.S)
        l = re.search(r"<link>\s*(.*?)\s*</link>", it, flags=re.S)
        c = _caminho(l.group(1)) if l else None
        if c and t:
            res.append((c, _texto(t.group(1))))
    return res


def ler_anuncio(pagina: str, caminho: str) -> dict | None:
    """A data, a decisão e os diplomas de um anúncio."""
    i = pagina.find("<h1")
    if i < 0:
        return None
    corpo = pagina[i:]
    fim = corpo.find("Partilhar")
    corpo = corpo[: fim if fim > 0 else 20000]
    titulo = _texto(re.search(r"<h1[^>]*>(.*?)</h1>", corpo, flags=re.S).group(1)) if "<h1" in corpo else ""
    texto = _texto(re.sub(r"<h1[^>]*>.*?</h1>", " ", corpo, flags=re.S))
    data = data_iso(texto[:80])
    if not data or not relevante(titulo):
        return None
    decisao = "veto" if re.search(r"\b(veta|vetou|devolve|devolveu)", (titulo + " " + texto[:400]).lower()) else "promulgacao"
    # Os diplomas: os itens de uma lista ("- Diploma que …;") ou a frase única ("… o diploma do Governo que …")
    linhas = [_texto(x) for x in re.findall(r"<li[^>]*>(.*?)</li>", corpo, flags=re.S)]
    if not linhas:
        partes = re.split(r"\s[-–]\s(?=[A-ZÁÉÍÓÚÂÊÔ])", texto)
        linhas = [p.strip() for p in partes[1:]] if len(partes) > 1 else []
    linhas = [re.sub(r"[;.]\s*$", "", l).strip() for l in linhas if len(l) > 15]
    if not linhas:
        # a frase acaba num ponto que não seja de uma sigla («I. P.») nem seguido de vírgula
        m = re.search(r"(diploma do Governo que .+?)(?<!\b[A-Z])\.(?=\s+[A-ZÁÉÍÓÚÂÊÔ«]|\s*$)", texto, flags=re.I | re.S)
        linhas = [m.group(1).strip().rstrip(".")] if m else []
    if not linhas:
        return None
    tipo = None
    if re.search(r"decretos?-leis?", texto[:300], flags=re.I):
        tipo = "Decreto-Lei"
    elif re.search(r"decreto regulamentar", texto[:300], flags=re.I):
        tipo = "Decreto Regulamentar"
    return {
        "url": BASE + caminho,
        "titulo": titulo,
        "data": data,
        "decisao": decisao,
        "tipo": tipo,
        "diplomas": [l[:1].upper() + l[1:] for l in linhas],
    }


def recolher(cliente: Cliente, caminho_saida: Path) -> dict:
    """O registo acumulado dos anúncios (os antigos e os novos)."""
    antigo = json.loads(caminho_saida.read_text(encoding="utf-8")) if caminho_saida.exists() else {}
    anuncios = {a["url"]: a for a in antigo.get("anuncios") or []}
    candidatos = anuncios_da_lista(cliente.obter(LISTA).texto)
    try:
        candidatos += anuncios_do_rss(cliente.obter(RSS).texto)
    except Exception as e:  # noqa: BLE001 - a lista chega para os mais recentes
        print(f"Presidência: RSS indisponível ({str(e)[:120]}).")
    vistos: set[str] = set()
    for caminho, titulo in candidatos:
        url = BASE + caminho
        if url in vistos or url in anuncios or not relevante(titulo):
            continue
        vistos.add(url)
        a = ler_anuncio(cliente.obter(url).texto, caminho)
        if a:
            anuncios[url] = a
    lista = sorted(anuncios.values(), key=lambda a: (a["data"], a["url"]), reverse=True)
    if not lista:
        raise ValueError("sem anúncios da Presidência sobre diplomas do Governo")
    return {
        "anuncios": lista,
        "desde": antigo.get("desde") or min(a["data"] for a in lista),
        "url": LISTA,
        "fonte": "Presidência da República",
    }
