"""Portugal na NATO e na ONU (páginas /nato e /onu).

NATO: as tabelas em Excel do relatório «Defence Expenditure of NATO Countries», que a NATO publica uma ou
duas vezes por ano: a despesa em defesa em percentagem do PIB, por habitante e em euros, os militares e em
que se gasta. Os anos antes de 2014 vêm dos comunicados antigos, em papel digitalizado, e estão transcritos
em data/organizacoes/nato-antes.json.

ONU: os conjuntos de dados abertos do Peace and Security Data Hub (api.psdata.un.org): quem está no
Conselho de Segurança e quem lhe preside, os vetos, e os militares e polícias portugueses em missões de paz,
mês a mês; e, do Secretariado, a quota de Portugal no orçamento regular desde 1956 e a de todos os países este
ano (Excel) e o que Portugal pagou este ano (quadro de honra). As votações estão em votos_onu.py.

Saem data/organizacoes/nato.json, onu.json e votacoes-onu.json (este só diz até onde vão as votações, que ficam em
onu-assembleia.json e onu-conselho.json).

Fontes: NATO (nato.int); Nações Unidas (psdata.un.org e un.org/en/ga/contributions).
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

from . import votos_onu
from .folhas import Livro
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "organizacoes"
INTERVALO = timedelta(hours=20)
RECUSOU: dict = {}      # a biblioteca da ONU recusou o pedido (None: a edição é a que já se tem)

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


def tabela(linhas: list[list], bloco: int = 0) -> tuple[list[int], dict[str, list]]:
    """Os anos e, por país, os valores de um dos blocos de uma folha (cada folha tem um ou dois, um por baixo do outro)."""
    cabecas = []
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
            saida[c] = [round(float(r[j]), 3) if j < len(r) and isinstance(r[j], (int, float)) else None for j, _ in anos]
    return [a for _, a in anos], saida


def ler_nato(conteudo: bytes, ano: int) -> dict:
    livro = Livro(conteudo)
    folha = lambda n: list(livro.linhas(next(f for f in livro.folhas if f.strip().lower() == f"table {n}")))  # noqa: E731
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


def quota(linhas: list[list]) -> list[list]:
    """A percentagem do orçamento regular que coube a Portugal em cada ano."""
    pt = next(r for r in linhas if any(isinstance(x, str) and x.strip() == "Portugal" for x in r))
    saida = {}
    for r in linhas[:4]:        # os anos estão repartidos pelas primeiras linhas: as escalas de três anos ocupam uma coluna
        for j, x in enumerate(r):
            if isinstance(x, (int, float)) and 1945 < x < 2100 and j < len(pt) and isinstance(pt[j], (int, float)):
                saida.setdefault(j, []).append(int(x))
    escala = sorted((min(a), max(a), float(pt[j])) for j, a in saida.items())
    return [[a, round(v, 3)] for de, ate, v in escala for a in range(de, ate + 1)]


def quotas(linhas: list[list], ano: int) -> dict:
    """A percentagem do orçamento regular que coube a cada país num ano (ou no último da tabela), da maior para a menor."""
    colunas = {}
    for r in linhas[:4]:
        for j, x in enumerate(r):
            if isinstance(x, (int, float)) and 1945 < x < 2100:
                colunas[int(x)] = j
    a = ano if ano in colunas else max(colunas)
    j, saida = colunas[a], []
    for r in linhas:
        nome = next((x.strip() for x in r[:3] if isinstance(x, str) and x.strip()), "")
        n = re.sub(r"\s+", " ", re.sub(r"[*†]|\b[a-z0-9]{1,2}/\s*$|\((formerly|kingdom).*?\)", "", nome, flags=re.I)).strip().lower().replace("’", "'")
        c = votos_onu.NOMES.get(n) or votos_onu.NOMES.get(re.sub(r"\s*\(.*$", "", n))
        if c and j < len(r) and isinstance(r[j], (int, float)) and r[j] > 0:
            saida.append([c, round(float(r[j]), 3)])
    return {"ano": a, "paises": sorted(saida, key=lambda x: -x[1])}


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


def contribuicoes(cliente: Cliente, hoje: datetime) -> dict:
    """A quota de Portugal e a dos outros países no orçamento, e o que Portugal pagou este ano."""
    pagina = cliente.obter(QUOTAS + "scale.shtml").texto
    ficheiro = re.search(r'href="([^"]*Scale of Assessments[^"]*\.xlsx)"', pagina)
    livro = Livro(cliente.obter(QUOTAS + ficheiro[1].replace(" ", "%20")).conteudo)
    folha = list(livro.linhas(next(iter(livro.folhas))))
    escala = quota(folha)
    if len(escala) < 60 or not all(0.05 < v < 2 for _, v in escala):
        raise ValueError("ONU: a quota de Portugal não se leu bem.")
    return {"quota": escala, "quotas": quotas(folha, hoje.year), "pago": pago(cliente.obter(QUOTAS + "honourroll.shtml").texto)}


def _guardado(f: Path) -> dict:
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


def onu(cliente: Cliente, hoje: datetime) -> dict:
    membros, presidentes, vetos = (_linhas(cliente, c) for c in ("DPPA-SCMembership", "DPPA-SCElectedPresidents", "DPPA-SCVETOES"))
    anos = sorted(int(x["year"]) for x in membros if x["security_council_member"] == "Portugal")
    if not {1979, 1997, 2011, 2027} <= set(anos) or len(vetos) < 270:
        raise ValueError("ONU: os dados do Conselho de Segurança vieram incompletos.")
    paz = missoes(_linhas(cliente, "DPPADPO-UCPre2010", "Contributor:Portugal"), _linhas(cliente, "DPO-UCHISTORICAL", "contributing_country:Portugal"))
    # O un.org recusa parte dos pedidos do GitHub: nesse caso ficam as quotas já lidas, o resto atualiza-se na mesma e volta-se a tentar na execução seguinte
    antes = _guardado(PASTA / "onu.json")
    try:
        contas = {**contribuicoes(cliente, hoje), "quotasLidas": hoje.date().isoformat()}
    except Exception as erro:  # noqa: BLE001
        if not antes.get("quota"):
            raise
        contas = {k: antes[k] for k in ("quota", "quotas", "pago")} | {"quotasLidas": antes.get("quotasLidas", antes["atualizado"]), "recusou": True}
        print(f"::warning::ONU: as quotas não se leram ({str(erro)[:90]}); ficam as de {contas['quotasLidas']}.")
    dia = hoje.date().isoformat()
    ano = hoje.year if hoje.month < 12 else hoje.year + 1       # em dezembro já se mostra a mesa do ano que vem
    mesa = lambda a: [[x["security_council_member"], x["category"] == "Permanent"] for x in membros if int(x["year"]) == a]  # noqa: E731
    return {
        "conselho": {"anos": anos, "mesas": {str(a): mesa(a) for a in (ano - 1, ano, ano + 1) if len(mesa(a)) == 15},
                     "presidencias": sorted(_dia(x["presidency_begins"]) for x in presidentes if x["country"] == "Portugal"),
                     "proximas": sorted([_dia(x["presidency_begins"])[:7], x["country"]] for x in presidentes if _dia(x["presidency_begins"])[:7] >= dia[:7])},
        "vetos": {"total": len(vetos), "ultimo": max(_dia(x["date"]) for x in vetos), "por": {n: sum(int(x[k] or 0) for x in vetos) for k, n in PERMANENTES.items()}},
        **contas,
        "paz": {**paz, "mortes": len(_linhas(cliente, "DPPADPOSS-FATALITIES", "casualty_nationality:Portugal"))},
    }


def votacoes(cliente: Cliente, agora: datetime) -> dict:
    """Vê se há votações novas; os dois ficheiros grandes só se escrevem quando mudam."""
    dia = agora.date().isoformat()
    guardar = lambda f, fonte, d: f.write_text(json.dumps({"fonte": fonte, "atualizado": dia, **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")  # noqa: E731
    ag, cs = PASTA / "onu-assembleia.json", PASTA / "onu-conselho.json"
    antes = _guardado(cs)
    c = votos_onu.conselho(cliente, _linhas, antes)
    if any(c[k] != antes.get(k) for k in c):
        guardar(cs, "Nações Unidas, Peace and Security Data Hub", c)
    antes = _guardado(ag)
    try:
        a = votos_onu.assembleia(cliente, antes)
    except Exception as erro:  # noqa: BLE001  — a biblioteca da ONU recusa parte dos pedidos do GitHub: fica a edição já lida
        if not antes.get("votos"):
            raise
        a = RECUSOU
        print(f"::warning::ONU: a edição dos votos da Assembleia Geral não se confirmou ({str(erro)[:90]}); fica a de {antes['edicao']}.")
    if a:
        guardar(ag, "UN Dag Hammarskjöld Library, General Assembly Voting Data", a)
    recusou = {} if a is not RECUSOU else {"recusou": True}
    a = a or antes
    return {**recusou, "assembleia": {"edicao": a["edicao"], "ultima": a["votos"][-1][0], "votacoes": len(a["votos"])}, "conselho": {"ultima": c["resolucoes"][-1][0], "resolucoes": len(c["resolucoes"]), "chumbados": len(c["chumbados"])}}


# ---------- Tudo ----------

def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    agora = agora or datetime.now(timezone.utc)
    c = cliente or Cliente(tempo_limite=120)
    PASTA.mkdir(parents=True, exist_ok=True)
    mudou, erros = False, []
    for nome, ler, fonte in (("nato", nato, "NATO, Defence Expenditure of NATO Countries"), ("onu", onu, "Nações Unidas, Peace and Security Data Hub e Secretariado"),
                             ("votacoes-onu", votacoes, "Nações Unidas, Biblioteca Dag Hammarskjöld e Peace and Security Data Hub")):
        f = PASTA / f"{nome}.json"
        antes = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
        if not forcar and antes.get("lido") and agora - datetime.fromisoformat(antes["lido"]) < INTERVALO:
            continue
        try:
            d = ler(c, agora)
        except Exception as erro:  # noqa: BLE001  — uma fonte avariada não estraga a outra
            erros.append(f"{nome}: {erro}")
            continue
        # Se uma parte foi recusada, não conta como lido: tenta-se outra vez na execução seguinte
        lido = antes.get("lido", "") if d.pop("recusou", False) else agora.isoformat(timespec="seconds")
        f.write_text(json.dumps({"fonte": fonte, "atualizado": agora.date().isoformat(), "lido": lido, **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        mudou = True
        print(f"{fonte}: lido.")
    if erros:
        raise ValueError("; ".join(erros))
    return mudou
