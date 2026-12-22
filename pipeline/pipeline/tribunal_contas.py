"""Os relatórios do Tribunal de Contas desde 1999: número, data, secção, título e ligação para o documento.

O sítio do Tribunal tem uma página por ano e por espécie de relatório, com uma ficha por documento. Guarda-se só a ficha; o texto lê-se
no Tribunal. Os anos fechados não se voltam a pedir; os dois mais recentes, sim.

Saída: data/temas/tribunal-contas.json.
"""

from __future__ import annotations

import html
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "tribunal-contas.json"
SITIO = "https://www.tcontas.pt"
BASE = SITIO + "/pt-pt/ProdutosTC/Relatorios/"
ESPECIES = {"a": "RelatoriosAuditoria", "e": "RelatoriosVerificacaoExternaContas", "i": "RelatoriosVerificacaoInternaContas", "r": "RelatoriosApuramentoResponsabilidades", "o": "RelatoriosAcompanhamentoExecucaoOrcamental"}


def texto(t: str) -> str:
    return re.sub(r"[\s​]+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t))).strip(" .;")


def seccao(cabeca: str, url: str) -> str:
    """'1', '2' ou '3' (secções na sede), 'A' (Açores) ou 'M' (Madeira)."""
    c = f"{cabeca} {url}".lower()
    if re.search(r"sratc|a[çc]ores|sra\b", c):
        return "A"
    if re.search(r"srmtc|madeira|srm\b", c):
        return "M"
    m = re.search(r"\b([123])\s*\.?\s*[ªa]?\s*(sec|s\b|sss?\b)|-([123])s\b", c)
    return next((g for g in (m[1], m[3]) if g), "2") if m else "2"


def ler(pagina: str, ano: int) -> list[list]:
    """As fichas de uma página: [número, data, secção, título, endereço]."""
    out = []
    for a in re.findall(r"<article>(.*?)</article>", pagina, flags=re.S):
        m = re.search(r"<h4>\s*<a[^>]*href='([^']+)'[^>]*>(.*?)</a>", a, flags=re.S)
        p = re.search(r"</header>\s*(?:<p>)?(.*?)(?:</p>)?\s*<footer>", a, flags=re.S)
        if not m or not p:
            continue
        cab, titulo = texto(m[2]), texto(p[1])
        n = re.search(r"(\d+)\s*/\s*(\d{4})", cab)
        d = re.search(r"tc-date.*?(\d{4})[.\-/](\d\d)[.\-/](\d\d)", a, flags=re.S) or re.search(r"de (\d{4})-(\d\d)-(\d\d)", cab)
        data = f"{d[1]}-{d[2]}-{d[3]}" if d and 1 <= int(d[2]) <= 12 and abs(int(d[1]) - ano) <= 1 else None
        url = m[1] if m[1].startswith("http") else SITIO + quote(html.unescape(m[1]), safe="/%?=&")
        out.append([f"{int(n[1])}/{n[2]}" if n else "", data, seccao(cab, m[1]), titulo[:1].upper() + titulo[1:], url])
    return out


def conferir(d: dict) -> None:
    n = {e: sum(len(l) for l in a.values()) for e, a in d["especies"].items()}
    if n["a"] < 1000 or len(d["especies"]["a"]) < 27:
        raise ValueError(f"relatórios a menos: {n}")
    l = [r for a in d["especies"].values() for x in a.values() for r in x]
    if sum(1 for r in l if not r[3]) > len(l) * 0.05:
        raise ValueError("muitos relatórios sem título: a página mudou?")


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=90)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() and not forcar else {}
    especies: dict[str, dict[str, list]] = {e: dict(v) for e, v in antes.get("especies", {}).items()}
    for e, pasta in ESPECIES.items():
        anos = sorted({int(a) for a in re.findall(r"dset=(\d{4})", http.obter(f"{BASE}{pasta}/Pages/Anos.aspx").texto)})
        g = especies.setdefault(e, {})
        for a in anos:
            if str(a) in g and a < datetime.now(timezone.utc).year - 1:
                continue
            l = ler(http.obter(f"{BASE}{pasta}/Pages/detalhe.aspx?dset={a}").texto, a)
            if len(l) < len(g.get(str(a), [])) - 2:
                raise ValueError(f"{pasta} de {a}: {len(l)} relatórios, antes {len(g[str(a)])}")
            if l:
                g[str(a)] = l
    dados = {"especies": especies}
    conferir(dados)
    if antes.get("especies") == especies:
        print("Tribunal de Contas: sem relatórios novos.")
        return False
    dados = {"fonte": "Tribunal de Contas", "url": BASE + "Pages/Relatorios-do-Tribunal-de-Contas.aspx", "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **dados}
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print("Tribunal de Contas:", ", ".join(f"{pasta[10:]} {sum(len(x) for x in especies[e].values())}" for e, pasta in ESPECIES.items()) + ".")
    return True
