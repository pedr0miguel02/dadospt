"""Os concursos públicos: os que ainda recebem propostas, com as especificações, e o que aconteceu aos anteriores.

Os anúncios são os que se publicam no Diário da República, no ficheiro do IMPIC (dados.gov.pt). Um anúncio de alteração substitui o
que altera: só conta o último de cada concurso. Os contratos do Portal BASE trazem o número do anúncio de onde vieram; é por aí que
se sabe quais dos concursos já deram contrato, e ao fim de quanto tempo.

Saída: data/contratos/concursos.json (os abertos e os totais por ano) e data/contratos/concursos-lotes.json (os lotes dos abertos).
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from datetime import date, datetime
from pathlib import Path
from statistics import median
from zoneinfo import ZoneInfo

from .contratos import NOMES_CERTOS, _lista, conjunto

API = "https://dados.gov.pt/api/1/datasets/contratos-publicos-portal-base-impic-anuncios-de-2012-a-2026/"
PAGINA = "https://dados.gov.pt/pt/datasets/contratos-publicos-portal-base-impic-anuncios-de-2012-a-2026/"
TAMANHO = 250 * 1024 * 1024
ALTERACAO = "Anúncio de Alteração"
JANELA = 3
PASSO = 15
MAXIMO = 720


# As sub-regiões de hoje (NUTS III de 2024). A Grande Lisboa e a Península de Setúbal ficam juntas: há entidades registadas ainda com
# a divisão anterior, que só tinha a Área Metropolitana de Lisboa.
SUBREGIOES = frozenset((
    "Alentejo Central", "Alentejo Litoral", "Algarve", "Alto Alentejo", "Alto Minho", "Alto Tâmega e Barroso", "Área Metropolitana de Lisboa",
    "Área Metropolitana do Porto", "Ave", "Baixo Alentejo", "Beira Baixa", "Beiras e Serra da Estrela", "Cávado", "Douro", "Lezíria do Tejo", "Médio Tejo",
    "Oeste", "Região Autónoma da Madeira", "Região Autónoma dos Açores", "Região de Aveiro", "Região de Coimbra", "Região de Leiria", "Tâmega e Sousa",
    "Terras de Trás-os-Montes", "Viseu Dão Lafões",
))


def recursos(cliente) -> dict[int, dict]:
    d = conjunto(cliente, API)
    res = {}
    for r in d.get("resources") or []:
        m = re.fullmatch(r"anuncios(\d{4})\.json", (r.get("title") or "").strip().lower())
        if m and (r.get("url") or "").startswith("https://dados.gov.pt/"):
            res[int(m.group(1))] = {"url": r["url"], "feito": (r.get("last_modified") or "")[:10]}
    return res


def _valor(v) -> float | None:
    """O preço base; «Inexistente» e zero são anúncios sem preço base."""
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return round(x, 2) if 0 < x < 1e12 else None


def tipo(x: dict) -> str:
    t = " ".join(str(y) for y in _lista(x.get("tiposContrato"))).lower()
    return "o" if "empreitada" in t else "c" if "concess" in t else "s" if "serviços" in t else "b" if "bens" in t else "x"


def _dia(v) -> str:
    m = re.match(r"\d{4}-\d{2}-\d{2}", str(v or ""))
    return m[0] if m else ""


def anterior(x: dict) -> dict | None:
    a = _lista(x.get("anuncioAnterior"))
    return a[0] if a and isinstance(a[0], dict) else None


def criterios(x: dict) -> list:
    """O que conta para escolher a proposta: [[fator, peso]], quando é igual em todos os lotes; senão, só os fatores."""
    por: dict[str, list] = defaultdict(list)
    for lote in _lista(x.get("Lotes")):
        f = (lote.get("criterioAquisicaoTipoFator") or "").strip()
        if f:
            p = lote.get("criterioLotePercentagem") or 0
            por[str(lote.get("numLot"))].append((f, round(float(p), 2) if 0 < float(p) <= 100 else 0))
    if not por:
        return []
    jeitos = {tuple(sorted(v)) for v in por.values()}
    if len(jeitos) == 1:
        soma: dict[str, float] = defaultdict(float)
        for f, p in jeitos.pop():
            soma[f] += p
        certo = abs(sum(soma.values()) - 100) < 0.5
        return [[f, p if certo else None] for f, p in sorted(soma.items(), key=lambda kv: (-kv[1], kv[0]))]
    return [[f, None] for f in sorted({f for v in por.values() for f, _ in v})]


def _url(u: str | None, *sitios: str) -> str | None:
    u = (u or "").strip()
    return u if re.match(r"https://[^\s\"'<>]+$", u) and (not sitios or re.match(rf"https://(?:{'|'.join(re.escape(s) for s in sitios)})/", u)) else None


def lotes(x: dict) -> list:
    vistos, fora = set(), []
    for lote in _lista(x.get("Lotes")):
        n = str(lote.get("numLot") or "")
        if n in ("", "0") or n in vistos:
            continue
        vistos.add(n)
        nome = re.sub(r"\s+", " ", lote.get("designacaoLote") or lote.get("descricaoLote") or "").strip()
        fora.append([n.removeprefix("LOT-").lstrip("0") or n, nome[:160], _valor(lote.get("valorBaseLote"))])
    return fora


def aberto(x: dict, regioes: dict[str, str]) -> dict:
    from .contratos_lupa import _nome

    nif = re.sub(r"\D", "", str(x.get("nifEntidade") or ""))
    a = anterior(x)
    r = {
        "n": x["nAnuncio"], "p": _dia(x["dataPublicacao"]), "l": _dia(x["DataLimitePropostas"]), "e": [nif, NOMES_CERTOS.get(nif) or _nome(x.get("designacaoEntidade"))],
        "o": _nome(x.get("descricaoAnuncio")), "t": tipo(x), "v": _valor(x.get("PrecoBase")),
        "c": [c.split(" - ", 1) for c in dict.fromkeys(_lista(x.get("CPVs"))) if " - " in c][:6], "m": _nome(x.get("modeloAnuncio")),
        "k": criterios(x), "nl": len(lotes(x)), "d": _url(x.get("url"), "files.diariodarepublica.pt", "dre.pt", "diariodarepublica.pt"), "s": _url(x.get("PecasProcedimento")),
    }
    if nif in regioes:
        r["r"] = regioes[nif]
    if "urgente" in (x.get("tipoActo") or "").lower() or "urgente" in r["m"].lower():
        r["u"] = 1
    if a:
        r["a"] = [a.get("antNAnuncio"), _dia(a.get("antDataPublicacao"))]
    if x.get("AcordoQuadro") == "Sim":
        r["q"] = 1
    return r


def do_ano(anuncios: list[dict], ano: int) -> dict:
    """Os totais de um ano: só os anúncios que abrem um concurso, e não as alterações."""
    novos = [x for x in anuncios if x.get("tipoActo") != ALTERACAO]
    prazos = [int(x["PrazoPropostas"]) for x in novos if str(x.get("PrazoPropostas") or "").isdigit() and 0 < int(x["PrazoPropostas"]) < 400 and "Instituição" not in (x.get("modeloAnuncio") or "")]
    return {"ano": ano, "n": len(novos), "alteracoes": len(anuncios) - len(novos), "tipos": dict(sorted(Counter(tipo(x) for x in novos).items())),
            "urgentes": sum("urgente" in ((x.get("tipoActo") or "") + (x.get("modeloAnuncio") or "")).lower() for x in novos), "prazo": median(prazos) if len(prazos) > 50 else None}


class Ligacoes:
    """O que os contratos dizem dos concursos de onde vieram: número do anúncio, data do primeiro contrato, preço base e preço."""

    def __init__(self) -> None:
        self.primeiro: dict[str, str] = {}
        self.processos: dict[str, list] = {}
        self.regioes: dict[str, Counter] = defaultdict(Counter)

    def juntar(self, c: dict) -> None:
        from .contratos import _num
        from .contratos_alteracoes import tipo as tipo_contrato

        adj = _lista(c.get("adjudicante"))
        if adj and (adj[0].get("NUTsDesc") or "").strip() and len(adj[0].get("NUTsCod") or "") == 5:
            nome = adj[0]["NUTsDesc"].strip()
            nome = "Área Metropolitana de Lisboa" if nome in ("Grande Lisboa", "Península de Setúbal") else "Alto Tâmega e Barroso" if nome == "Alto Tâmega" else nome
            if nome in SUBREGIOES:
                self.regioes[re.sub(r"\D", "", adj[0].get("nifEntContrato") or "")][nome] += 1
        n, cel = (c.get("nAnuncio") or "").strip(), _dia(c.get("dataCelebracaoContrato"))
        if n and cel:
            self.primeiro[n] = min(cel, self.primeiro.get(n, cel))
        base, valor = _num(c.get("precoBaseProcedimento")), _num(c.get("precoContratual"))
        if "concurso público" in (c.get("tipoprocedimento") or "").lower() and base > 0 and valor > 0:
            p = self.processos.setdefault(str(c.get("idprocedimento") or ""), [0, 0.0, base, 0, "x", ""])
            p[0] += 1
            p[1] += valor
            p[3] = max(p[3], len(_lista(c.get("concorrentes"))))
            p[4], p[5] = tipo_contrato(c), max(p[5], cel)

    def regiao(self) -> dict[str, str]:
        return {k: v.most_common(1)[0][0] for k, v in self.regioes.items() if len(k) == 9}


def desfecho(por_ano: dict[int, list[dict]], lig: Ligacoes, ate: str) -> dict:
    """Dos concursos anunciados em cada um dos três últimos anos, quantos já tinham contrato ao fim de 15, 30, 45… dias. Cada ponto
    conta só os anunciados há tempo suficiente para se poder saber."""
    limite = date.fromisoformat(ate)
    anulados = {a["antNAnuncio"]: x["nAnuncio"] for v in por_ano.values() for x in v if (a := anterior(x))}

    def dia_do_contrato(n: str) -> str | None:
        vistos = set()
        datas = []
        while n and n not in vistos:
            vistos.add(n)
            if n in lig.primeiro:
                datas.append(lig.primeiro[n])
            n = anulados.get(n)
        return min(datas) if datas else None

    curvas: dict[str, dict] = {}
    casos = defaultdict(list)
    for v in por_ano.values():
        for x in v:
            pub = _dia(x.get("dataPublicacao"))
            if x.get("tipoActo") == ALTERACAO or not pub or not (x.get("modeloAnuncio") or "").startswith("Concurso"):
                continue
            c = dia_do_contrato(x["nAnuncio"])
            espera = (date.fromisoformat(c) - date.fromisoformat(pub)).days if c else None
            idade = (limite - date.fromisoformat(pub)).days
            casos[tipo(x)].append((idade, espera if espera is not None and espera >= 0 else None))
    for t in ("o", "b", "s"):
        ls = casos[t]
        pontos = []
        for d in range(0, MAXIMO + 1, PASSO):
            velhos = [e for i, e in ls if i >= d]
            if len(velhos) < 500:
                break
            pontos.append([d, len(velhos), sum(e is not None and e <= d for e in velhos)])
        curvas[t] = {"n": len(ls), "pontos": pontos}
    # Quanto fica o contrato, em relação ao preço base, conforme quantos concorreram (processos com um só contrato)
    por_conc: dict[int, list] = defaultdict(list)
    for q, soma, base, conc, _t, _d in lig.processos.values():
        if q == 1 and conc >= 1 and 0.05 <= soma / base <= 1:
            por_conc[min(conc, 8)].append(soma / base)
    quart = lambda v: [round(100 * sorted(v)[int(len(v) * p)], 1) for p in (0.25, 0.5, 0.75)]  # noqa: E731
    return {"curvas": curvas, "concorrentes": [[k, len(v), *quart(v)] for k, v in sorted(por_conc.items()) if len(v) >= 100]}


CASOS_CURTOS = 8


def prazos_curtos(por_ano: dict[int, list[dict]]) -> tuple[dict[str, list[int]], dict[str, list[list]]]:
    """{NIF: [concursos com o prazo mínimo para concorrer, concursos]}, nos anúncios de concursos públicos, e os últimos desses anúncios de cada
    entidade que tenha pelo menos três: [número, publicação, dias, objeto, ligação para o Diário da República]. O mínimo é de 6 dias (14 nas obras) a
    contar do envio do anúncio (artigo 135.º do CCP); como só se conhece a data da publicação, dá-se um dia de folga."""
    from .contratos_fundo import curto
    from .contratos_lupa import _nome

    res: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    casos: dict[str, list[list]] = defaultdict(list)
    for v in por_ano.values():
        for x in v:
            pub, fim, nif = _dia(x.get("dataPublicacao")), _dia(x.get("DataLimitePropostas")), str(x.get("nifEntidade") or "")
            if x.get("tipoActo") != "Anúncio de procedimento" or not (x.get("modeloAnuncio") or "").startswith("Concurso público") or not pub or not fim or len(nif) != 9:
                continue
            dias = (date.fromisoformat(fim) - date.fromisoformat(pub)).days
            if 0 <= dias <= 365:
                res[nif][1] += 1
                if dias <= (15 if tipo(x) == "o" else 7):
                    res[nif][0] += 1
                    casos[nif].append([x.get("nAnuncio") or "", pub, dias, curto(_nome(x.get("descricaoAnuncio"))), _url(x.get("url"), "files.diariodarepublica.pt", "dre.pt", "diariodarepublica.pt")])
    return dict(sorted(res.items())), {k: sorted(v, key=lambda c: (c[1], c[0]), reverse=True)[:CASOS_CURTOS] for k, v in sorted(casos.items()) if len(v) >= 3}


def recolher(cliente, pasta: Path, base: dict, lig: Ligacoes | None = None, locais: Path | None = None, hoje: str | None = None) -> None:
    from .parlamento import _gravar

    saida = pasta / "concursos.json"
    antigo = json.loads(saida.read_text(encoding="utf-8")) if saida.exists() else {}
    antigos_lotes = json.loads((pasta / "concursos-lotes.json").read_text(encoding="utf-8")) if (pasta / "concursos-lotes.json").exists() else {}
    hoje = hoje or datetime.now(ZoneInfo("Europe/Lisbon")).date().isoformat()
    anos = {a["ano"]: a for a in antigo.get("anos") or []}
    if locais:
        disponiveis = {int(f.stem[-4:]): None for f in locais.glob("anuncios*.json")}
    else:
        disponiveis = recursos(cliente)
    ultimo = max(disponiveis)
    # Os três últimos anos leem-se sempre; os mais antigos, só uma vez (pesam centenas de megabytes)
    alvo = [a for a in sorted(disponiveis) if a > ultimo - JANELA or a not in anos]
    por_ano: dict[int, list[dict]] = {}
    abertos: dict[str, tuple[dict, dict]] = {}
    substituidos = set()
    ate = ""
    for ano in alvo:
        d = json.loads((locais / f"anuncios{ano}.json").read_text(encoding="utf-8") if locais else cliente.obter(disponiveis[ano]["url"], tamanho_maximo=TAMANHO).texto)
        # O mesmo anúncio pode vir repetido no ficheiro: conta uma vez
        d = list({x["nAnuncio"]: x for x in d if x.get("nAnuncio")}.values())
        # O dia em que o ficheiro foi feito pode lá estar a meio: esse lê-se no portal
        if ano == ultimo and not locais and disponiveis[ano]["feito"]:
            d = [x for x in d if _dia(x.get("dataPublicacao")) < disponiveis[ano]["feito"]]
        if len(d) >= 100:
            anos[ano] = do_ano(d, ano)
        elif ano < ultimo:  # em janeiro, o ano novo ainda tem poucos: contam para os abertos, mas não têm coluna nos anos
            raise ValueError(f"anúncios de {ano}: só {len(d)}")
        for x in d:
            ate = max(ate, _dia(x.get("dataPublicacao")) if _dia(x.get("dataPublicacao")) <= hoje else "")
            if a := anterior(x):
                substituidos.add(a.get("antNAnuncio"))
            if _dia(x.get("DataLimitePropostas")) >= hoje:
                abertos[x["nAnuncio"]] = x
        if ano > ultimo - JANELA:
            por_ano[ano] = d
    regioes = lig.regiao() if lig and lig.regioes else antigo.get("regioes") or {}
    lista = {n: aberto(x, regioes) for n, x in abertos.items() if n not in substituidos}
    por_lotes = {n: v for n in lista if (v := lotes(abertos[n]))}
    # Os que vêm de anos mais antigos e continuam abertos (sistemas de aquisição e de qualificação, com prazos de anos)
    for r in antigo.get("abertos") or []:
        if r["l"] >= hoje and r["n"] not in lista and r["n"] not in substituidos and int(r["n"].split("/")[-1]) not in alvo:
            lista[r["n"]] = r
            if r["n"] in antigos_lotes.get("lotes", {}):
                por_lotes[r["n"]] = antigos_lotes["lotes"][r["n"]]
    # Os anúncios que o ficheiro ainda não tem, já lidos no Portal BASE (contratos_base.py), ficam
    ficheiro_ate = ate
    for r in antigo.get("abertos") or []:
        if r.get("b") and r["p"] > ficheiro_ate and r["l"] >= hoje and r["n"] not in lista:
            lista[r["n"]] = r
            lista.pop((r.get("a") or [""])[0], None)
    ate = max(ate, antigo.get("ate") or "") if antigo.get("base_lido") else ate
    usadas = {r["e"][0] for r in lista.values()}
    novo = {
        **base, "url": PAGINA, "ate": ate, "ficheiro_ate": ficheiro_ate, **{k: antigo[k] for k in ("base_lido", "base_vistos") if k in antigo}, "anos": [anos[a] for a in sorted(anos)],
        "abertos": sorted(lista.values(), key=lambda r: (r["l"], r["n"])), "regioes": {k: v for k, v in sorted(regioes.items()) if k in usadas},
        "desfecho": desfecho(por_ano, lig, ficheiro_ate) if lig and lig.primeiro else antigo.get("desfecho"),
    }
    if len(novo["abertos"]) < 50:
        raise ValueError(f"concursos: só {len(novo['abertos'])} abertos")
    _gravar(saida, novo)
    if por_ano:
        quantos, casos = prazos_curtos(por_ano)
        _gravar(pasta / "prazos.json", {**base, "url": PAGINA, "entidades": quantos, "casos": casos})
    _gravar(pasta / "concursos-lotes.json", {"lotes": dict(sorted(por_lotes.items()))})
    print(f"Concursos: {len(novo['abertos'])} abertos, anúncios até {ate}.")


