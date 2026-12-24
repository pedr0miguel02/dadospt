"""Composição do Governo a partir do Portal do Governo (pipeline/governo.py).

As páginas abaixo são versões reduzidas das do portal, com a mesma estrutura; os nomes, as datas e os
identificadores são FICTÍCIOS.
"""

from __future__ import annotations

import io
import json

import pytest
from PIL import Image, ImageDraw

from pipeline import governo

SITEMAP = """<urlset>
<url><loc>https://portugal.gov.pt/gc24/area-de-governo/financas/ministro</loc></url>
<url><loc>https://portugal.gov.pt/gc25/primeiro-ministro</loc></url>
<url><loc>https://portugal.gov.pt/gc25/primeiro-ministro/noticias</loc></url>
<url><loc>https://portugal.gov.pt/gc25/primeiro-ministro/secretarios-de-estado/protecao-civil</loc></url>
<url><loc>https://portugal.gov.pt/gc25/area-de-governo/justica/ministro</loc></url>
<url><loc>https://portugal.gov.pt/gc25/area-de-governo/financas/ministro</loc></url>
<url><loc>https://portugal.gov.pt/gc25/area-de-governo/financas/secretarios-de-estado</loc></url>
<url><loc>https://portugal.gov.pt/gc25/area-de-governo/financas/secretarios-de-estado/orcamento</loc></url>
<url><loc>https://portugal.gov.pt/gc25/area-de-governo/financas/secretarios-de-estado/orcamento/intervencoes</loc></url>
</urlset>"""

G1 = "11111111-2222-3333-4444-555555555555"
G2 = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"


def _oficial(guid, nome, sexo, foto="https://exemplo.invalid/card.jpg"):
    return {"id": guid, "fields": {"FullName": {"value": nome}, "Sex": {"name": sexo}, "CardPhoto": {"value": {"src": foto}}}}


def _historico(guid, nome, sexo, papel, inicio, fim="0001-01-01T00:00:00Z"):
    return {"fields": {
        "Official": _oficial(guid, nome, sexo), "GovernmentRole": {"value": papel},
        "StartDate": {"value": inicio}, "EndDate": {"value": fim},
        "CardPhoto": {"value": {"src": f"https://exemplo.invalid/{guid}.jpg"}}, "IsOfficialHidden": {"value": False},
    }}


def _pagina(ctx, campos=None, extra=None):
    sc = {"context": {"governmentContext": ctx}, "route": {"fields": campos or {}}}
    if extra:
        sc.update(extra)
    dados = {"props": {"pageProps": {"layoutData": {"sitecore": sc}}}}
    return f'<html><script id="__NEXT_DATA__" type="application/json">{json.dumps(dados)}</script></html>'


CTX = {"governmentName": "XXV Governo Constitucional", "startDate": "20250605T000000Z"}


def test_paginas_do_governo():
    assert governo.governo_atual(SITEMAP) == "gc25"
    assert governo.paginas_do_governo(SITEMAP, "gc25") == [
        ("pm", "primeiro-ministro", "gc25/primeiro-ministro"),
        ("ministro", "financas", "gc25/area-de-governo/financas/ministro"),
        ("ministro", "justica", "gc25/area-de-governo/justica/ministro"),
        ("se", "financas", "gc25/area-de-governo/financas/secretarios-de-estado/orcamento"),
        ("se", "primeiro-ministro", "gc25/primeiro-ministro/secretarios-de-estado/protecao-civil"),
    ]
    assert governo.governo_atual("<urlset></urlset>") is None


def test_membros_da_pagina_ministro_e_secretario():
    html = _pagina({**CTX, "governmentAreaTitle": "Finanças", "governmentPreposition": "e das"}, {"OfficialsHistory": [
        _historico(G1, "Rui Exemplo", "Male", "Ministro de Estado", "2025-06-05T00:00:00Z"),
        _historico(G2, "Ana Fictícia", "Female", "Ministra de Estado", "2025-06-05T00:00:00Z", "2026-01-10T00:00:00Z"),
    ]})
    ms = governo.membros_da_pagina(governo._dados_da_pagina(html), "ministro", "financas", "gc25/area-de-governo/financas/ministro")
    assert [(m["nome"], m["cargo"], m["sexo"], m["inicio"], m["fim"]) for m in ms] == [
        ("Rui Exemplo", "Ministro de Estado e das Finanças", "M", "2025-06-05", None),
        ("Ana Fictícia", "Ministra de Estado e das Finanças", "F", "2025-06-05", "2026-01-10"),
    ]
    assert ms[0]["id"] == G1.replace("-", "") and ms[0]["foto_url"].endswith(f"{G1}.jpg")
    html = _pagina({**CTX, "governmentAreaTitle": "Finanças"}, {
        "GovernmentTitle": {"value": "Orçamento"}, "GovernmentPreposition": {"value": "e do"},
        "OfficialsHistory": [_historico(G2, "Ana Fictícia", "Female", "Secretária de Estado Adjunta", "2025-06-06T00:00:00Z")],
    })
    (se,) = governo.membros_da_pagina(governo._dados_da_pagina(html), "se", "financas", "x")
    assert se["cargo"] == "Secretária de Estado Adjunta e do Orçamento" and se["area"] == "Finanças"


def test_membros_da_pagina_primeiro_ministro():
    pesquisa = {"SearchResultsByOfficials": {"id": "X", "name": "SearchResultsByOfficials", "values": [
        {"id": "Y", "name": "primeiro-ministro", "official": {"jsonValue": _oficial(G1, "Rui Exemplo", "Male")}},
    ]}}
    html = _pagina({**CTX, "governmentAreaTitle": "Primeiro-Ministro"}, extra={"outros": pesquisa})
    (pm,) = governo.membros_da_pagina(governo._dados_da_pagina(html), "pm", "primeiro-ministro", "gc25/primeiro-ministro")
    assert (pm["nome"], pm["cargo"], pm["inicio"], pm["fim"]) == ("Rui Exemplo", "Primeiro-Ministro", "2025-06-05", None)


def test_compor_governo_saidas():
    pm = _pagina(CTX, extra={"p": {"SearchResultsByOfficials": {"values": [
        {"name": "primeiro-ministro", "official": {"jsonValue": _oficial("0" * 32, "Pedro Primeiro", "Male")}}]}}})

    def ministro(i, fim=None):
        hist = [_historico(f"{i:032x}", f"Ministro {i}", "Male", "Ministro", "2025-06-05T00:00:00Z")]
        if fim:
            hist.append(_historico(f"{i + 100:032x}", f"Antiga {i}", "Female", "Ministra", "2025-06-05T00:00:00Z", fim))
        return _pagina({**CTX, "governmentAreaTitle": f"Área {i}", "governmentPreposition": "da"}, {"OfficialsHistory": hist})

    se = _pagina({**CTX, "governmentAreaTitle": "Área 1"}, {"GovernmentTitle": {"value": "Mar"}, "GovernmentPreposition": {"value": "do"}, "OfficialsHistory": [
        _historico("f" * 32, "Sara Segunda", "Female", "Secretária de Estado", "2026-02-01T00:00:00Z"),
    ]})
    # A mesma secretária de Estado esteve antes, por pouco tempo, no gabinete do primeiro-ministro: não saiu do Governo
    se_pm = _pagina({**CTX, "governmentAreaTitle": "Primeiro-Ministro"}, {"GovernmentTitle": {"value": "Mar"}, "GovernmentPreposition": {"value": "do"}, "OfficialsHistory": [
        _historico("f" * 32, "Sara Segunda", "Female", "Secretária de Estado", "2026-01-01T00:00:00Z", "2026-02-01T00:00:00Z"),
    ]})
    paginas = {"pt/gc25/primeiro-ministro": pm, "pt/gc25/primeiro-ministro/secretarios-de-estado/mar": se_pm,
               "pt/gc25/area-de-governo/area-1/secretarios-de-estado/mar": se}
    locs = ["primeiro-ministro", "primeiro-ministro/secretarios-de-estado/mar", "area-de-governo/area-1/secretarios-de-estado/mar"]
    for i in range(1, 7):
        paginas[f"pt/gc25/area-de-governo/area-{i}/ministro"] = ministro(i, "2026-03-01T00:00:00Z" if i == 2 else None)
        locs.append(f"area-de-governo/area-{i}/ministro")
    sitemap = "".join(f"<loc>https://portugal.gov.pt/gc25/{x}</loc>" for x in locs)
    g = governo.compor_governo(sitemap, paginas.__getitem__)
    assert g["nome"] == "XXV Governo Constitucional" and g["inicio"] == "2025-06-05"
    assert len(g["membros"]) == 1 + 6 + 1
    assert [(m["nome"], m["cargo"], m["fim"]) for m in g["saidas"]] == [("Antiga 2", "Ministra da Área 2", "2026-03-01")]
    # Uma leitura incompleta do portal (sem primeiro-ministro ou com poucos ministros) não substitui os dados
    with pytest.raises(ValueError):
        governo.compor_governo(sitemap, lambda c: pm if c.endswith("primeiro-ministro") else _pagina(CTX))


def _retrato() -> bytes:
    """Uma "fotografia oficial": fundo claro, bandeiras à esquerda, a cabeça à direita do centro."""
    im = Image.new("RGB", (800, 1029), (244, 242, 240))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 120, 1029), fill=(0, 102, 0))
    d.rectangle((121, 0, 260, 1029), fill=(0, 51, 153))
    d.ellipse((470, 160, 650, 360), fill=(60, 40, 30))
    d.rectangle((400, 380, 720, 1029), fill=(30, 35, 60))
    saida = io.BytesIO()
    im.save(saida, "JPEG")
    return saida.getvalue()


def test_foto_retrato():
    b = governo.foto_retrato(_retrato())
    assert b[:4] == b"RIFF" and b[8:12] == b"WEBP" and len(b) < 100_000
    with Image.open(io.BytesIO(b)) as im:
        assert im.size == (240, 240)
        r, g, bl = im.convert("RGB").getpixel((120, 100))
        assert r + g + bl < 300  # a cabeça fica ao centro
    assert governo.foto_retrato(b"<html></html>") is None


def test_recolher_fotos(tmp_path):
    jpg = _retrato()

    class Cliente:
        pedidos: list[str] = []

        def obter(self, url, tamanho_maximo=None):
            self.pedidos.append(url)
            if "falha" in url:
                raise RuntimeError("falhou")
            from pipeline.rede import Resposta
            return Resposta(200, "", {}, url, jpg)

    (tmp_path / f"gov-{'c' * 32}.webp").write_bytes(b"RIFF")
    c = Cliente()
    urls = {"a" * 32: "https://exemplo.invalid/a.jpg", "b" * 32: "https://exemplo.invalid/falha.jpg",
            "c" * 32: "https://exemplo.invalid/c.jpg", "../x": "https://exemplo.invalid/x.jpg"}
    assert governo.recolher_fotos(urls, c, tmp_path) == 1
    assert sorted(p.name for p in tmp_path.iterdir()) == [f"gov-{'a' * 32}.webp", f"gov-{'c' * 32}.webp"]
    assert not any(u.endswith("/c.jpg") or u.endswith("/x.jpg") for u in c.pedidos)
