"""Os totais de cada ano em dia: o ficheiro do IMPIC mais os contratos publicados depois dele, lidos no Portal BASE.

O IMPIC publica um ficheiro por ano de assinatura, cerca de uma vez por semana. Entre um e o seguinte, os totais do ano ficavam parados.
contratos.py guarda aqui as contas do último ficheiro (totais-ficheiro.json) e contratos_base.py os contratos publicados depois dele
(novos.json); `completar` junta as duas partes e escreve os anos em contratos.json, cada um com o último dia incluído («ate»).

As duas partes passam pela mesma classe, `Totais`: o resultado é o que daria um ficheiro com todos esses contratos. Quando chega um ficheiro
novo, os contratos que ele já tem saem de novos.json.

As listas das entidades e das empresas com mais valor precisam das contas de todas, e não só das quinze primeiras. O ficheiro guardado tem
as que passam de um décimo do valor da 15.ª; das outras sabe-se que ficam abaixo desse corte. Se uma delas puder ter entrado nas quinze
primeiras, a lista não é certa: fica a do ficheiro, com a data dele em «topo_ate».

Os contratos novos guardam-se por dia de publicação, em dia-<data>.json, e novos.json só diz até onde se leu e o que falta. Cada dia tem os
mesmos contratos de duas maneiras: «totais», para estas contas, e «fichas», com o que a análise precisa (o formato de contratos_estado.py).

Não há nomes de pessoas singulares. Em «totais», cada contrato é [número no BASE, publicação, assinatura, valor, procedimento, tipos, NIF e nome
da entidade, vencedores (-1 pessoa singular, -3 fornecedor de outro país sem forma jurídica no nome, ou [NIF, nome, 1 se for de outro país]),
divisão do CPV, objeto (só nos maiores)].
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

from .contratos import MUNICIPIO, SAIDA as CONTRATOS, TOPO, _limpo, _lista, _nif_portugues, _num, _sem_acentos, fornecedor, nome_certo, sem_html

FICHEIRO = "totais-ficheiro.json"
NOVOS = "novos.json"
MINIMO = 1000  # um ano só aparece no site a partir de mil contratos
GRANDE = 3_000_000
MAIORES = 40
EURO = ("n", "valor")
COM_AJUSTE = ("n", "valor", "ajuste_n", "ajuste_valor")


def _somar(c: Counter, valor: float, ajuste: bool = False) -> None:
    c["n"] += 1
    c["valor"] += valor
    if ajuste:
        c["ajuste_n"] += 1
        c["ajuste_valor"] += valor


def _conta(c: Counter, campos=EURO, casas: int = 2) -> list:
    return [round(c[k], casas) if "valor" in k else c[k] for k in campos]


class Totais:
    """As contas de um ano, contrato a contrato."""

    def __init__(self, ano: int):
        self.ano = ano
        self.ultimo = ""  # o último dia de publicação
        self.total, self.singulares, self.estrangeiros = Counter(), Counter(), Counter()
        self.procedimentos: dict[str, Counter] = defaultdict(Counter)
        self.tipos: dict[str, Counter] = defaultdict(Counter)
        self.cpv: dict[str, Counter] = defaultdict(Counter)
        self.entidades: dict[str, Counter] = defaultdict(Counter)
        self.empresas: dict[str, Counter] = defaultdict(Counter)
        self.municipios: dict[str, Counter] = defaultdict(Counter)
        self.nomes_ent: dict[str, Counter] = defaultdict(Counter)
        self.nomes_emp: dict[str, Counter] = defaultdict(Counter)
        self.nomes_mun: dict[str, Counter] = defaultdict(Counter)
        self.maiores: list[tuple[float, dict]] = []
        # Só quando se parte de um ficheiro guardado: o valor a que as entidades e as empresas que ficaram de fora não chegam
        self.corte: dict[str, float] = {}
        self.tetos: dict[str, dict[str, float]] = {}
        self.guardadas: dict[str, set[str]] = {}

    def juntar(self, c: dict) -> None:
        valor = _num(c.get("precoContratual"))
        proc = (c.get("tipoprocedimento") or "Sem indicação").strip()
        ajuste = "ajuste direto" in proc.lower()
        _somar(self.total, valor, ajuste)
        _somar(self.procedimentos[proc], valor)
        tipos = _lista(c.get("tipoContrato")) or ["Sem indicação"]
        for t in tipos:
            _somar(self.tipos[t.strip()], valor / len(tipos))
        for x in _lista(c.get("CPV"))[:1]:
            divisao = (x.get("cpvID") or "")[:2]
            if divisao.isdigit():
                _somar(self.cpv[divisao], valor)
        adj = _lista(c.get("adjudicante"))
        for e in adj[:1]:
            nif = re.sub(r"\D", "", e.get("nifEntContrato") or "") or (e.get("descEntContrato") or "").strip()
            nome = _limpo(e.get("descEntContrato"))
            _somar(self.entidades[nif], valor, ajuste)
            self.nomes_ent[nif][nome] += 1
            m = MUNICIPIO.match(nome)
            if m:
                # Um município por NIF (há dois concelhos chamados Lagoa e dois chamados Calheta): o
                # nome sem acentos e a região (NUTS II) servem para o encontrar no site
                self.nomes_mun[nif][(_sem_acentos(m.group(1)).strip(), (e.get("NUTsCod") or "")[:4])] += 1
                _somar(self.municipios[nif], valor, ajuste)
        vencedores = _lista(c.get("adjudicatarios"))
        quais = []
        for e in vencedores:
            nif = _nif_portugues(e.get("nifEntContrato"))
            parte = valor / max(1, len(vencedores))
            quem = fornecedor(e)
            if quem != "empresa":
                _somar(self.estrangeiros if quem == "estrangeiro" else self.singulares, parte)
                quais.append(-3 if quem == "estrangeiro" else -1)
                continue
            chave = nif or re.sub(r"\s+", " ", sem_html(e.get("descEntContrato"))).strip()
            nome = _limpo(e.get("descEntContrato"))
            _somar(self.empresas[chave], parte)
            self.nomes_emp[chave][nome] += 1
            quais.append(nome)
        if valor > 0 and (len(self.maiores) < MAIORES or valor > self.maiores[-1][0]):
            self.maiores.append((valor, {
                "id": str(c.get("idcontrato") or ""),
                "objeto": re.sub(r"\s+", " ", sem_html(c.get("objectoContrato"))).strip()[:200],
                "entidade": _limpo(adj[0].get("descEntContrato") if adj else ""),
                "adjudicatarios": [n for n in quais if isinstance(n, str) and n],
                "outros_adjudicatarios": quais.count(-1),
                "de_outro_pais": quais.count(-3),
                "valor": round(valor, 2),
                "procedimento": proc,
                "data": c.get("dataCelebracaoContrato") or c.get("dataPublicacao") or None,
            }))
            self.maiores.sort(key=lambda x: -x[0])
            del self.maiores[MAIORES:]

    def _ordem(self, tabela: dict[str, Counter]) -> list[tuple[str, Counter]]:
        return sorted(tabela.items(), key=lambda kv: -kv[1]["valor"])

    def resumo(self) -> dict:
        def topo(tabela, nomes, campos):
            return [{"nif": k if k.isdigit() else None, "nome": nomes[k].most_common(1)[0][0], **dict(zip(campos, _conta(c, campos)))} for k, c in self._ordem(tabela)[:TOPO]]

        soma = lambda t, campos=EURO: [{"nome": k, **dict(zip(campos, _conta(c, campos)))} for k, c in self._ordem(t)]  # noqa: E731
        municipios = []
        for k, c in self._ordem(self.municipios):
            nome, nuts = self.nomes_mun[k].most_common(1)[0][0]
            municipios.append({"nome": nome, "nuts": nuts, **dict(zip(COM_AJUSTE, _conta(c, COM_AJUSTE)))})
        vistos, maiores = set(), []
        for _, m in self.maiores:
            if m["id"] not in vistos:
                vistos.add(m["id"])
                maiores.append(m)
        return {
            "ano": self.ano, **dict(zip(COM_AJUSTE, _conta(self.total, COM_AJUSTE))),
            "procedimentos": soma(self.procedimentos), "tipos": soma(self.tipos),
            "entidades": topo(self.entidades, self.nomes_ent, COM_AJUSTE), "empresas": topo(self.empresas, self.nomes_emp, EURO),
            "outros_adjudicatarios": dict(zip(EURO, _conta(self.singulares))), "de_outro_pais": dict(zip(EURO, _conta(self.estrangeiros))),
            "municipios": municipios, "maiores": maiores[:15],
            "cpv": {k: [c["n"], round(c["valor"])] for k, c in self._ordem(self.cpv)},
        }

    def guardar(self) -> dict:
        """O que é preciso para continuar as contas mais tarde (ver `de`). Com seis casas: um contrato com três vencedores divide-se em terços."""
        def tabela(t: dict[str, Counter], nomes: dict[str, Counter], campos) -> tuple[dict, float]:
            ordem = self._ordem(t)
            minimo = ordem[TOPO - 1][1]["valor"] / 10 if len(ordem) >= TOPO else 0
            fora = [c["valor"] for _, c in ordem if c["valor"] < minimo]
            return {k: [nomes[k].most_common(1)[0][0], *_conta(c, campos, 6)] for k, c in ordem if c["valor"] >= minimo}, round(max(fora, default=0), 2)

        entidades, ce = tabela(self.entidades, self.nomes_ent, COM_AJUSTE)
        empresas, cm = tabela(self.empresas, self.nomes_emp, EURO)
        simples = lambda t: {k: _conta(c, EURO, 6) for k, c in self._ordem(t)}  # noqa: E731
        return {
            "total": _conta(self.total, COM_AJUSTE, 6), "singulares": _conta(self.singulares, EURO, 6), "estrangeiros": _conta(self.estrangeiros, EURO, 6),
            "procedimentos": simples(self.procedimentos), "tipos": simples(self.tipos), "cpv": simples(self.cpv),
            "municipios": {k: [*self.nomes_mun[k].most_common(1)[0][0], *_conta(c, COM_AJUSTE, 6)] for k, c in self._ordem(self.municipios)},
            "entidades": entidades, "empresas": empresas, "corte": {"entidades": ce, "empresas": cm}, "maiores": [m for _, m in self.maiores],
        }

    @classmethod
    def de(cls, ano: int, g: dict) -> "Totais":
        t = cls(ano)
        conta = lambda v, campos=EURO: Counter(dict(zip(campos, v)))  # noqa: E731
        t.total, t.singulares, t.estrangeiros = conta(g["total"], COM_AJUSTE), conta(g["singulares"]), conta(g["estrangeiros"])
        for campo in ("procedimentos", "tipos", "cpv"):
            getattr(t, campo).update({k: conta(v) for k, v in g[campo].items()})
        for k, (nome, nuts, *v) in g["municipios"].items():
            t.municipios[k] = conta(v, COM_AJUSTE)
            t.nomes_mun[k][(nome, nuts)] = v[0]
        for campo, nomes, campos in (("entidades", t.nomes_ent, COM_AJUSTE), ("empresas", t.nomes_emp, EURO)):
            for k, (nome, *v) in g[campo].items():
                getattr(t, campo)[k] = conta(v, campos)
                nomes[k][nome] = v[0]
        t.maiores = [(m["valor"], m) for m in g["maiores"]]
        t.corte, t.tetos = g["corte"], g.get("tetos") or {}
        t.guardadas = {k: set(g[k]) for k in ("entidades", "empresas")}
        return t

    def incertas(self, campo: str) -> list[str]:
        """As que não estavam guardadas, tiveram contratos novos e podem ter chegado às quinze primeiras."""
        tabela, antes = getattr(self, campo), self.guardadas.get(campo)
        ordem = self._ordem(tabela)
        if antes is None or len(ordem) < TOPO:
            return []
        minimo = sorted((tabela[k]["valor"] for k in antes), reverse=True)[TOPO - 1] if len(antes) >= TOPO else 0
        teto = lambda k: (self.tetos.get(campo) or {}).get(k, self.corte.get(campo, 0))  # noqa: E731
        return [k for k, c in ordem if k not in antes and c["valor"] + teto(k) >= minimo and teto(k) > 0]


# ---- Os contratos publicados depois do ficheiro ----

def linha(c: dict) -> list:
    """O que se guarda de um contrato novo, sem nomes de pessoas singulares."""
    adj = (_lista(c.get("adjudicante")) or [{}])[0]
    venc = []
    for e in _lista(c.get("adjudicatarios")):
        quem = fornecedor(e)
        fora = (e.get("codPaisEntContrato") or "PRT") != "PRT"
        venc.append([(e.get("nifEntContrato") or "").strip(), _limpo(e.get("descEntContrato")), *([1] if fora else [])] if quem == "empresa" else -3 if quem == "estrangeiro" else -1)
    valor = _num(c.get("precoContratual"))
    com_objeto = valor >= GRANDE and not any(isinstance(x, int) for x in venc)
    return [str(c.get("idcontrato") or ""), (c.get("dataPublicacao") or "")[:10], (c.get("dataCelebracaoContrato") or "")[:10], valor, (c.get("tipoprocedimento") or "").strip(),
            _lista(c.get("tipoContrato")), (adj.get("nifEntContrato") or "").strip(), _limpo(adj.get("descEntContrato")), venc,
            ((_lista(c.get("CPV")) or [{}])[0].get("cpvID") or "")[:2], re.sub(r"\s+", " ", sem_html(c.get("objectoContrato"))).strip()[:200] if com_objeto else ""]


def contrato(r: list) -> dict:
    """O contrário de `linha`: o contrato com os nomes dos campos do ficheiro."""
    venc = [{"nifEntContrato": "-", "descEntContrato": "", **({"codPaisEntContrato": "ZZZ"} if x == -3 else {})} if isinstance(x, int)
            else {"nifEntContrato": x[0], "descEntContrato": nome_certo(x[0], x[1]), **({"codPaisEntContrato": "ZZZ"} if len(x) > 2 else {})} for x in r[8]]
    return {"idcontrato": r[0], "dataPublicacao": r[1], "dataCelebracaoContrato": r[2], "precoContratual": r[3], "tipoprocedimento": r[4], "tipoContrato": r[5],
            "adjudicante": [{"nifEntContrato": r[6], "descEntContrato": nome_certo(r[6], r[7])}] if r[6] or r[7] else [], "adjudicatarios": venc, "CPV": [{"cpvID": r[9]}] if r[9] else [], "objectoContrato": r[10]}


def ano_de(r: list) -> int:
    """O ano do ficheiro em que o IMPIC põe o contrato: o da assinatura e, sem ela, o da publicação."""
    return int((r[2] or r[1])[:4])


DIA = "dia-"


class Novos:
    """data/contratos/novos.json e dia-*.json: os contratos publicados depois de `depois_de`, o último dia do ficheiro."""

    def __init__(self, d: dict | None, depois_de: str):
        self.depois_de = depois_de
        self.dias: dict[str, dict[str, list]] = defaultdict(dict)
        self.fichas: dict[str, dict[str, dict]] = defaultdict(dict)
        for r in (d or {}).get("contratos") or []:
            if r[1] > depois_de:
                self.dias[r[1]][r[0]] = r
        self.faltam: dict[str, int] = {k: v for k, v in ((d or {}).get("faltam") or {}).items() if k > depois_de}
        self.vistos: set[str] = {k for k in (d or {}).get("vistos") or [] if k > depois_de}

    @classmethod
    def abrir(cls, pasta: Path, depois_de: str) -> Novos:
        from .contratos_estado import contrato as da_ficha

        n = cls(ler(pasta / NOVOS), depois_de)
        for f in sorted(pasta.glob(f"{DIA}20*.json")):
            dia = f.name[len(DIA):-5]
            if dia > depois_de:
                d = ler(f)
                n.dias[dia] |= {r[0]: r for r in d["totais"]}
                n.fichas[dia] = {r[0]: da_ficha(r, d["nomes"], d["textos"]) for r in d["fichas"]}
        return n

    def gravar(self, pasta: Path) -> None:
        from .contratos_estado import Tabelas, compactar
        from .parlamento import _gravar

        _gravar(pasta / NOVOS, {k: v for k, v in self.resumo().items() if k != "contratos"})
        for dia, rs in self.dias.items():
            t = Tabelas()
            fichas = [compactar(c, t) for _, c in sorted((self.fichas.get(dia) or {}).items())]
            d, f = {"dia": dia, "totais": [r for _, r in sorted(rs.items())], "fichas": fichas, "nomes": t.nomes, "textos": t.textos}, pasta / f"{DIA}{dia}.json"
            if rs and d != ler(f):
                _gravar(f, d)
        for f in pasta.glob(f"{DIA}20*.json"):
            if f.name[len(DIA):-5] not in self.dias:
                f.unlink()

    def juntar(self, dia: str, c: dict) -> None:
        r = linha(c)
        r[1] = dia
        self.dias[dia][r[0]] = r
        if "fundamentacao" in c:
            self.fichas[dia][r[0]] = {**c, "dataPublicacao": dia}

    def analise_ate(self) -> str:
        """O último dia, sem falhas para trás, em que se tem de todos os contratos o que a análise precisa."""
        d, fim = date.fromisoformat(self.depois_de), self.ate()
        while (seguinte := (d + timedelta(days=1)).isoformat()) <= fim and set(self.dias.get(seguinte) or {}) <= set(self.fichas.get(seguinte) or {}):
            d += timedelta(days=1)
        return d.isoformat()

    def incompletos(self) -> list[str]:
        """Os dias com contratos de que só se têm os totais, do mais antigo para o mais recente: a análise só avança com os dias seguidos."""
        return [d for d in sorted(self.dias) if set(self.dias[d]) - set(self.fichas.get(d) or {})]

    def por_abrir(self) -> list[tuple[str, str]]:
        """Os concursos e as consultas prévias de que ainda não se sabe quem concorreu, do mais recente para o mais antigo."""
        return [(d, i) for d in sorted(self.fichas, reverse=True) for i, c in sorted(self.fichas[d].items(), reverse=True) if c.get("porAbrir")]

    def por_ler(self, hoje: str) -> list[str]:
        """Os dias que ainda não se leram até ao fim, do mais antigo para o mais recente. O próprio dia e a véspera confirmam-se sempre."""
        d, r = date.fromisoformat(self.depois_de) + timedelta(days=1), []
        ontem = (date.fromisoformat(hoje) - timedelta(days=1)).isoformat()
        while (dia := d.isoformat()) <= hoje:
            if dia not in self.vistos or self.faltam.get(dia) or dia >= ontem:
                r.append(dia)
            d += timedelta(days=1)
        return r

    def ate(self) -> str:
        """O último dia sem falhas para trás."""
        d = date.fromisoformat(self.depois_de)
        while (seguinte := (d + timedelta(days=1)).isoformat()) in self.vistos and not self.faltam.get(seguinte):
            d += timedelta(days=1)
        return d.isoformat()

    def resumo(self) -> dict:
        return {"depois_de": self.depois_de, "ate": self.ate(), "faltam": dict(sorted((k, v) for k, v in self.faltam.items() if v)), "vistos": sorted(self.vistos),
                "contratos": [r for _, v in sorted(self.dias.items()) for _, r in sorted(v.items())]}


def ler(caminho: Path) -> dict | None:
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else None


def guardar_ficheiro(pasta: Path, anos: dict[int, dict], ultimo: int) -> None:
    """As contas do último ficheiro de cada ano, com o último dia que tem inteiro («ate»). O «ate» de todos é o dos dois últimos anos: é a partir
    daí que se leem os contratos novos no portal."""
    from .parlamento import _gravar

    todos = {int(k): dict(v) for k, v in ((ler(pasta / FICHEIRO) or {}).get("anos") or {}).items()} | {k: dict(v) for k, v in anos.items()}
    dois = [v for k, v in todos.items() if k >= ultimo - 1]
    # O ficheiro do ano anterior pode não ter nenhum contrato publicado no último dia: se saiu no mesmo dia do outro, vai até onde ele vai
    for v in dois:
        v["ate"] = max(x["ate"] for x in dois if x["ficheiro"][:10] == v["ficheiro"][:10])
    _gravar(pasta / FICHEIRO, {"ate": min(v["ate"] for v in dois), "anos": {str(k): todos[k] for k in sorted(todos)}})


def _tardios(f: dict, linhas: list[list]) -> bool:
    """Os ficheiros dos anos antigos só se voltam a ler de mês a mês. Os contratos desses anos que se publicaram depois guardam-se com as contas
    do ano, porque os dias lidos no portal apagam-se quando chega o ficheiro do ano corrente. Devolve se alguma coisa mudou."""
    dois, mudou = sorted(int(a) for a in f["anos"])[-2:], False
    for a, g in f["anos"].items():
        if int(a) in dois:
            continue
        antes = g.get("tardios") or []
        agora = {r[0]: r for r in [*antes, *(r for r in linhas if ano_de(r) == int(a))] if r[1] > g["ate"]}
        novos = [agora[k] for k in sorted(agora)]
        if novos != antes:
            mudou = True
            g["tardios"] = novos
    return mudou


def ajustar(g: dict, ano: int, sai: dict | None, entra: dict | None) -> None:
    """Acerta as contas guardadas de um ano quando um contrato muda (sai um e entra outro), é anulado (só sai) ou aparece (só entra). É só a
    diferença: as entidades e as empresas que não estão nas contas ficam por somar, e sobe o valor a que se sabe que elas não chegam."""
    a, b = Totais(ano), Totais(ano)
    for t, c in ((a, sai), (b, entra)):
        if c:
            t.juntar(c)
    soma = lambda velho, x, y, campos: [round(v + y[k] - x[k], 6) if "valor" in k else v + y[k] - x[k] for v, k in zip(velho, campos)]  # noqa: E731
    g["total"] = soma(g["total"], a.total, b.total, COM_AJUSTE)
    g["singulares"], g["estrangeiros"] = soma(g["singulares"], a.singulares, b.singulares, EURO), soma(g["estrangeiros"], a.estrangeiros, b.estrangeiros, EURO)

    def tabela(campo: str, campos, rotulo) -> None:
        x, y = getattr(a, campo), getattr(b, campo)
        for k in {*x, *y}:
            velho = g[campo].get(k)
            if velho is None and campo in ("entidades", "empresas") and g["corte"].get(campo):
                g["corte"][campo] = round(g["corte"][campo] + max(0.0, y[k]["valor"] - x[k]["valor"]), 2)
                continue
            antes = rotulo(k, y if k in y else x) if velho is None else velho[: len(velho) - len(campos)]
            novo = soma(velho[-len(campos):] if velho else [0] * len(campos), x[k], y[k], campos)
            if novo[0] > 0:
                g[campo][k] = [*antes, *novo]
            else:
                g[campo].pop(k, None)

    for campo in ("procedimentos", "tipos", "cpv"):
        tabela(campo, EURO, lambda k, _: [])
    nome = lambda nomes: lambda k, _: [(getattr(b, nomes)[k] or getattr(a, nomes)[k]).most_common(1)[0][0]]  # noqa: E731
    tabela("municipios", COM_AJUSTE, lambda k, _: [*(b.nomes_mun[k] or a.nomes_mun[k]).most_common(1)[0][0]])
    tabela("entidades", COM_AJUSTE, nome("nomes_ent"))
    tabela("empresas", EURO, nome("nomes_emp"))
    ident = str((sai or entra or {}).get("idcontrato") or "")
    fica = [m for m in g["maiores"] if m["id"] != ident]
    tinha = next((m for m in g["maiores"] if m["id"] == ident), None)
    for _, m in b.maiores:
        # O texto do contrato que já lá estava é o do ficheiro, mais completo
        fica.append({**m, **{k: tinha[k] for k in ("objeto", "entidade", "adjudicatarios", "outros_adjudicatarios", "de_outro_pais")}} if tinha else m)
    menor = min((m["valor"] for m in g["maiores"]), default=0)
    g["maiores"] = sorted((m for m in fica if m["id"] != ident or m["valor"] >= menor or len(fica) < MAIORES), key=lambda m: -m["valor"])[:MAIORES]


def completar(pasta: Path | None = None) -> bool:
    """Escreve em contratos.json cada ano do último ficheiro com os contratos publicados depois dele."""
    from .parlamento import _gravar

    pasta = pasta or CONTRATOS.parent
    destino, f = pasta / CONTRATOS.name, ler(pasta / FICHEIRO)
    d = ler(destino)
    if not d or not f:
        return False
    novos = Novos.abrir(pasta, f["ate"])
    ate = novos.ate()
    linhas = [r for dia, v in novos.dias.items() if dia <= ate for r in v.values()]
    if _tardios(f, linhas):
        _gravar(pasta / FICHEIRO, f)
    por_ano = {a["ano"]: a for a in d["anos"]}
    anos = sorted({int(a) for a in f["anos"]} | {ano_de(r) for r in linhas if ano_de(r) > max(int(a) for a in f["anos"])})
    for ano in anos:
        g = f["anos"].get(str(ano))
        t = Totais.de(ano, g) if g else Totais(ano)
        do_portal = {r[0]: r for r in [*((g or {}).get("tardios") or []), *linhas] if ano_de(r) == ano and r[1] > (g or f)["ate"]}
        for r in do_portal.values():
            t.juntar(contrato(r))
        if t.total["n"] < MINIMO:
            continue
        # Um ficheiro anterior ao dos dois últimos anos deixa dias por saber entre ele e o primeiro dia lido no portal
        resumo = {**t.resumo(), "ate": max(ate, (g or f)["ate"]) if not g or g["ate"] >= f["ate"] else g["ate"]}
        duvidas = t.incertas("entidades") + t.incertas("empresas") if g else []
        if duvidas:
            do_ficheiro = Totais.de(ano, g).resumo()
            resumo.update({"entidades": do_ficheiro["entidades"], "empresas": do_ficheiro["empresas"], "topo_ate": g["ate"]})
            print(f"Contratos {ano}: as listas dos maiores ficam com a data do ficheiro ({len(duvidas)} por confirmar).")
        por_ano[ano] = resumo
    novo = {**d, "ate": max(ate, f["ate"]), "anos": [por_ano[a] for a in sorted(por_ano)]}
    if novo == d:
        return False
    _gravar(destino, novo)
    for ano in anos[-2:]:
        if ano in por_ano:
            print(f"Contratos {ano}: {por_ano[ano]['n']} contratos assinados no ano e publicados até {ate}, {por_ano[ano]['valor'] / 1e9:.2f} mil milhões de euros.")
    return True
