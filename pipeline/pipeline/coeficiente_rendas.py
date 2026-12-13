"""O coeficiente de atualização anual das rendas, para o simulador "Quanto sobe a minha renda".

Todos os anos, até 30 de outubro, o INE publica na 2.ª série do Diário da República o aviso com o
coeficiente do ano seguinte (artigo 24.º da Lei n.º 6/2006). A recolha lê o feed da 2.ª série do dia
e, quando aparece o aviso de um ano que ainda não está no ficheiro, lê o valor no texto do ato e
junta-o. Se o texto não tiver o valor na forma esperada, avisa e não junta nada. Os anos anteriores
estão no ficheiro com o diploma de cada um.

Os textos oficiais do Diário da República não estão protegidos por direitos de autor.

Saída: data/imi/coeficientes-rendas.json (com os outros dados dos simuladores).
"""

from __future__ import annotations

import html
import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "imi" / "coeficientes-rendas.json"
FEED = "https://files.diariodarepublica.pt/rss/serie2-html.xml"

RE_SUMARIO = re.compile(r"coeficiente de atualiza[çc][ãa]o.*arrendamento.*ano civil de (\d{4})", re.I | re.S)
RE_VALOR = re.compile(r"ano civil de (\d{4})[^0-9]{0,40}?(?:é de|é)\s+(\d,\d{2,4})", re.I | re.S)


def avisos(xml: str) -> list[dict]:
    """Os avisos do coeficiente no feed: [{ano, diploma, url}]."""
    out = []
    for item in ET.fromstring(xml).iter("item"):
        titulo = (item.findtext("title") or "").strip()
        descricao = html.unescape(item.findtext("description") or "")
        m = RE_SUMARIO.search(descricao)
        if not m or "Estatística" not in descricao:
            continue
        out.append({"ano": int(m.group(1)), "diploma": titulo.split(" - ")[0].strip(), "url": (item.findtext("link") or "").strip()})
    return out


def valor_no_texto(pagina: str, ano: int) -> float | None:
    texto = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", pagina)))
    for m in RE_VALOR.finditer(texto):
        if int(m.group(1)) == ano:
            v = float(m.group(2).replace(",", "."))
            if 0.9 < v < 1.2:
                return v
    return None


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=60)
    dados = json.loads(SAIDA.read_text(encoding="utf-8"))
    anos = {c["ano"] for c in dados["coeficientes"]}
    novos = 0
    for a in avisos(cliente.obter(FEED).texto):
        if a["ano"] in anos and not forcar:
            continue
        v = valor_no_texto(cliente.obter(a["url"]).texto, a["ano"])
        if v is None:
            print(f"::warning::Coeficiente das rendas: saiu o {a['diploma']} ({a['url']}), mas o valor não foi lido; acrescente-o à mão.")
            continue
        dados["coeficientes"] = [c for c in dados["coeficientes"] if c["ano"] != a["ano"]] + [
            {"ano": a["ano"], "coeficiente": v, "diploma": a["diploma"], "data": datetime.now(timezone.utc).date().isoformat(), "url": a["url"]}
        ]
        novos += 1
    dados["coeficientes"].sort(key=lambda c: c["ano"])
    dados["lido"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(SAIDA, dados)
    print(f"Coeficiente das rendas: {dados['coeficientes'][-1]['ano']} = {dados['coeficientes'][-1]['coeficiente']}{f' ({novos} novo)' if novos else ''}.")
    return novos > 0
