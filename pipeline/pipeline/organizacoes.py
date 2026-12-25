"""Portugal na NATO e na ONU (páginas /nato e /onu).

NATO: as tabelas em Excel do relatório «Defence Expenditure of NATO Countries», que a NATO publica uma ou
duas vezes por ano: a despesa em defesa em percentagem do PIB, por habitante e em euros, os militares e em
que se gasta. Os anos antes de 2014 vêm dos comunicados antigos, em papel digitalizado, e estão transcritos
em web/lib/natoHistoria.ts.

ONU: os conjuntos de dados abertos do Peace and Security Data Hub (api.psdata.un.org): quem está no
Conselho de Segurança e quem lhe preside, os votos de Portugal quando lá esteve, os vetos, e os militares e
polícias portugueses em missões de paz, mês a mês; e, do Secretariado, a quota de Portugal no orçamento
regular desde 1956 (Excel) e o que pagou este ano (quadro de honra).

Saem dois ficheiros: data/organizacoes/nato.json e data/organizacoes/onu.json.

Fontes: NATO (nato.int); Nações Unidas (psdata.un.org e un.org/en/ga/contributions).
"""

from __future__ import annotations

import io
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

import openpyxl

from .rede import Cliente, FonteIndisponivel, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "organizacoes"
INTERVALO = timedelta(hours=20)

NATO = "https://www.nato.int/content/dam/nato/webready/documents/finance/def-exp-{ano}-en.xlsx"
PAISES_NATO = {
    "Albania": "AL", "Belgium": "BE", "Bulgaria": "BG", "Canada": "CA", "Croatia": "HR", "Czechia": "CZ", "Denmark": "DK", "Estonia": "EE", "Finland": "FI",
    "France": "FR", "Germany": "DE", "Greece": "EL", "Hungary": "HU", "Italy": "IT", "Latvia": "LV", "Lithuania": "LT", "Luxembourg": "LU", "Montenegro": "ME",
    "Netherlands": "NL", "North Macedonia": "MK", "Norway": "NO", "Poland": "PL", "Portugal": "PT", "Romania": "RO", "Slovak Republic": "SK", "Slovakia": "SK",
    "Slovenia": "SI", "Spain": "ES", "Sweden": "SE", "Türkiye": "TR", "Turkey": "TR", "United Kingdom": "UK", "United States": "US",
    "NATO Europe and Canada": "aliados", "NATO Total": "todos",
}

PS = "https://api.psdata.un.org/public/data/"
QUOTAS = "https://www.un.org/en/ga/contributions/"
PERMANENTES = {"china": "China", "russian_federation_ussr": "Rússia", "france": "França", "united_states": "Estados Unidos", "united_kingdom": "Reino Unido"}


# ---------- NATO ----------

def _codigo(celula) -> str | None:
    return PAISES_NATO.get(re.sub(r"[*†]|\s*\(.*$", "", str(celula or "")).strip())


def tabela(folha, bloco: int = 0) -> tuple[list[int], dict[str, list]]:
    """Os anos e, por país, os valores de um dos blocos de uma folha (cada folha tem um ou dois, um por baixo do outro)."""
    linhas, cabecas = list(folha.iter_rows(values_only=True)), []
    for i, r in enumerate(linhas):
        anos = [(j, int(str(x)[:4])) for j, x in enumerate(r) if re.fullmatch(r"(19|20)\d\d(\.0)?e?", str(x or ""))]
        if len(anos) > 5:
            cabecas.append((i, anos))
    inicio, anos = cabecas[bloco]
    fim = cabecas[bloco + 1][0] if len(cabecas) > bloco + 1 else len(linhas)
    saida = {}
    for r in linhas[inicio + 1:fim]:
        c = next((c for x in r[:2] if (c := _codigo(x))), None)
        if c and c not in saida:
            saida[c] = [round(float(r[j]), 3) if isinstance(r[j], (int, float)) else None for j, _ in anos]
    return [a for _, a in anos], saida


def ler_nato(conteudo: bytes, ano: int) -> dict:
    livro = openpyxl.load_workbook(io.BytesIO(conteudo), read_only=False, data_only=True)
    folha = lambda n: next(f for f in livro if f.title.strip().lower() == f"table {n}")  # noqa: E731
    anos, pib = tabela(folha("3"))
    _, euros = tabela(folha("1"))
    _, habitante = tabela(folha("6"), 1)
    _, militares = tabela(folha("7"))
    fatias = {k: tabela(folha(f), b)[1] for k, (f, b) in {"equipamento": ("8a", 0), "pessoal": ("8a", 1), "infraestruturas": ("8b", 0), "outros": ("8b", 1)}.items()}
    faltam = {"PT", "US", "UK", "ES", "aliados"} - set(pib)
    if faltam or len(pib) < 30 or not all(len(v) == len(anos) for v in pib.values()):
        raise ValueError(f"NATO: as tabelas de {ano} mudaram de forma ({len(pib)} linhas, faltam {sorted(faltam)}).")
    if any(v is not None and not 0.2 < v < 12 for l in pib.values() for v in l):
        raise ValueError("NATO: há percentagens do PIB fora do possível.")
    return {
        "edicao": ano, "anos": anos, "estimados": [a for a in anos if a >= ano - 1], "pib": pib, "militares": {k: v for k, v in militares.items() if len(k) == 2}, "habitante": habitante["PT"],
        "euros": euros["PT"], "fatias": {k: v["PT"] for k, v in fatias.items()},
    }


def nato(cliente: Cliente, hoje: datetime) -> dict:
    for ano in range(hoje.year, hoje.year - 3, -1):
        try:
            return ler_nato(cliente.obter(NATO.format(ano=ano)).conteudo, ano)
        except PedidoInvalido:
            continue
    raise FonteIndisponivel("NATO: não há tabelas dos últimos três anos.")


# ---------- ONU ----------

def _dia(ms) -> str:
    return datetime.fromtimestamp(ms / 1000, timezone.utc).date().isoformat()


def _linhas(cliente: Cliente, conjunto: str, filtro: str | None = None, por_pagina: int = 5000) -> list[dict]:
    saida, n = [], 1
    while True:
        r = json.loads(cliente.obter(f"{PS}{conjunto}/json", params={"page_num": n, "per_page": por_pagina, **({"filter": filtro} if filtro else {})}).texto)
        lote = r if isinstance(r, list) else next((v for v in r.values() if isinstance(v, list)), [])
        saida += lote
        if len(lote) < por_pagina:
            return saida
        n += 1


def _nomes(x) -> list[str]:
    return [p.strip() for p in (x or "").split(",") if p.strip()]


def votos(adotadas: list[dict], projetos: list[dict]) -> list[list]:
    """Cada votação em que Portugal esteve: [dia, resolução ou projeto, assunto, resultado, voto, contra, abstenções].

    Resultado: U unanimidade, M maioria, V veto, F faltaram votos. As adotadas por aclamação não têm voto e
    ficam de fora. Os projetos chumbados só estão nos dados desde 1992.
    """
    por_resolucao = {re.match(r"S/RES/(\d+)", x["resolution"])[1]: x for x in adotadas if x["ms_vote"] in ("Y", "N", "A")}
    saida, vistas = [], set()
    for x in projetos:
        lados = {"Y": _nomes(x["yes"]), "N": _nomes(x["no"]), "A": _nomes(x["abstain"])}
        meu = next((k for k, v in lados.items() if "Portugal" in v), None)
        if not meu:
            continue
        r = (x["resolution"] or "").split(" ")[0]
        vistas.add(r)
        saida.append([_dia(x["date"]), r or x["draft"], x["topic"] or x["agenda_item"], "U" if "unanimously" in x["outcome"] else "M" if x["outcome"].startswith("Adopted") else "V" if "veto" in x["outcome"] else "F",
                      meu, lados["N"], lados["A"]])
    for r, x in por_resolucao.items():
        if r not in vistas:
            saida.append([_dia(x["date"]), r, x["agenda"] or re.sub(r"^.*?\[|\].*$", "", x["description"] or ""), "U" if x["total_no"] == 0 and x["total_abstentions"] == 0 and not x.get("total_non_voting") else "M",
                          x["ms_vote"], [], []])
    return sorted(saida, key=lambda v: (v[0], v[1]))


def missoes(antes: list[dict], depois: list[dict]) -> dict:
    """Militares e polícias portugueses em cada missão, no último mês conhecido de cada mês do calendário."""
    meses: dict[str, Counter] = defaultdict(Counter)
    for x in antes:
        total = sum(int(x.get(k) or 0) for k in ("Experts_on_Mission", "Formed_Police_Units", "Individual_Police", "Civilian_Police", "Troops", "Observers"))
        if total:
            meses[_dia(x["Date"])[:7]][x["Mission"]] += total
    for x in depois:
        meses[_dia(x["last_reporting_date"])[:7]][x["mission_acronym"]] += int((x["male_personnel"] or 0) + (x["female_personnel"] or 0))
    ordem = sorted(meses)
    nomes = sorted({m for c in meses.values() for m in c}, key=lambda m: next(i for i, k in enumerate(ordem) if meses[k][m]))
    return {"meses": ordem, "series": {m: [meses[k][m] for k in ordem] for m in nomes}}


def quota(conteudo: bytes) -> list[list]:
    """A percentagem do orçamento regular que coube a Portugal em cada ano."""
    folha = openpyxl.load_workbook(io.BytesIO(conteudo), data_only=True).worksheets[0]
    linhas = list(folha.iter_rows(values_only=True))
    pt = next(r for r in linhas if any(isinstance(x, str) and x.strip() == "Portugal" for x in r))
    saida = {}
    for r in linhas[:4]:        # os anos estão repartidos pelas primeiras linhas: as escalas de três anos ocupam uma coluna
        for j, x in enumerate(r):
            if isinstance(x, (int, float)) and 1945 < x < 2100 and j < len(pt) and isinstance(pt[j], (int, float)):
                saida.setdefault(j, []).append(int(x))
    escala = sorted((min(a), max(a), float(pt[j])) for j, a in saida.items())
    return [[a, round(v, 3)] for de, ate, v in escala for a in range(de, ate + 1)]


def pago(html: str) -> dict | None:
    """O que Portugal pagou este ano ao orçamento regular, e quando, no quadro de honra."""
    celulas = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>|&nbsp;", " ", c)).strip() for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", html, re.S)]
    if "Portugal" not in celulas:
        return None
    i = celulas.index("Portugal")
    valor, dia = next((c for c in celulas[i + 1:i + 4] if re.fullmatch(r"[\d,]{6,}", c)), None), next((c for c in celulas[i + 1:i + 5] if re.fullmatch(r"\d{1,2}-[A-Z][a-z]{2}-\d\d", c)), None)
    if not valor or not dia:
        return None
    return {"dolares": int(valor.replace(",", "")), "dia": datetime.strptime(dia, "%d-%b-%y").date().isoformat()}


def onu(cliente: Cliente, hoje: datetime) -> dict:
    membros, presidentes, vetos = (_linhas(cliente, c) for c in ("DPPA-SCMembership", "DPPA-SCElectedPresidents", "DPPA-SCVETOES"))
    anos = sorted(int(x["year"]) for x in membros if x["security_council_member"] == "Portugal")
    if not {1979, 1997, 2011, 2027} <= set(anos) or len(vetos) < 270:
        raise ValueError("ONU: os dados do Conselho de Segurança vieram incompletos.")
    projetos = [x for a in anos if 1992 <= a <= hoje.year for x in _linhas(cliente, "DPPA-SCVOTES", f"year:{a}")]
    meus = votos(_linhas(cliente, "DGC-SCRESAdopted", "ms_name:PORTUGAL"), projetos)
    if len(meus) < 285:
        raise ValueError(f"ONU: só vieram {len(meus)} votações de Portugal no Conselho de Segurança.")
    paz = missoes(_linhas(cliente, "DPPADPO-UCPre2010", "Contributor:Portugal"), _linhas(cliente, "DPO-UCHISTORICAL", "contributing_country:Portugal"))
    pagina = cliente.obter(QUOTAS + "scale.shtml").texto
    ficheiro = re.search(r'href="([^"]*Scale of Assessments[^"]*\.xlsx)"', pagina)
    escala = quota(cliente.obter(QUOTAS + ficheiro[1].replace(" ", "%20")).conteudo)
    if len(escala) < 60 or not all(0.05 < v < 2 for _, v in escala):
        raise ValueError("ONU: a quota de Portugal não se leu bem.")
    dia = hoje.date().isoformat()
    ano = hoje.year if hoje.month < 12 else hoje.year + 1       # em dezembro já se mostra a mesa do ano que vem
    mesa = lambda a: [[x["security_council_member"], x["category"] == "Permanent"] for x in membros if int(x["year"]) == a]  # noqa: E731
    return {
        "conselho": {"anos": anos, "mesas": {str(a): mesa(a) for a in (ano - 1, ano, ano + 1) if len(mesa(a)) == 15},
                     "presidencias": sorted(_dia(x["presidency_begins"]) for x in presidentes if x["country"] == "Portugal"),
                     "proximas": sorted([_dia(x["presidency_begins"])[:7], x["country"]] for x in presidentes if _dia(x["presidency_begins"])[:7] >= dia[:7])},
        "votos": meus, "vetos": {"total": len(vetos), "ultimo": max(_dia(x["date"]) for x in vetos), "por": {n: sum(int(x[k] or 0) for x in vetos) for k, n in PERMANENTES.items()}},
        "quota": escala, "pago": pago(cliente.obter(QUOTAS + "honourroll.shtml").texto),
        "paz": {**paz, "mortes": len(_linhas(cliente, "DPPADPOSS-FATALITIES", "casualty_nationality:Portugal"))},
    }


# ---------- Tudo ----------

def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    agora = agora or datetime.now(timezone.utc)
    c = cliente or Cliente(tempo_limite=120)
    PASTA.mkdir(parents=True, exist_ok=True)
    mudou, erros = False, []
    for nome, ler, fonte in (("nato", nato, "NATO, Defence Expenditure of NATO Countries"), ("onu", onu, "Nações Unidas, Peace and Security Data Hub e Secretariado")):
        f = PASTA / f"{nome}.json"
        antes = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
        if not forcar and antes.get("lido") and agora - datetime.fromisoformat(antes["lido"]) < INTERVALO:
            continue
        try:
            d = ler(c, agora)
        except Exception as erro:  # noqa: BLE001  — uma fonte avariada não estraga a outra
            erros.append(f"{nome}: {erro}")
            continue
        f.write_text(json.dumps({"fonte": fonte, "atualizado": agora.date().isoformat(), "lido": agora.isoformat(timespec="seconds"), **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        mudou = True
        print(f"{fonte}: lido.")
    if erros:
        raise ValueError("; ".join(erros))
    return mudou
