"""Os contratos públicos mais recentes no Portal BASE: todos os que foram publicados nos últimos dez dias e, de cada concelho, os
últimos que lá têm o local de execução e os últimos da câmara municipal. Lê-se junto com contratos_lupa.py, na mesma passagem pelos
ficheiros dos três últimos anos. O ficheiro do IMPIC só muda cerca de duas vezes por semana: os dias que lhe faltam vêm do próprio
Portal BASE (contratos_base.py) e juntam-se aqui.

As pessoas singulares nunca aparecem pelo nome. Quando o contrato é com uma, o texto do objeto também não sai (há entidades que lá
escrevem o nome da pessoa): fica a descrição do código CPV.

Saída: data/contratos/recentes.json, com os nomes e os locais em listas à parte, para o ficheiro ser leve. Cada contrato é
[número no BASE, publicação, celebração, entidade, empresa (-1 pessoa singular, -2 vários, -3 de outro país), valor, procedimento, objeto, locais, CPV].
"""

from __future__ import annotations

import heapq
import re
from collections import Counter, defaultdict
from datetime import date, timedelta

from .contratos import MUNICIPIO, nome_certo

DIAS = 10
POR_LOCAL = 25
MAX_LOCAIS = 8


def locais(c: dict) -> list[str]:
    """«Portugal, Lisboa, Loures» → «Lisboa|Loures». Sem concelho (só o país ou o distrito) não conta."""
    v = c.get("localExecucao")
    fora = []
    for x in v if isinstance(v, list) else [v]:
        p = [y.strip() for y in str(x or "").split(",")]
        if len(p) == 3 and p[0] == "Portugal" and p[2] and f"{p[1]}|{p[2]}" not in fora:
            fora.append(f"{p[1]}|{p[2]}")
    return fora


def registo(c: dict) -> tuple | None:
    """O que o site guarda de um contrato: sem nomes de pessoas singulares e, nesses contratos, sem o texto do objeto."""
    from .contratos_lupa import _coletiva, _lista, _nome, _num, chave, grupo, nif_valido

    pub, ident, adj = (c.get("dataPublicacao") or "")[:10], str(c.get("idcontrato") or ""), _lista(c.get("adjudicante"))
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", pub) or not ident or not adj:
        return None
    onde = locais(c)
    if len(onde) > MAX_LOCAIS:
        onde = []
    venc = _lista(c.get("adjudicatarios"))
    cpv = (_lista(c.get("CPV")) or [{}])[0]
    # Quem não é, com certeza, uma empresa fica sem nome: -1 pessoa singular (o BASE esconde-lhe o NIF), -3 fornecedor de outro país
    semnome = [x for x in venc if not _coletiva(x.get("nifEntContrato") if nif_valido(x.get("nifEntContrato")) else "", x.get("descEntContrato") or "")]
    empresa = (-1 if any((x.get("codPaisEntContrato") or "PRT") == "PRT" for x in semnome) else -3) if semnome else -2 if len(venc) != 1 else (chave(venc[0]), _nome(venc[0].get("descEntContrato")))
    objeto = _nome(cpv.get("cpvdescricao")) if semnome else _nome(c.get("objectoContrato")) or _nome(cpv.get("cpvdescricao"))
    return (pub, ident, (c.get("dataCelebracaoContrato") or "")[:10], (chave(adj[0]), _nome(adj[0].get("descEntContrato"))), empresa,
            round(_num(c.get("precoContratual"))), grupo(c.get("tipoprocedimento") or ""), objeto if len(objeto) <= 120 else objeto[:119].rstrip() + "…", onde, (cpv.get("cpvID") or "")[:2])


def _camara(entidade: tuple[str, str]) -> str | None:
    """O NIF da entidade, quando é uma câmara municipal: há contratos dela em que o local de execução é só «Portugal»."""
    return entidade[0] if entidade[0].isdigit() and MUNICIPIO.match(entidade[1]) else None


class Recentes:
    def __init__(self) -> None:
        self.dias: dict[str, dict[str, tuple]] = defaultdict(dict)
        self.por_local: dict[str, list] = defaultdict(list)
        self.ultimo = ""

    def juntar(self, c: dict, hoje: str | None = None) -> None:
        pub, ident = (c.get("dataPublicacao") or "")[:10], str(c.get("idcontrato") or "")
        if pub > (hoje or date.today().isoformat()):
            return
        # A conta completa só para os contratos que podem entrar: os ficheiros dos três anos têm mais de 700 mil
        adj = c.get("adjudicante")
        adj = (adj[0] if isinstance(adj, list) and adj else adj) or {}
        chaves = [*locais(c), *([adj.get("nifEntContrato") or ""] if MUNICIPIO.match((adj.get("descEntContrato") or "").strip()) else [])]
        if pub <= self._antes(max(self.ultimo, pub)) and not any(self._cabe(x, pub, ident) for x in chaves):
            return
        r = registo(c)
        if r:
            self.juntar_registo(r)

    def _antes(self, ultimo: str) -> str:
        return (date.fromisoformat(ultimo) - timedelta(days=DIAS)).isoformat() if re.fullmatch(r"\d{4}-\d{2}-\d{2}", ultimo) else ""

    def _cabe(self, onde: str, pub: str, ident: str) -> bool:
        q = self.por_local.get(onde) or []
        return len(q) < POR_LOCAL or (pub, ident) > q[0][:2]

    def juntar_registo(self, r: tuple) -> None:
        pub, ident = r[0], r[1]
        self.ultimo = max(self.ultimo, pub)
        antes = self._antes(self.ultimo)
        if pub > antes:
            self.dias[pub][ident] = r
            for d in [d for d in self.dias if d <= antes]:
                del self.dias[d]
        camara = _camara(r[3])
        for x in [*r[8], *([camara] if camara else [])]:
            q = self.por_local[x]
            if any(i == ident for _, i, _ in q) or not self._cabe(x, pub, ident):
                continue
            (heapq.heappush if len(q) < POR_LOCAL else heapq.heapreplace)(q, (pub, ident, r))

    def juntar_guardados(self, d: dict, depois_de: str = "", antes_do_ano: int = 0) -> None:
        """Os contratos de um recentes.json já escrito: os que se leram no Portal BASE depois do último dia do ficheiro e, mesmo que sejam de dias
        anteriores, os assinados antes de `antes_do_ano`. Esses estão em ficheiros de anos mais antigos, que não se leem nesta passagem."""
        for r in registos_guardados(d):
            if r[0] > depois_de or int((r[2] or r[0])[:4]) < antes_do_ano:
                self.juntar_registo(r)

    def resumo(self) -> dict:
        todos = {r[1]: r for d in self.dias.values() for r in d.values()}
        for q in self.por_local.values():
            for _, i, r in q:
                todos.setdefault(i, r)
        nomes: dict[str, int] = {}
        lista_nomes: list[list] = []
        # A mesma entidade aparece com vários nomes, alguns cortados («ortugal, Lda.»): fica o mais usado e, em caso de empate, o mais longo
        usados: dict[str, Counter] = defaultdict(Counter)
        for r in todos.values():
            for x in (r[3], r[4]):
                if not isinstance(x, int):
                    usados[x[0]][re.sub(r"\s*\(\d{9}\)$", "", x[1])] += 1
        sitios: dict[str, int] = {}

        def quem(x) -> int:
            if isinstance(x, int):
                return x
            k = x[0]
            if k not in nomes:
                nomes[k] = len(lista_nomes)
                lista_nomes.append([k if k.isdigit() else None, nome_certo(k, max(usados[k].items(), key=lambda y: (y[1], len(y[0]), y[0]))[0])])
            return nomes[k]

        linhas = [[r[1], r[0], r[2], quem(r[3]), quem(r[4]), r[5], r[6], r[7], [sitios.setdefault(x, len(sitios)) for x in r[8]], r[9]]
                  for r in sorted(todos.values(), key=lambda r: (r[0], int(r[1]) if r[1].isdigit() else 0), reverse=True)]
        dias = [[d, len(v), sum(r[5] for r in v.values())] for d, v in sorted(self.dias.items())]
        return {"ate": self.ultimo, "dias": dias, "nomes": lista_nomes, "locais": list(sitios), "contratos": linhas}


def registos_guardados(d: dict) -> list[tuple]:
    """O contrário de resumo(): os registos de um recentes.json."""
    from .contratos_lupa import _chave_nome

    def quem(i: int):
        return i if i < 0 else (d["nomes"][i][0] or _chave_nome(d["nomes"][i][1]), nome_certo(*d["nomes"][i]))

    return [(c[1], c[0], c[2], quem(c[3]), quem(c[4]), c[5], c[6], c[7], [d["locais"][k] for k in c[8]], c[9]) for c in d.get("contratos") or []]
