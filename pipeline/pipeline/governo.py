"""Composição do Governo em funções, a partir do Portal do Governo (portugal.gov.pt).

O portal tem uma página por cargo: a do primeiro-ministro, a de cada ministro
(`/area-de-governo/<área>/ministro`) e a de cada secretário de Estado
(`/area-de-governo/<área>/secretarios-de-estado/<pasta>`, ou `/primeiro-ministro/secretarios-de-estado/<pasta>`).
O mapa do site (sitemap.xml) lista essas páginas; cada página traz, nos dados que acompanham o HTML
(`__NEXT_DATA__`), quem ocupou o cargo neste Governo, com as datas, o sexo e a fotografia oficial.

Só se guardam factos (nome, cargo, datas, sexo) e as fotografias, reduzidas; as biografias ficam no
portal (o site liga para lá). Saída: data/parlamento/governo.json e data/parlamento/fotos/gov-<id>.webp.
"""

from __future__ import annotations

import io
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

from .rede import Cliente

BASE = "https://portugal.gov.pt"
SITEMAP = BASE + "/sitemap.xml"
TAMANHO_SITEMAP = 40 * 1024 * 1024
TAMANHO_PAGINA = 8 * 1024 * 1024
SEM_DATA = "0001-01-01"
TAMANHO_FOTO = 4 * 1024 * 1024
MAX_FOTOS_NOVAS = 120
LADO_RETRATO = 240
ORDEM_TIPO = {"pm": 0, "ministro": 1, "se": 2}


def governo_atual(sitemap: str) -> str | None:
    """O Governo em funções: o "gcNN" com o número mais alto que tem páginas de áreas de governo."""
    nums = [int(n) for n in re.findall(r"<loc>https://portugal\.gov\.pt/gc(\d+)/area-de-governo/", sitemap)]
    return f"gc{max(nums)}" if nums else None


def paginas_do_governo(sitemap: str, gc: str) -> list[tuple[str, str, str]]:
    """(tipo, área, caminho) das páginas de cada cargo do Governo `gc`, por esta ordem: primeiro-ministro,
    ministros e secretários de Estado."""
    locs = re.findall(rf"<loc>https://portugal\.gov\.pt/{gc}/([^<]+)</loc>", sitemap)
    res: list[tuple[str, str, str]] = []
    vistos: set[str] = set()
    for loc in locs:
        loc = loc.strip("/")
        tipo = area = None
        if loc == "primeiro-ministro":
            tipo, area = "pm", "primeiro-ministro"
        elif m := re.fullmatch(r"area-de-governo/([a-z0-9-]+)/ministro", loc):
            tipo, area = "ministro", m.group(1)
        elif m := re.fullmatch(r"area-de-governo/([a-z0-9-]+)/secretarios-de-estado/[a-z0-9-]+", loc):
            tipo, area = "se", m.group(1)
        elif re.fullmatch(r"primeiro-ministro/secretarios-de-estado/[a-z0-9-]+", loc):
            tipo, area = "se", "primeiro-ministro"
        if tipo and loc not in vistos:
            vistos.add(loc)
            res.append((tipo, area, f"{gc}/{loc}"))
    return sorted(res, key=lambda x: (ORDEM_TIPO[x[0]], x[1], x[2]))


def _dados_da_pagina(html: str) -> dict:
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, flags=re.S)
    if not m:
        raise ValueError("página sem __NEXT_DATA__")
    return json.loads(m.group(1))


def _data(v: str | None) -> str | None:
    """ "2025-06-05T00:00:00Z" ou "20250605T000000Z" → "2025-06-05"; a data vazia do portal → None."""
    if not v:
        return None
    v = v.strip()
    if re.fullmatch(r"\d{8}T\d{6}Z", v):
        v = f"{v[:4]}-{v[4:6]}-{v[6:8]}"
    v = v[:10]
    return None if v.startswith(SEM_DATA) else v


def _valor(d: dict | None, *chaves: str):
    for k in chaves:
        if not isinstance(d, dict):
            return None
        d = d.get(k)
    return d


def _foto(*candidatos: dict | None) -> str | None:
    for c in candidatos:
        src = _valor(c, "value", "src")
        if isinstance(src, str) and src.startswith("https://"):
            return src
    return None


def _sexo(oficial: dict) -> str | None:
    s = (_valor(oficial, "fields", "Sex", "name") or "").lower()
    return "F" if s == "female" else "M" if s == "male" else None


def _id(guid: str | None) -> str | None:
    g = re.sub(r"[^0-9a-f]", "", (guid or "").lower())
    return g if len(g) == 32 else None


def cargo_completo(papel: str, preposicao: str | None, area: str | None) -> str:
    """ "Ministro de Estado", "e das", "Finanças" → "Ministro de Estado e das Finanças"."""
    partes = [p.strip() for p in (papel, preposicao, area) if p and p.strip()]
    return re.sub(r"\s+", " ", " ".join(partes))


def membros_da_pagina(dados: dict, tipo: str, area_slug: str, caminho: str) -> list[dict]:
    """Quem ocupou o cargo da página neste Governo (o atual e os que saíram)."""
    pp = dados.get("props", {}).get("pageProps", {})
    sc = pp.get("layoutData", {}).get("sitecore", {})
    ctx = sc.get("context", {}).get("governmentContext", {}) or {}
    rota = sc.get("route", {}) or {}
    campos = rota.get("fields", {}) or {}
    area_titulo = ctx.get("governmentAreaTitle") or ""
    prep_area = ctx.get("governmentPreposition")
    res: list[dict] = []
    if tipo == "pm":
        # A página do primeiro-ministro não tem histórico: o oficial vem no bloco de pesquisa da página
        texto = json.dumps(sc, ensure_ascii=False)
        m = re.search(r'"SearchResultsByOfficials":\s*\{[^{}]*"values":\s*\[', texto)
        valores = []
        if m:
            i = texto.index("[", m.end() - 1)
            dec = json.JSONDecoder()
            valores, _ = dec.raw_decode(texto[i:])
        valores = [v for v in valores if v.get("name") == "primeiro-ministro"] or valores[:1]
        for v in valores:
            oficial = _valor(v, "official", "jsonValue") or {}
            nome = _valor(oficial, "fields", "FullName", "value")
            if nome:
                res.append({
                    "id": _id(oficial.get("id")), "nome": nome.strip(), "sexo": _sexo(oficial), "tipo": "pm",
                    "cargo": "Primeira-Ministra" if _sexo(oficial) == "F" else "Primeiro-Ministro",
                    "area": "Primeiro-Ministro", "area_slug": "primeiro-ministro",
                    "inicio": _data(ctx.get("startDate")), "fim": None,
                    "foto_url": _foto(_valor(oficial, "fields", "CardPhoto")), "url": f"{BASE}/pt/{caminho}",
                })
                break
        return res
    titulo_pasta = _valor(campos, "GovernmentTitle", "value")
    prep_pasta = _valor(campos, "GovernmentPreposition", "value")
    for item in campos.get("OfficialsHistory") or []:
        f = item.get("fields", {}) or {}
        if _valor(f, "IsOfficialHidden", "value") is True:
            continue
        oficial = f.get("Official") or {}
        nome = _valor(oficial, "fields", "FullName", "value")
        papel = _valor(f, "GovernmentRole", "value") or ""
        if not nome or not papel:
            continue
        if tipo == "ministro":
            cargo = cargo_completo(papel, prep_area, area_titulo)
        else:
            cargo = cargo_completo(papel, prep_pasta, titulo_pasta)
        res.append({
            "id": _id(oficial.get("id")), "nome": nome.strip(), "sexo": _sexo(oficial), "tipo": tipo, "cargo": cargo,
            "area": area_titulo or ("Primeiro-Ministro" if area_slug == "primeiro-ministro" else area_slug),
            "area_slug": area_slug,
            "inicio": _data(_valor(f, "StartDate", "value")), "fim": _data(_valor(f, "EndDate", "value")),
            "foto_url": _foto(f.get("CardPhoto"), _valor(oficial, "fields", "CardPhoto")),
            "url": f"{BASE}/pt/{caminho}",
        })
    return res


def compor_governo(sitemap: str, obter_pagina) -> dict | None:
    """O Governo em funções: os membros atuais e os que saíram. `obter_pagina(caminho) -> html`."""
    gc = governo_atual(sitemap)
    if not gc:
        return None
    paginas = paginas_do_governo(sitemap, gc)
    membros: list[dict] = []
    nome_gov = inicio = None
    for tipo, area, caminho in paginas:
        dados = _dados_da_pagina(obter_pagina(f"pt/{caminho}"))
        ctx = dados.get("props", {}).get("pageProps", {}).get("layoutData", {}).get("sitecore", {}).get("context", {}).get("governmentContext", {}) or {}
        nome_gov = nome_gov or ctx.get("governmentName")
        inicio = inicio or _data(ctx.get("startDate"))
        membros.extend(membros_da_pagina(dados, tipo, area, caminho))
    unicos: dict[tuple, dict] = {}
    for m in membros:
        unicos.setdefault((m["id"] or m["nome"], m["cargo"], m["inicio"]), m)
    membros = list(unicos.values())
    atuais = [m for m in membros if not m["fim"]]
    # Quem saiu do Governo: tem o cargo terminado e não está em funções noutro cargo (as mudanças de pasta
    # dentro do Governo, como a passagem temporária de secretarias de Estado para o primeiro-ministro, não contam)
    em_funcoes = {m["id"] or m["nome"] for m in atuais}
    saidas: dict[str, dict] = {}
    for m in sorted((m for m in membros if m["fim"]), key=lambda m: m["fim"]):
        if (m["id"] or m["nome"]) not in em_funcoes:
            saidas[m["id"] or m["nome"]] = m
    saidas = sorted(saidas.values(), key=lambda m: m["fim"], reverse=True)
    if not any(m["tipo"] == "pm" for m in atuais) or sum(1 for m in atuais if m["tipo"] == "ministro") < 5:
        raise ValueError(f"composição inesperada do Governo ({len(atuais)} membros)")
    return {"nome": nome_gov or gc.upper(), "codigo": gc, "inicio": inicio, "membros": atuais, "saidas": saidas}


def caixa_do_rosto(im: Image.Image) -> tuple[int, int, int]:
    """(esquerda, topo, lado) de um recorte quadrado à volta da cabeça, numa fotografia oficial do Governo
    (a pessoa sentada, com as bandeiras à esquerda e fundo claro). A cabeça é a primeira mancha que se
    distingue do fundo, fora das colunas das bandeiras; se não se encontrar, fica a zona habitual."""
    w, h = im.size
    p = im.convert("RGB")
    p.thumbnail((120, 160))
    pw, ph = p.size
    px = p.load()
    # O fundo tem um degradé: a cor de referência de cada linha é a mediana das colunas mais à direita
    fundos = []
    for y in range(ph):
        amostra = [px[x, y] for x in range(pw - max(4, pw // 12), pw)]
        fundos.append(tuple(sorted(c[i] for c in amostra)[len(amostra) // 2] for i in range(3)))

    def diferente(x: int, y: int) -> bool:
        c, f = px[x, y], fundos[y]
        return sum(abs(c[i] - f[i]) for i in range(3)) > 90

    # As bandeiras chegam ao topo da fotografia; a cabeça não
    linhas_topo = range(max(2, int(ph * 0.05)))
    livres = [x for x in range(pw) if sum(diferente(x, y) for y in linhas_topo) < len(linhas_topo) * 0.5]
    livres_set = set(livres)
    topo = None
    for y in range(int(ph * 0.6)):
        seguidos = 0
        for x in livres:
            seguidos = seguidos + 1 if diferente(x, y) and (seguidos == 0 or x - 1 in livres_set) else 0
            if seguidos >= 3:
                topo = y
                break
        if topo is not None:
            break
    cx, cy = 0.6 * w, 0.25 * h
    if topo is not None:
        xs = [x for y in range(topo + int(ph * 0.03), min(ph, topo + int(ph * 0.12))) for x in livres if diferente(x, y)]
        if xs:
            cx = (sum(xs) / len(xs) + 0.5) * w / pw
            cy = (topo + ph * 0.085) * h / ph
    lado = min(w, h, int(h * 0.44))
    esquerda = int(min(max(cx - lado / 2, 0), w - lado))
    cima = int(min(max(cy - lado * 0.42, 0), h - lado))
    return esquerda, cima, lado


def foto_retrato(dados: bytes) -> bytes | None:
    """A fotografia oficial recortada à volta da cabeça: WebP quadrado de 240 pixéis, sem metadados."""
    try:
        with Image.open(io.BytesIO(dados)) as im:
            if im.format not in ("PNG", "JPEG") or im.width * im.height > 40_000_000 or min(im.size) < 200:
                return None
            im = im.convert("RGB")
            e, c, lado = caixa_do_rosto(im)
            im = im.crop((e, c, e + lado, c + lado)).resize((LADO_RETRATO, LADO_RETRATO), Image.LANCZOS)
            saida = io.BytesIO()
            im.save(saida, "WEBP", quality=80, method=6)
            return saida.getvalue()
    except (OSError, ValueError, Image.DecompressionBombError):
        return None


def recolher_fotos(urls: dict[str, str], cliente: Cliente, pasta: Path) -> int:
    """Descarrega as fotografias que ainda não existem (gov-<id>.webp). As que falham ficam de fora."""
    pasta.mkdir(parents=True, exist_ok=True)
    novas = 0
    for i, url in sorted(urls.items()):
        destino = pasta / f"gov-{i}.webp"
        if destino.exists() or novas >= MAX_FOTOS_NOVAS or not re.fullmatch(r"[0-9a-f]{32}", i):
            continue
        try:
            r = cliente.obter(url, tamanho_maximo=TAMANHO_FOTO)
        except Exception as e:  # noqa: BLE001 - sem fotografia, o site mostra as iniciais
            print(f"Governo: sem fotografia para {i} ({str(e)[:120]}).")
            continue
        retrato = foto_retrato(r.conteudo or b"") if r.estado == 200 else None
        if not retrato:
            continue
        destino.write_bytes(retrato)
        os.chmod(destino, 0o644)
        novas += 1
    return novas


def recolher_governo(cliente: Cliente, pasta_fotos: Path) -> dict | None:
    """Lê o portal, descarrega as fotografias que faltam e devolve o Governo (sem as URLs das fotografias)."""
    sitemap = cliente.obter(SITEMAP, tamanho_maximo=TAMANHO_SITEMAP).texto
    gov = compor_governo(sitemap, lambda c: cliente.obter(f"{BASE}/{c}", tamanho_maximo=TAMANHO_PAGINA).texto)
    if not gov:
        return None
    todos = gov["membros"] + gov["saidas"]
    recolher_fotos({m["id"]: m["foto_url"] for m in todos if m.get("id") and m.get("foto_url")}, cliente, pasta_fotos)
    for m in todos:
        url = m.pop("foto_url", None)
        m["foto"] = f"gov-{m['id']}" if m.get("id") and url and (pasta_fotos / f"gov-{m['id']}.webp").exists() else None
    return gov
