"""Contratos à lupa: os padrões que merecem uma segunda leitura nos contratos públicos do Portal BASE (IMPIC, dados.gov.pt).

Um sinal não é uma irregularidade: o ajuste direto é legal abaixo dos limites do Código dos Contratos Públicos (CCP) e nos
casos que a lei prevê, e os registos do BASE podem ter erros. Aqui só se contam e somam registos, com regras fixas:

- limites: os preços dos ajustes diretos escolhidos em função do valor (artigos 19.º, 20.º e 21.º do CCP), em degraus de 1 000 €
  (bens e serviços) e 2 000 € (obras). O limite foi 75 000 € e 150 000 € até 2017, 20 000 € e 30 000 € de 2018 a setembro de 2026
  e voltou a 75 000 € e 150 000 € a 1 de outubro de 2026 (Decreto-Lei n.º 177/2026).
- concorrentes: quantos concorreram a cada concurso público (por procedimento, não por contrato), nos que têm a lista registada.
- fundamentos: a razão invocada para o ajuste direto.
- repetidos: ajustes diretos em função do valor celebrados com uma empresa que, no ano e nos dois anteriores, já tinha
  recebido da mesma entidade, por essa via, contratos que somam o limite (artigo 113.º, n.º 2, do CCP). O mesmo para a
  consulta prévia. Contratos do mesmo procedimento ou do mesmo dia contam uma vez. As regiões autónomas, com limites próprios, ficam de fora.
- seguidos: dois ou mais procedimentos por ajuste direto em função do valor, da mesma entidade à mesma empresa e com o mesmo
  código CPV, em 30 dias, que juntos somam o limite.
- desvios: nos contratos fechados, o preço efetivo ao lado do contratual. Uma diferença de mais de três vezes é quase sempre
  um erro de registo (cêntimos lidos como euros) e fica de fora, contada à parte.
- publicação: os dias entre a celebração e a publicação no BASE.

Pessoas singulares nunca aparecem pelo nome (a regra de contratos.py).

Os ficheiros do IMPIC leem-se em `recolher`, que guarda os contratos dos três últimos anos um a um (contratos_estado.py). As contas fazem-se em
`analisar`, todos os dias, com esses e com os que entretanto se leram no Portal BASE (contratos_base.py).

Saída: data/contratos/lupa.json (anos e listas), lupa-entidades.json, lupa-empresas.json, rede.json e recentes.json (os últimos três anos) e, com base
nelas, sinais.json (contratos_sinais.py). Na mesma
passagem recolhem-se os concursos (contratos_anuncios.py), as alterações a contratos (contratos_alteracoes.py) e os contratos de Natal (contratos_natal.py).
"""

from __future__ import annotations

import json
import re
import statistics
import tempfile
import unicodedata
import zipfile
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path

from . import contratos_alteracoes, contratos_alteracoes_base, contratos_anuncios, contratos_estado, contratos_historico, contratos_natal
from .contratos import PAGINA, SAIDA as SAIDA_CONTRATOS, TAMANHO_ZIP, _coletiva, _dias, _lista, _num, contratos_do_json, recursos, sem_html
from .contratos_alteracoes import Alteracoes
from .contratos_anuncios import Ligacoes
from .contratos_estado import Estado
from .contratos_recentes import Recentes
from .rede import Cliente

PASTA = SAIDA_CONTRATOS.parent
SAIDA = PASTA / "lupa.json"
ENTIDADES = PASTA / "lupa-entidades.json"
EMPRESAS = PASTA / "lupa-empresas.json"
REDE = PASTA / "rede.json"
RECENTES = PASTA / "recentes.json"
JANELA = 3
NOVA_LEI = "2026-10-01"
VERSAO = 2
DEGRAUS = {"bens": (1000, 80), "obras": (2000, 80)}

# (procedimento, artigo) → limite, por época
LIMITES = {
    "2012": {("AD", "20"): 75000, ("AD", "19"): 150000, ("AD", "21"): 100000},
    "2018": {("AD", "20"): 20000, ("AD", "19"): 30000, ("AD", "21"): 50000, ("CP", "20"): 75000, ("CP", "19"): 150000, ("CP", "21"): 100000},
    "2026": {("AD", "20"): 75000, ("AD", "19"): 150000, ("AD", "21"): 75000, ("CP", "20"): 130000, ("CP", "19"): 1000000, ("CP", "21"): 130000},
}


def limite(chave: tuple[str, str], dia: str) -> int | None:
    return LIMITES["2012" if dia < "2018-01-01" else "2018" if dia < NOVA_LEI else "2026"].get(chave)


ARTIGO = re.compile(r"Artigo (19|20|21)\.º, (?:n\.º 1, )?alínea ([a-d])\)")


def pelo_valor(c: dict) -> tuple[str, str] | None:
    """("AD" ou "CP", artigo) quando o procedimento foi escolhido em função do valor, no regime geral."""
    f, proc, regime = c.get("fundamentacao") or "", (c.get("tipoprocedimento") or "").lower(), c.get("regime") or ""
    m = ARTIGO.match(f)
    if not m or "Legislativo Regional" in f or "DLR" in regime:
        return None
    nuts = ((_lista(c.get("adjudicante")) or [{}])[0].get("NUTsCod") or "")[:3]
    if nuts in ("PT2", "PT3"):
        return None
    art, al = m.groups()
    if "ajuste direto" in proc and al in ("a", "d", "c"):
        # Até 2017, a alínea a); desde 2018, a alínea d) (no artigo 21.º, a c))
        return ("AD", art) if al == "a" or al == ("c" if art == "21" else "d") else None
    if "consulta pr" in proc and al == ("b" if art == "21" else "c"):
        return "CP", art
    return None


def razao(f: str) -> str:
    """A razão do ajuste direto, pelo artigo invocado."""
    f = f or ""
    if not f.strip():
        return "sem"
    m = re.match(r"Artigo (\d+)\.º(?:-\w)?,? ?(?:n\.º (\d+), ?)?(?:alínea ([a-z])\))?", f)
    if not m:
        return "outros"
    art, _, al = m.groups()
    if art in ("19", "20", "21"):
        return "valor"
    if art == "24":
        return {"a": "deserto", "b": "deserto", "c": "urgencia", "e": "exclusivo"}.get(al or "", "outros")
    if art in ("25", "26", "27"):
        return "continuidade"
    return "outros"


def nif_valido(n: str | None) -> bool:
    n = (n or "").strip()
    if not re.fullmatch(r"\d{9}", n) or len(set(n)) == 1:
        return False
    r = 11 - sum(int(d) * p for d, p in zip(n[:8], range(9, 1, -1))) % 11
    return int(n[8]) == (0 if r >= 10 else r)


# Letras do Windows-1252 que o BASE guarda como carateres de controlo
_WINDOWS = {0x80: "€", 0x85: "…", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—"}
_CONTROLO = {**{i: " " for i in (*range(32), *range(127, 160))}, **_WINDOWS}


def _da_entidade(casos: list[dict]) -> list[dict]:
    """Quem escolhe o procedimento é a entidade pública: os casos que passam um limite não levam o nome da empresa, que está no contrato."""
    return [{k: v for k, v in c.items() if k != "empresa"} for c in casos]


def _nome(t: str | None) -> str:
    # «LuxStar,Iluminações,Unipessoal,Lda»: falta o espaço depois da vírgula
    return re.sub(r"(?<=[^\W\d_]),(?=[^\W\d_])", ", ", re.sub(r"\s+", " ", sem_html(t).translate(_CONTROLO)).strip())


def _chave_nome(t: str) -> str:
    t = "".join(c for c in unicodedata.normalize("NFD", t) if not unicodedata.combining(c)).upper()
    return re.sub(r"[^A-Z0-9]+", " ", t).strip()


def nome_da_entidade(nomes: Counter) -> str:
    """O nome mais usado. Quando várias partes da mesma entidade registam contratos com o mesmo NIF ("Universidade do Porto -
    Faculdade de Engenharia", "Universidade do Porto - Reitoria"), fica o nome da entidade."""
    mais = max(nomes.items(), key=lambda x: (x[1], len(x[0]), x[0]))[0]
    raiz = re.split(r"\s+[-–]\s+", mais)[0]
    if raiz != mais and len(raiz) > 8 and _chave_nome(raiz) not in ("MUNICIPIO", "CAMARA MUNICIPAL"):  # «MUNICÍPIO - HORTA»
        outras = [n for n in nomes if n != mais and _chave_nome(n).startswith(_chave_nome(raiz))]
        if outras and _chave_nome(mais) not in {_chave_nome(n) for n in outras}:
            return raiz
    return mais


def chave(e: dict) -> str:
    """O NIF, quando é válido; senão (empresas estrangeiras, sem NIF) o nome sem acentos nem pontuação."""
    n = (e.get("nifEntContrato") or "").strip()
    return n if nif_valido(n) else _chave_nome(e.get("descEntContrato") or "")


def grupo(proc: str) -> str:
    t = proc.lower()
    if "ajuste direto" in t:
        return "a"
    if "consulta pr" in t:
        return "c"
    if "concurso" in t:
        return "p"
    return "q" if "acordo-quadro" in t else "o"


DIAS_UTEIS = 20  # o prazo para publicar (Portaria n.º 318-B/2023, artigo 8.º, n.º 1, alínea j))


@lru_cache(maxsize=None)
def feriados(ano: int) -> frozenset[date]:
    """Os feriados nacionais, incluindo a Sexta-Feira Santa e o Corpo de Deus."""
    a, b, c = ano % 19, ano // 100, ano % 100
    d, e = divmod(b, 4)
    g = (8 * b + 13) // 25
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    m = (32 + 2 * e + 2 * i - h - k) % 7
    n = (a + 11 * h + 22 * m) // 451
    mes, dia = divmod(h + m - 7 * n + 114, 31)
    pascoa = date(ano, mes, dia + 1)
    fixos = ((1, 1), (4, 25), (5, 1), (6, 10), (8, 15), (10, 5), (11, 1), (12, 1), (12, 8), (12, 25))
    return frozenset({date(ano, x, y) for x, y in fixos} | {pascoa - timedelta(days=2), pascoa + timedelta(days=60)})


@lru_cache(maxsize=None)
def fim_do_prazo(celebrado: str) -> str:
    """O último dia para publicar um contrato celebrado nesse dia."""
    d, n = date.fromisoformat(celebrado), 0
    while n < DIAS_UTEIS:
        d += timedelta(days=1)
        n += d.weekday() < 5 and d not in feriados(d.year)
    return d.isoformat()


ATRASOS = (7, 30, 90, 365)


class Ano:
    """As contas de um ano, contrato a contrato."""

    def __init__(self, ano: int):
        self.ano = ano
        self.n = 0
        self.hist = {k: [0] * d[1] for k, d in DEGRAUS.items()}
        self.hist_nova = {k: [0] * d[1] for k, d in DEGRAUS.items()}
        self.razoes: dict[str, list[float]] = defaultdict(lambda: [0, 0.0])
        self.grupos: dict[str, list[float]] = defaultdict(lambda: [0, 0.0])
        self.concursos: dict[str, int] = {}
        self.todos_concursos: set[str] = set()
        self.consultas: dict[str, int] = {}
        self.tarde = [0, 0]  # publicados depois dos 20 dias úteis, dos que têm as duas datas
        self.fim = [0, 0]  # publicados depois de o prazo de execução acabar, nos ajustes diretos e nas consultas prévias
        self.dias: Counter = Counter()
        self.atrasos: list[int] = []
        self.cpv: dict[str, list[float]] = defaultdict(lambda: [0, 0.0])
        self.fecho = Counter()
        self.fecho_valor = [0.0, 0.0]
        self.pares: dict[tuple[str, str], float] = defaultdict(float)
        self.nomes: dict[str, Counter] = defaultdict(Counter)

    def juntar(self, c: dict) -> None:
        self.n += 1
        v = _num(c.get("precoContratual"))
        proc = c.get("tipoprocedimento") or ""
        g = grupo(proc)
        self.grupos[g][0] += 1
        self.grupos[g][1] += v
        dia = c.get("dataCelebracaoContrato") or ""
        pub = c.get("dataPublicacao") or ""
        if g == "a":
            r = self.razoes[razao(c.get("fundamentacao"))]
            r[0] += 1
            r[1] += v
            pv = pelo_valor(c)
            if pv and pv[1] in ("19", "20") and v > 0:
                tipo = "obras" if pv[1] == "19" else "bens"
                passo, quantos = DEGRAUS[tipo]
                k = int(v // passo)
                if k < quantos:
                    (self.hist_nova if (dia or pub) >= NOVA_LEI else self.hist)[tipo][k] += 1
        if "concurso público" in proc.lower():
            p = c.get("idprocedimento") or c.get("idcontrato") or ""
            if not c.get("porAbrir"):
                self.todos_concursos.add(p)
            q = len(_lista(c.get("concorrentes")))
            if q:
                self.concursos[p] = max(q, self.concursos.get(p, 0))
        if g == "c" and (q := len(_lista(c.get("concorrentes")))):
            p = c.get("idprocedimento") or c.get("idcontrato") or ""
            self.consultas[p] = max(q, self.consultas.get(p, 0))
        if dia[:4] == str(self.ano):
            self.dias[dia[5:10]] += 1
        if dia and pub:
            try:
                d = (date.fromisoformat(pub[:10]) - date.fromisoformat(dia[:10])).days
                if 0 <= d < 3660:
                    self.atrasos.append(d)
                    self.tarde[1] += 1
                    self.tarde[0] += pub[:10] > fim_do_prazo(dia[:10])
                    prazo = c.get("prazoExecucao")
                    if g in ("a", "c") and isinstance(prazo, int) and 0 < prazo < PRAZO_MAXIMO:
                        self.fim[1] += 1
                        self.fim[0] += d > prazo
            except ValueError:
                pass
        for x in _lista(c.get("CPV"))[:1]:
            divisao = (x.get("cpvID") or "")[:2]
            if divisao.isdigit():
                self.cpv[divisao][0] += 1
                self.cpv[divisao][1] += v
        e = _num(c.get("PrecoTotalEfetivo"))
        if e > 0 and v > 0:
            q = e / v
            if q > 3 or q < 1 / 50:
                self.fecho["fora"] += 1
            else:
                self.fecho["mais" if q > 1.0005 else "menos" if q < 0.9995 else "igual"] += 1
                self.fecho_valor[0] += v
                self.fecho_valor[1] += e
        self.juntar_par(c)

    def juntar_par(self, c: dict) -> None:
        """O valor de um contrato entre a entidade e quem o recebeu. Chega para isto o que se guarda para os totais (contratos_totais.linha)."""
        adj, venc, v = _lista(c.get("adjudicante")), _lista(c.get("adjudicatarios")), _num(c.get("precoContratual"))
        if adj and venc and v > 0:
            a = chave(adj[0])
            self.nomes[a][_nome(adj[0].get("descEntContrato"))] += 1
            for x in venc:
                col = _coletiva(x.get("nifEntContrato") if nif_valido(x.get("nifEntContrato")) else "", x.get("descEntContrato") or "")
                b = chave(x) if col else "singulares"
                if col:
                    self.nomes[b][_nome(x.get("descEntContrato"))] += 1
                self.pares[(a, b)] += v / len(venc)

    def nome(self, k: str) -> str:
        return nome_da_entidade(self.nomes[k]) if k in self.nomes else k

    def resumo(self) -> dict:
        conc = Counter(min(q, 10) for q in self.concursos.values())
        faixas = [0] * (len(ATRASOS) + 1)
        for d in self.atrasos:
            faixas[next((i for i, x in enumerate(ATRASOS) if d <= x), len(ATRASOS))] += 1
        inicio = date(self.ano, 1, 1)
        por_dia = [0] * ((date(self.ano, 12, 31) - inicio).days + 1)
        for md, q in self.dias.items():
            try:
                por_dia[(date.fromisoformat(f"{self.ano}-{md}") - inicio).days] += q
            except ValueError:
                continue
        return {
            "ano": self.ano, "versao": VERSAO, "n": self.n,
            "grupos": {k: [int(a), round(b)] for k, (a, b) in sorted(self.grupos.items())},
            "limites": self.hist, **({"limites_nova": self.hist_nova} if any(map(any, self.hist_nova.values())) else {}),
            "razoes": {k: [int(a), round(b)] for k, (a, b) in sorted(self.razoes.items(), key=lambda x: -x[1][0])},
            "concorrentes": [conc[k] for k in range(1, 11)], "concursos": len(self.todos_concursos),
            "respostas": [sum(min(q, 10) == k for q in self.consultas.values()) for k in range(1, 11)], "tarde": self.tarde, "fim": self.fim,
            "dias": por_dia,
            "atrasos": faixas, "atraso_mediano": statistics.median(self.atrasos) if self.atrasos else None,
            "cpv": {k: [int(a), round(b)] for k, (a, b) in sorted(self.cpv.items(), key=lambda x: -x[1][1])},
            "fecho": {**{k: self.fecho[k] for k in ("igual", "menos", "mais", "fora")}, "contratado": round(self.fecho_valor[0]), "efetivo": round(self.fecho_valor[1])},
            "fluxos": self.fluxos(),
        }

    def fluxos(self, quantas: int = 10, cada: int = 5) -> list[dict]:
        """As entidades com mais valor contratado e, em cada uma, as empresas que mais receberam."""
        total: Counter = Counter()
        for (a, _), v in self.pares.items():
            total[a] += v
        res = []
        for a, t in total.most_common(quantas):
            seus = sorted(((b, v) for (x, b), v in self.pares.items() if x == a and b != "singulares"), key=lambda x: (-round(x[1], 2), x[0]))
            res.append({"nif": a if a.isdigit() else None, "nome": self.nome(a), "valor": round(t),
                        "empresas": [{"nif": b if b.isdigit() else None, "nome": self.nome(b), "valor": round(v)} for b, v in seus[:cada]], "outras": len(seus) - min(cada, len(seus))})
        return res


CONCORRENTE = re.compile(r"(\d{9})-(.*)$", re.S)


def _participantes(c: dict, nomes: dict[str, str]) -> tuple[tuple[str, ...], tuple[str, ...]]:
    """As empresas que concorreram («501442600-Nome») e as que foram convidadas, pelo NIF. Ficam de fora as pessoas singulares e as
    empresas sem NIF português; os nomes vão para `nomes`."""
    def uma(nif: str, nome: str) -> str | None:
        if not nif_valido(nif) or not _coletiva(nif, nome):
            return None
        nomes.setdefault(nif, _nome(nome))
        return nif

    conc = (CONCORRENTE.match(x) for x in _lista(c.get("concorrentes")) if isinstance(x, str))
    conv = (x for x in _lista(c.get("entidadesConvidadas")) if isinstance(x, dict))
    return (tuple(sorted({k for m in conc if m and (k := uma(m[1], m[2]))})), tuple(sorted({k for x in conv if (k := uma((x.get("NIPCEntidade") or "").strip(), x.get("Entidade") or ""))})))


def linha(c: dict, nomes: dict[str, str] | None = None) -> tuple | None:
    """O que é preciso guardar de cada contrato para comparar os três últimos anos. `nomes`: os de quem só concorreu ou foi convidado."""
    adj, venc = _lista(c.get("adjudicante")), _lista(c.get("adjudicatarios"))
    dia = c.get("dataCelebracaoContrato") or c.get("dataPublicacao") or ""
    if not adj or not dia:
        return None
    empresa, nome_emp = None, None
    if len(venc) == 1:
        x = venc[0]
        if _coletiva(x.get("nifEntContrato") if nif_valido(x.get("nifEntContrato")) else "", x.get("descEntContrato") or ""):
            empresa, nome_emp = chave(x), _nome(x.get("descEntContrato"))
    efetivo = _num(c.get("PrecoTotalEfetivo"))
    pub, cel = c.get("dataPublicacao") or "", c.get("dataCelebracaoContrato") or ""
    atraso = None
    if pub and cel:
        try:
            atraso = (date.fromisoformat(pub[:10]) - date.fromisoformat(cel[:10])).days
        except ValueError:
            atraso = None
    conc, conv = _participantes(c, nomes if nomes is not None else {})
    vencedoras = tuple(sorted({x["nifEntContrato"].strip() for x in venc if nif_valido(x.get("nifEntContrato")) and _coletiva(x["nifEntContrato"].strip(), x.get("descEntContrato") or "")}))
    prazo = c.get("prazoExecucao")
    return (chave(adj[0]), _nome(adj[0].get("descEntContrato")), empresa, nome_emp, _num(c.get("precoContratual")), efetivo, dia[:10],
            str(c.get("idprocedimento") or ""), str(c.get("idcontrato") or ""), grupo(c.get("tipoprocedimento") or ""), pelo_valor(c),
            ((_lista(c.get("CPV")) or [{}])[0].get("cpvID") or "")[:8], len(_lista(c.get("concorrentes"))) if "concurso público" in (c.get("tipoprocedimento") or "").lower() else 0,
            _nome(c.get("objectoContrato"))[:140], atraso, "Empreitadas de obras públicas" in _lista(c.get("tipoContrato")), _nome(c.get("CausasAlteraPreco"))[:160],
            pub[:10], cel[:10], prazo if isinstance(prazo, int) and 0 < prazo < PRAZO_MAXIMO else None, _num(c.get("precoBaseProcedimento")), razao(c.get("fundamentacao")) if grupo(c.get("tipoprocedimento") or "") == "a" else "",
            len(_lista(c.get("concorrentes"))), conc, conv, vencedoras, len(_lista(c.get("entidadesConvidadas"))))


ENT, NENT, EMP, NEMP, VAL, EFE, DIA, PROC, ID, GRU, PV, CPV, CONC, OBJ, ATR, OBRA, CAUSA, PUB, CEL, PRZ, BASE, RAZ, NCON, CONCS, CONVS, VENCS, NCONV = range(27)
PRAZO_MAXIMO = 7300  # dias: há registos com prazos de milhões de anos


def sinais(linhas: list[tuple], ano: int) -> dict:
    """As listas dos últimos três anos (até `ano`)."""
    nomes: dict[str, Counter] = defaultdict(Counter)
    for r in linhas:
        nomes[r[ENT]][r[NENT]] += 1
        if r[EMP]:
            nomes[r[EMP]][r[NEMP]] += 1
    nome = {k: nome_da_entidade(c) for k, c in nomes.items()}
    ramo: dict[str, Counter] = defaultdict(Counter)  # o que cada empresa mais vende (a divisão do CPV)
    for r in linhas:
        if r[EMP]:
            ramo[r[EMP]][r[CPV][:2]] += r[VAL]
    quem = lambda k: {"nif": k if k.isdigit() else None, "nome": nome[k]}  # noqa: E731
    ent = {}
    for r in linhas:
        e = ent.setdefault(r[ENT], {"t": [0, 0.0], "g": defaultdict(lambda: [0, 0.0]), "conc": {}, "perto": [0, 0], "rep": 0, "seg": 0, "atr": [], "fecho": [0, 0], "emp": defaultdict(lambda: [0, 0.0]), "todas": defaultdict(lambda: [0, 0.0]),
                                    "anos": defaultdict(lambda: [0, 0.0, 0, 0.0])})
        v = r[VAL]
        e["t"][0] += 1
        e["t"][1] += v
        e["g"][r[GRU]][0] += 1
        e["g"][r[GRU]][1] += v
        a = e["anos"][r[DIA][:4]]
        a[0] += 1
        a[1] += v
        if r[GRU] == "a":
            a[2] += 1
            a[3] += v
        if r[CONC]:
            e["conc"][r[PROC]] = max(r[CONC], e["conc"].get(r[PROC], 0))
        if r[PV] and r[PV][0] == "AD":
            lim = limite(r[PV], r[DIA])
            e["perto"][1] += 1
            if lim and lim * 0.95 <= v < lim:
                e["perto"][0] += 1
        if r[ATR] is not None and r[ATR] >= 0:
            e["atr"].append(r[ATR])
        if r[EFE] > 0 and v > 0 and 1 / 50 <= r[EFE] / v <= 3:
            e["fecho"][1] += 1
            e["fecho"][0] += r[EFE] / v > 1.0005
        if r[EMP]:
            e["todas"][r[EMP]][0] += 1
            e["todas"][r[EMP]][1] += v
        if r[EMP] and r[GRU] in ("a", "c"):
            e["emp"][r[EMP]][0] += 1
            e["emp"][r[EMP]][1] += v

    # Pares: a mesma entidade e a mesma empresa, por ajuste direto em função do valor
    pares: dict[tuple, list[tuple]] = defaultdict(list)
    for r in linhas:
        if r[PV] and r[EMP] and r[VAL] > 0:
            pares[(r[ENT], r[EMP], r[PV])].append(r)
    repetidos, pontos = [], []
    for (a, b, pv), rs in pares.items():
        rs.sort(key=lambda r: (r[DIA], r[ID]))
        antes: list[tuple[str, float]] = []
        vistos: set[str] = set()
        for r in rs:
            if r[PROC] in vistos and r[PROC]:
                antes.append((r[DIA], r[VAL]))
                continue
            vistos.add(r[PROC])
            minimo = int(r[DIA][:4]) - 2
            acumulado = sum(x for d, x in antes if int(d[:4]) >= minimo and d < r[DIA])
            lim = limite(pv, r[DIA])
            if lim and acumulado >= lim and r[DIA][:4] == str(ano):
                repetidos.append((r, acumulado, lim))
                ent[a]["rep"] += 1
            antes.append((r[DIA], r[VAL]))
        if pv[0] == "AD" and len(rs) >= 4:
            pontos.append((a, b, rs))
    juntos: dict[tuple[str, str], list[tuple]] = defaultdict(list)
    for a, b, rs in pontos:
        juntos[(a, b)].extend(rs)
    lista_pares = [{"entidade": quem(a), "empresa": quem(b), "n": len(rs), "valor": round(sum(r[VAL] for r in rs)), "de": min(r[DIA] for r in rs), "ate": max(r[DIA] for r in rs),
                    "ids": [r[ID] for r in sorted(rs, key=lambda r: r[DIA])[-6:]]} for (a, b), rs in juntos.items()]
    lista_pares.sort(key=lambda p: (-p["n"], -p["valor"], p["ids"]))

    # Seguidos: vários procedimentos em 30 dias, com o mesmo CPV, que juntos somam o limite
    por_cpv: dict[tuple, list[tuple]] = defaultdict(list)
    for r in linhas:
        if r[PV] and r[PV][0] == "AD" and r[EMP] and r[VAL] > 0 and r[CPV]:
            por_cpv[(r[ENT], r[EMP], r[CPV], r[PV])].append(r)
    seguidos = []
    for (a, b, cpv, pv), rs in por_cpv.items():
        rs.sort(key=lambda r: (r[DIA], r[ID]))
        i = 0
        while i < len(rs):
            d0 = date.fromisoformat(rs[i][DIA])
            j = i
            while j + 1 < len(rs) and (date.fromisoformat(rs[j + 1][DIA]) - d0).days <= 30:
                j += 1
            g = rs[i:j + 1]
            soma = sum(r[VAL] for r in g)
            lim = limite(pv, g[0][DIA])
            if len({r[PROC] or r[ID] for r in g}) >= 2 and lim and soma >= lim:
                seguidos.append({"entidade": quem(a), "empresa": quem(b), "valor": round(soma), "limite": lim, "contratos": [[r[DIA], round(r[VAL]), r[ID], r[OBJ]] for r in g]})
                ent[a]["seg"] += 1
            i = j + 1
    seguidos.sort(key=lambda s: (-len(s["contratos"]), -s["valor"], s["contratos"][0][2]))

    acima = sorted((r for r in linhas if r[EFE] > 0 and r[VAL] > 0 and 1.0005 < r[EFE] / r[VAL] <= 3 and r[OBJ]), key=lambda r: (r[VAL] - r[EFE], r[ID]))[:20]
    so_um = []
    for a, e in ent.items():
        q = len(e["conc"])
        if q >= 20:
            so_um.append({**quem(a), "um": sum(1 for x in e["conc"].values() if x == 1), "concursos": q})
    so_um.sort(key=lambda x: (-x["um"] / x["concursos"], -x["concursos"], x["nome"]))
    por_entidade = Counter(r[ENT] for r, _, _ in repetidos)
    entidades = {}
    for a, e in ent.items():
        if e["t"][0] < 15:
            continue
        topo = sorted(e["emp"].items(), key=lambda x: (-x[1][1], x[0]))[:8]
        soma_emp = sum(v for _, v in e["emp"].values())
        entidades[a] = {
            "n": nome[a], "t": [e["t"][0], round(e["t"][1])], "g": {k: [q, round(v)] for k, (q, v) in e["g"].items()},
            "c": [sum(1 for x in e["conc"].values() if x == 1), len(e["conc"])], "l": e["perto"], "r": e["rep"], "s": e["seg"],
            "d": statistics.median(e["atr"]) if e["atr"] else None, "f": e["fecho"], "v": round(soma_emp),
            "a": [[int(k), q, round(v), qa, round(va)] for k, (q, v, qa, va) in sorted(e["anos"].items())[-JANELA:]],
            "e": [[nome[b], b if b.isdigit() else None, q, round(v)] for b, (q, v) in topo],
            "p": [[nome[b], b if b.isdigit() else None, q, round(v), ramo[b].most_common(1)[0][0]] for b, (q, v) in sorted(e["todas"].items(), key=lambda x: (-x[1][1], x[0]))[:8]], "q": len(e["todas"]),
        }
    emp: dict[str, dict] = {}
    for r in linhas:
        if not r[EMP]:
            continue
        x = emp.setdefault(r[EMP], {"t": [0, 0.0], "g": defaultdict(lambda: [0, 0.0]), "ent": defaultdict(lambda: [0, 0.0]), "anos": defaultdict(lambda: [0, 0.0])})
        for alvo in (x["t"], x["g"][r[GRU]], x["ent"][r[ENT]], x["anos"][r[DIA][:4]]):
            alvo[0] += 1
            alvo[1] += r[VAL]
    empresas = {}
    for b, x in emp.items():
        if x["t"][0] < 15 and x["t"][1] < 2_000_000:
            continue
        topo = sorted(x["ent"].items(), key=lambda y: (-y[1][1], y[0]))[:6]
        empresas[b] = {"n": nome[b], "t": [x["t"][0], round(x["t"][1])], "g": {k: [q, round(v)] for k, (q, v) in x["g"].items()}, "q": len(x["ent"]), "x": ramo[b].most_common(1)[0][0],
                       "a": [[int(k), q, round(v)] for k, (q, v) in sorted(x["anos"].items())[-JANELA:]], "e": [[nome[a], a if a.isdigit() else None, q, round(v)] for a, (q, v) in topo]}
    valor_ano = [r for r in linhas if r[PV] and r[DIA][:4] == str(ano)]
    repetidos.sort(key=lambda x: (x[0][DIA], x[0][ID]), reverse=True)
    return {
        "janela": {
            "ano": ano, "de": str(ano - JANELA + 1),
            "pares": _da_entidade(lista_pares[:140]),
            "repetidos": {"n": len(repetidos), "de": len(valor_ano), "valor": round(sum(r[VAL] for r, _, _ in repetidos)),
                          "entidades": [{**quem(a), "n": q, "de": ent[a]["perto"][1]} for a, q in sorted(por_entidade.items(), key=lambda x: (-x[1], x[0]))[:12]],
                          "lista": [{"entidade": quem(r[ENT]), "dia": r[DIA], "valor": round(r[VAL]), "acumulado": round(ac), "limite": lim, "consulta": r[PV][0] == "CP", "id": r[ID], "objeto": r[OBJ]} for r, ac, lim in repetidos[:40]]},
            "seguidos": {"n": len(seguidos), "lista": _da_entidade(seguidos[:24])},
            "acima": [{"entidade": quem(r[ENT]), "contratado": round(r[VAL]), "efetivo": round(r[EFE]), "dia": r[DIA], "id": r[ID], "objeto": r[OBJ], "causa": r[CAUSA], "obra": r[OBRA]} for r in acima],
            "so_um": so_um[:14],
        },
        "entidades": entidades,
        "empresas": empresas,
        "nomes": nome,
        "repetidos": repetidos,
        "seguidos": seguidos,
        "rede": {"de": str(ano - JANELA + 1), "ate": max(r[DIA] for r in linhas), "todos": rede_de_contratos(linhas, nome, None), "sem": rede_de_contratos(linhas, nome, ("a", "c"))},
    }


def rede_de_contratos(linhas: list[tuple], nome: dict[str, str], grupos: tuple[str, ...] | None, entidades: int = 90, cada: int = 8) -> dict:
    """A rede de quem contrata quem: as entidades com mais valor contratado e, de cada uma, as empresas que mais receberam dela.
    Só entram contratos com uma única empresa vencedora (nos outros não se sabe quanto coube a cada uma) e nunca pessoas singulares."""
    ent: dict[str, list] = defaultdict(lambda: [0, 0.0])
    emp: dict[str, list] = defaultdict(lambda: [0, 0.0])
    pares: dict[tuple[str, str], list] = defaultdict(lambda: [0, 0.0])
    ramos: dict[str, Counter] = defaultdict(Counter)
    for r in linhas:
        if not r[EMP] or (grupos and r[GRU] not in grupos):
            continue
        for alvo in (ent[r[ENT]], emp[r[EMP]], pares[(r[ENT], r[EMP])]):
            alvo[0] += 1
            alvo[1] += r[VAL]
        ramos[r[EMP]][r[CPV][:2]] += r[VAL]
    de_ent, de_emp = defaultdict(list), Counter()
    for (a, b), (q, v) in pares.items():
        de_ent[a].append((v, q, b))
        de_emp[b] += 1
    topo = sorted(ent, key=lambda a: (-ent[a][1], a))[:entidades]
    empresas: dict[str, int] = {}
    ligacoes = []
    for i, a in enumerate(topo):
        for v, q, b in sorted(de_ent[a], key=lambda x: (-x[0], x[2]))[:cada]:
            ligacoes.append([i, empresas.setdefault(b, len(empresas)), q, round(v)])
    ident = lambda k: k if k.isdigit() else None  # noqa: E731
    milhao = [b for b, x in emp.items() if x[1] >= 1_000_000]
    cem = sorted((x[1] for x in emp.values()), reverse=True)
    return {
        "e": [[ident(a), nome[a], ent[a][0], round(ent[a][1]), len(de_ent[a])] for a in topo],
        "m": [[ident(b), nome[b], emp[b][0], round(emp[b][1]), de_emp[b], ramos[b].most_common(1)[0][0]] for b in empresas],
        "l": ligacoes,
        "total": {"entidades": len(ent), "empresas": len(emp), "pares": len(pares), "valor": round(sum(x[1] for x in ent.values())),
                  "milhao": len(milhao), "uma_so": sum(1 for b in milhao if de_emp[b] == 1), "cem": round(sum(cem[:100])),
                  "mais": [[ident(b), nome[b], q, round(emp[b][1])] for b, q in sorted(de_emp.items(), key=lambda x: (-x[1], x[0]))[:6]]},
    }


def ler_ano(caminho: Path, ano: int, leitores: tuple = (), estado: Estado | None = None) -> tuple[dict | None, int]:
    """Lê um ficheiro anual. Com `estado` (os três últimos anos), os contratos guardam-se um a um e passam pelos `leitores` (os recentes, os
    concursos, as alterações); as contas fazem-se depois, em `analisar`. Sem ele, devolve já as contas do ano. Devolve também quantos leu."""
    contas, n = Ano(ano), 0
    with zipfile.ZipFile(caminho) as z:
        with z.open(next(x for x in z.namelist() if x.lower().endswith(".json"))) as f:
            for c in contratos_do_json(f):
                n += 1
                if estado is None:
                    contas.juntar(c)
                    continue
                estado.juntar(ano, c)
                for x in leitores:
                    x.juntar(c)
    return contas.resumo() if estado is None else None, n


def _alteracoes_dos_antigos(alt: Alteracoes, cliente: Cliente, disponiveis: dict[int, dict], pasta: Path | None) -> None:
    """Os contratos de anos já fechados que receberam agora a primeira alteração: vão-se buscar ao ficheiro do ano deles."""
    for ano in sorted(alt.em_falta(), reverse=True):
        if ano not in disponiveis:
            continue
        with tempfile.TemporaryDirectory() as tmp:
            destino = (pasta / f"{ano}.zip") if pasta else Path(tmp) / f"{ano}.zip"
            if not destino.exists():
                destino.write_bytes(cliente.obter(disponiveis[ano]["url"], tamanho_maximo=TAMANHO_ZIP).conteudo or b"")
            with zipfile.ZipFile(destino) as z, z.open(next(x for x in z.namelist() if x.lower().endswith(".json"))) as f:
                for c in contratos_do_json(f):
                    alt.juntar(c)


def recolher(cliente: Cliente | None = None, forcar: bool = False, pasta: Path | None = None, pasta_alteracoes: Path | None = None, pasta_anuncios: Path | None = None) -> bool:
    """Atualiza os ficheiros quando o ficheiro do ano corrente mudou no dados.gov.pt. Os três últimos anos lêem-se
    sempre juntos (a regra dos três anos precisa deles); os mais antigos, só uma vez. `pasta…`: ficheiros já descarregados."""
    from .parlamento import _gravar

    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    anos = {a["ano"]: a for a in antigo.get("anos") or [] if a.get("versao") == VERSAO}
    cliente = cliente or Cliente(tempo_limite=900)
    disponiveis = recursos(cliente)
    ultimo = max(disponiveis)
    # Em janeiro, o ficheiro do ano novo tem poucos contratos: enquanto não chegar aos mil, não entra nas contas dos três anos,
    # mas os contratos dele contam para os recentes, os concursos, as alterações e os de Natal
    com_contas = {a["ano"] for a in (json.loads(SAIDA_CONTRATOS.read_text(encoding="utf-8")) if SAIDA_CONTRATOS.exists() else {}).get("anos") or []}
    mais_novo = ultimo
    if com_contas and ultimo not in com_contas and ultimo - 1 in disponiveis:
        ultimo -= 1
    lidos = antigo.get("recursos") or {}
    ultimos = [a for a in sorted(disponiveis) if ultimo - JANELA < a <= ultimo]
    mudou = forcar or any(lidos.get(str(a)) != disponiveis[a]["atualizado"] for a in ultimos) or any(a not in anos for a in ultimos)
    alvo = [a for a in sorted(disponiveis) if a <= ultimo and (a not in anos or (mudou and a in ultimos) or forcar)]
    if mudou and not forcar:
        # Os anos antigos também recebem contratos publicados tarde: em cada ficheiro novo, relê-se um dos que se leram há mais de 30 dias
        velhos = [a for a in disponiveis if a < ultimos[0] and a not in alvo and _dias(lidos.get(str(a)), disponiveis[a]["atualizado"]) > 30]
        alvo += sorted(velhos, key=lambda a: lidos.get(str(a)) or "")[:1]
    if not alvo:
        print("Contratos à lupa: sem alterações.")
        return False
    estado = Estado()
    recentes, ligacoes, alteracoes = Recentes(), Ligacoes(), None
    natal_antes = contratos_natal.ler_guardado(PASTA) or {}
    natal = contratos_natal.Natal(natal_antes, (*ultimos, mais_novo))
    if mudou:
        # Se o ficheiro das alterações falhar, o resto segue e fica a versão anterior
        try:
            # As que se publicaram depois do ficheiro já foram lidas no Portal BASE (contratos_alteracoes_base.py)
            alteracoes = Alteracoes(contratos_alteracoes_base.juntar_ao_ficheiro(PASTA, contratos_alteracoes.ler(cliente, pasta_alteracoes)))
            alteracoes.conhecidos(PASTA)
        except Exception as e:  # noqa: BLE001
            print(f"  alterações a contratos: {str(e)[:160]}")
    for ano in sorted({*alvo, *([mais_novo] if mudou else [])}, reverse=True):
        da_janela = mudou and (ano in ultimos or ano > ultimo)
        with tempfile.TemporaryDirectory() as tmp:
            destino = (pasta / f"{ano}.zip") if pasta else Path(tmp) / f"{ano}.zip"
            if not destino.exists():
                destino.write_bytes(cliente.obter(disponiveis[ano]["url"], tamanho_maximo=TAMANHO_ZIP).conteudo or b"")
            resumo, quantos = ler_ano(destino, ano, tuple(x for x in (recentes, ligacoes, natal, alteracoes) if x), estado if da_janela else None)
        if ano <= ultimo and quantos < 1000:
            raise ValueError(f"contratos de {ano}: só {quantos}")
        if resumo:
            feito_ano = (disponiveis[ano]["atualizado"] or "")[:10]
            anos[ano] = {**resumo, **({"ate": (date.fromisoformat(feito_ano) - timedelta(days=1)).isoformat()} if feito_ano else {})}
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    base = {"fonte": "IMPIC, Portal BASE (dados.gov.pt)", "url": PAGINA, "atualizado": agora}
    comum = {k: antigo.get(k) for k in ("publicados_ate", "ficheiro_ate", "abertos", "fluxos_ate")}
    if mudou:
        # O dia em que o ficheiro foi feito pode lá estar a meio: esse lê-se no portal
        feito = (disponiveis[mais_novo]["atualizado"] or "")[:10]
        ficheiro_ate = min(recentes.ultimo, (date.fromisoformat(feito) - timedelta(days=1)).isoformat()) if feito else recentes.ultimo
        comum = {"publicados_ate": ficheiro_ate, "ficheiro_ate": ficheiro_ate}
        contratos_historico.fechar(PASTA, ultimos[0])
        estado.gravar(PASTA, {a: ficheiro_ate for a in (*ultimos, mais_novo)}, [*ultimos, mais_novo])
        do_portal = (natal_antes.get("ate") or "") > ficheiro_ate
        natal.juntar_guardados(natal_antes, ficheiro_ate)
        _gravar(PASTA / "natal.json", {**base, "ate": natal_antes["ate"] if do_portal else ficheiro_ate, "ficheiro_ate": ficheiro_ate,
                                       "base_vistos": natal_antes.get("base_vistos") or [], **natal.resumo()})
        # Os dias que o ficheiro ainda não tem, já lidos no Portal BASE (contratos_base.py), ficam
        guardado = json.loads(RECENTES.read_text(encoding="utf-8")) if RECENTES.exists() else {}
        recentes.juntar_guardados(guardado, depois_de=ficheiro_ate, antes_do_ano=ultimos[0])
        _gravar(RECENTES, {**base, "ficheiro_ate": ficheiro_ate, **({"base_lido": guardado["base_lido"]} if guardado.get("base_lido") else {}),
                           "faltam": {d: q for d, q in (guardado.get("faltam") or {}).items() if d > ficheiro_ate}, **recentes.resumo()})
        try:
            contratos_anuncios.recolher(cliente, PASTA, base, ligacoes, pasta_anuncios)
        except Exception as e:  # noqa: BLE001
            print(f"  concursos: {str(e)[:160]}")
        if alteracoes:
            try:
                _alteracoes_dos_antigos(alteracoes, cliente, disponiveis, pasta)
            except Exception as e:  # noqa: BLE001
                print(f"  contratos antigos com alterações: {str(e)[:160]}")
            registos = contratos_alteracoes_base._ler(PASTA / contratos_alteracoes_base.SAIDA)
            contratos_alteracoes.gravar(alteracoes, PASTA, {**base, **({"preco_ate": registos["completo_ate"]} if registos else {})}, registos.get("ficheiro_ate") or "9999")
    _gravar(SAIDA, {**base, **comum, "recursos": dict(sorted((lidos | {str(a): disponiveis[a]["atualizado"] for a in {*alvo, *ultimos} if a <= ultimo}).items())), "anos": [anos[a] for a in sorted(anos)], "janela": antigo.get("janela")})
    if mudou:
        analisar(PASTA)
    print(f"Contratos à lupa: lidos os ficheiros de {len(alvo)} anos.")
    return True


def _ano_do_ficheiro(c: dict) -> int:
    """O ano do ficheiro em que o IMPIC põe o contrato: o da assinatura e, sem ela, o da publicação."""
    return int((c.get("dataCelebracaoContrato") or c["dataPublicacao"])[:4])


def analisar(pasta: Path | None = None, forcar: bool = False) -> bool:
    """Toda a análise dos três últimos anos, a partir dos contratos guardados um a um (contratos_estado.py) e dos que se publicaram depois,
    lidos no Portal BASE (contratos_totais.Novos). Corre todos os dias: o resultado é o que daria um ficheiro com todos esses contratos."""
    from . import contratos_fundo
    from .contratos_totais import MINIMO, Novos, ano_de, contrato as de_linha, ler
    from .parlamento import _gravar

    pasta = pasta or PASTA
    d, guardados = ler(pasta / SAIDA.name), contratos_estado.anos_guardados(pasta)
    if not d or not guardados:
        return False
    anos = {a["ano"]: a for a in d["anos"]}
    ficheiro_ate = d.get("ficheiro_ate") or d["publicados_ate"]
    novos = Novos.abrir(pasta, ficheiro_ate)
    ate = novos.analise_ate()
    abertos = sum(not c.get("porAbrir") for v in novos.fichas.values() for c in v.values())  # os que já têm tudo o que se pode saber
    # Dos dias que já se contaram mas de que faltam pormenores, sabe-se quem contratou quem: chega para os maiores de cada ano
    fluxos_ate = max(ate, novos.ate())
    if not forcar and [ate, abertos, fluxos_ate] == [d["publicados_ate"], d.get("abertos"), d.get("fluxos_ate")]:
        print("Contratos à lupa: sem contratos novos.")
        return False
    # Em janeiro, o ano novo só entra nas contas quando chega aos mil contratos
    depois = [c for dia, v in sorted(novos.fichas.items()) if dia <= ate for c in v.values()]
    quantos = Counter(_ano_do_ficheiro(c) for c in depois)
    for a in guardados:
        if a not in anos:
            quantos[a] += sum(1 for _ in contratos_estado.ler(pasta, [a]))
    ultimo = max(a for a in {*guardados, *quantos} if (a in anos and a in guardados) or quantos[a] >= MINIMO)
    janela = list(range(ultimo - JANELA + 1, ultimo + 1))
    contas, linhas, nomes, vistos, regiao = {a: Ano(a) for a in janela}, [], {}, set(), {}
    for ano, _, c in contratos_estado.ler(pasta, janela):
        contas[ano].juntar(c)
        vistos.add(c["idcontrato"])
        if x := linha(c, nomes):
            linhas.append(x)
            regiao[x[ENT]] = c["adjudicante"][0]["NUTsCod"]
    for c in depois:
        ano = _ano_do_ficheiro(c)
        if ano not in contas or c["idcontrato"] in vistos or not c["adjudicante"]:
            continue
        # O portal não diz a região da entidade, e os Açores e a Madeira têm limites próprios: é a dos contratos anteriores dela
        e = c["adjudicante"][0]
        c = {**c, "adjudicante": [{**e, "NUTsCod": regiao.get(chave(e)) or e.get("NUTsCod") or ""}]}
        contas[ano].juntar(c)
        if x := linha(c, nomes):
            linhas.append(x)
    for dia, v in sorted(novos.dias.items()):
        for r in v.values() if ate < dia <= fluxos_ate else []:
            if ano_de(r) in contas and r[0] not in vistos:
                contas[ano_de(r)].juntar_par(de_linha(r))
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    base = {"fonte": d["fonte"], "url": d["url"], "atualizado": agora}
    s = sinais(linhas, ultimo)
    contratos_historico.fechar(pasta, janela[0])
    _gravar(pasta / ENTIDADES.name, {**base, "entidades": dict(sorted(s["entidades"].items()))})
    _gravar(pasta / EMPRESAS.name, {**base, "empresas": dict(sorted(s["empresas"].items()))})
    _gravar(pasta / REDE.name, {**base, **s["rede"]})
    anos |= {a: x.resumo() for a, x in contas.items()}
    _gravar(pasta / SAIDA.name, {**base, "publicados_ate": ate, "ficheiro_ate": ficheiro_ate, "abertos": abertos, "fluxos_ate": fluxos_ate, "recursos": d["recursos"], "anos": [anos[a] for a in sorted(anos)], "janela": s["janela"]})
    contratos_fundo.gravar(pasta, linhas, s, nomes, base)
    print(f"Contratos à lupa: análise de {len(linhas)} contratos de {janela[0]} a {ultimo}, publicados até {ate}.")
    return True
