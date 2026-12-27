"""Benefícios fiscais das empresas e outras pessoas coletivas (Autoridade Tributária, no Portal das Finanças e em dados.gov.pt).

A AT publica todos os anos quem teve benefícios fiscais e quanto, por imposto, e o total de cada benefício. São só pessoas coletivas. A lista sai primeiro no Portal
das Finanças: procura-se aí um ano mais novo do que o de dados.gov.pt. Os ficheiros têm o mesmo formato.
Saída: data/temas/beneficios.json e data/temas/beneficios-lista.json (para a procura).
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin

import httpx

from .folhas import Livro
from .rede import USER_AGENT, Cliente, PedidoInvalido

PASTA = Path(__file__).resolve().parents[2] / "data" / "temas"
SAIDA, LISTA = PASTA / "beneficios.json", PASTA / "beneficios-lista.json"
API = "https://dados.gov.pt/api/1/datasets/"
PORTAL = "https://info.portaldasfinancas.gov.pt/pt/dgci/divulgacao/Area_Beneficios_Fiscais/Listas_de_contribuintes_com_beneficios_fiscais/"
IMPOSTOS = {"ISV": "Imposto sobre veículos", "IABA": "Álcool e bebidas", "ISP": "Combustíveis e energia", "ITABACO": "Tabaco", "IRC": "IRC", "IMT": "IMT", "IS": "Imposto do selo", "IUC": "Imposto único de circulação", "IVA": "IVA", "IMI": "IMI"}
SIGLAS = {"ISP": "Combustíveis e energia", "IABA": "Álcool e bebidas"}
MINIMO_LISTA = 10_000


def _num(x) -> float:
    return float(x) if isinstance(x, (int, float)) else 0.0


def _nome(t: str) -> str:
    """«Fundos de Pensões e equiparáveis,16º, nº 2-EBF» → «Fundos de Pensões e equiparáveis»; em maiúsculas passa a minúsculas."""
    t = re.sub(r"\s+", " ", t).strip()
    t = re.split(r"\s*[\[(]?\s*ART(?:IGO)?[.º ]|\s*[-–,]\s*\d+\.?º|\s*[-–(]\s*(?:DL|Lei|Decreto)\b|\s+Lei n", t, maxsplit=1, flags=re.I)[0].strip(" -–,;([")
    if t.upper() == t:
        t = t.lower()
        t = re.sub(r"\b(irc|imi|imt|iva|ipss|sifide|rfai|dlrr|eu|ebf|isp|iaba|gnv|icnf|ii)\b", lambda m: m[1].upper(), t)
    return t[:1].upper() + t[1:]


def agregados(b: bytes) -> list[dict]:
    out = []
    livro = Livro(b)
    for folha in list(livro.folhas)[1:]:
        sigla = folha.split()[-1]
        grupo, itens = "", []
        for r in livro.linhas(folha):
            c = [x for x in r if x is not None]
            if len(c) < 2 or not isinstance(c[-1], (int, float)):
                continue
            nomes = [str(x) for x in c[:-1]]
            if any(re.search(r"TOTAL", x) for x in nomes):
                continue
            if len(nomes) > 1:
                grupo = nomes[0]
            itens.append([_nome(nomes[-1]), round(float(c[-1])), SIGLAS.get(grupo, _nome(grupo))])
        if itens:
            itens.sort(key=lambda x: -x[1])
            out.append({"sigla": sigla, "total": sum(x[1] for x in itens), "itens": itens[:40]})
    return out


def beneficiarios(b: bytes) -> tuple[dict, list]:
    livro = Livro(b)
    cab, tot, n, linhas = None, defaultdict(float), defaultdict(int), []
    for r in livro.linhas(next(iter(livro.folhas))):
        if cab is None:
            t = [str(x or "").strip().upper() for x in r]
            if "NIF" in t and "IRC" in t:
                cab = {c: i for i, c in enumerate(t) if c in IMPOSTOS}
                nif, nome = t.index("NIF"), next(i for i, c in enumerate(t) if c.startswith("DESIGNA"))
            continue
        r += [None] * (max(cab.values()) + 1 - len(r))
        k = re.sub(r"\D", "", str(int(r[nif]) if isinstance(r[nif], float) else r[nif] or ""))
        if len(k) != 9 or k[0] in "1234":  # só pessoas coletivas
            continue
        v = {c: _num(r[i]) for c, i in cab.items() if _num(r[i])}
        s = sum(v.values())
        if s <= 0:
            continue
        for c, x in v.items():
            tot[c] += x; n[c] += 1
        linhas.append([re.sub(r"\s+", " ", str(r[nome] or "")).strip(), round(s), {c: round(x) for c, x in sorted(v.items(), key=lambda z: -z[1])[:3]}])
    linhas.sort(key=lambda x: -x[1])
    if len(linhas) < 10_000:
        raise ValueError(f"só {len(linhas)} beneficiários")
    soma = sum(x[1] for x in linhas)
    return {"n": len(linhas), "total": soma, "impostos": {c: [round(tot[c]), n[c]] for c in sorted(tot, key=lambda c: -tot[c])}, "maiores": linhas[:120],
            "concentracao": [round(sum(x[1] for x in linhas[:q]) / soma * 100, 1) for q in (10, 100, 1000)]}, [x for x in linhas if x[1] >= MINIMO_LISTA]


def do_portal(http: Cliente, depois_de: str, ate: int) -> tuple[str, str, str, str] | None:
    """(ano, lista por contribuinte, totais por benefício, página) do ano mais novo que o Portal das Finanças tenha."""
    melhor = None
    for ano in range(int(depois_de) + 1, ate + 1):
        pagina = f"{PORTAL}Paginas/contribuintes_com_beneficios_fiscais_{ano}.aspx"
        try:
            texto = http.obter(pagina).texto
        except PedidoInvalido:
            break
        f = {n: urljoin(pagina, m.group(1)) for n in ("beneficiarios_por_tipo_de_imposto", "valores_agregados_por_tipo_de_imposto") if (m := re.search(rf'href="([^"]*{ano}_{n}\.xlsx)"', texto))}
        if len(f) == 2:
            melhor = (str(ano), f["beneficiarios_por_tipo_de_imposto"], f["valores_agregados_por_tipo_de_imposto"], pagina)
    return melhor


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=90)
    j = json.loads(http.obter(API, params={"q": "benefícios fiscais relativos ao período de tributação", "page_size": "20"}).texto)
    anos = {}
    for x in j["data"]:
        m = re.search(r"Benefícios fiscais relativos ao período de tributação de (20\d\d)", x["title"])
        if m and "Tributária" in ((x.get("organization") or {}).get("name") or ""):
            anos[m[1]] = x
    if not anos:
        raise ValueError("não encontrei o conjunto de dados")
    ano = max(anos)
    if novo := do_portal(http, ano, datetime.now(timezone.utc).year):
        ano, por, agr, pagina = novo
    else:
        urls = {r["title"].replace("\u200b", ""): r["url"] for r in anos[ano]["resources"]}
        por = next(u for t, u in urls.items() if re.search(r"por tipo de imposto$", t.strip()) and "Lista" in t)
        agr = next(u for t, u in urls.items() if "agregados" in t.lower())
        pagina = f"https://dados.gov.pt/pt/datasets/{anos[ano]['slug']}/"
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antes.get("ano") == ano and antes.get("url") == por and LISTA.exists():
        print("Benefícios fiscais: sem ficheiros novos.")
        return False
    ler = lambda u: httpx.get(u, timeout=300, headers={"User-Agent": USER_AGENT}, follow_redirects=True).raise_for_status().content  # noqa: E731
    resumo, lista = beneficiarios(ler(por))
    PASTA.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps({"ano": ano, "url": por, "pagina": pagina, "nomes": IMPOSTOS, **resumo, "beneficios": agregados(ler(agr)), "fonte": "Autoridade Tributária e Aduaneira",
                                 "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    LISTA.write_text(json.dumps({"ano": ano, "minimo": MINIMO_LISTA, "linhas": lista}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Benefícios fiscais de {ano}: {resumo['n']} beneficiários, {resumo['total'] / 1e6:.0f} M€.")
    return True
