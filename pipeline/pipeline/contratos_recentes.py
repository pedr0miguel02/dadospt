"""Os contratos públicos mais recentes no Portal BASE: todos os que foram publicados nos últimos dez dias do ficheiro e, de cada
concelho, os últimos que lá têm o local de execução. Lê-se junto com contratos_lupa.py, na mesma passagem pelos ficheiros dos
três últimos anos.

As pessoas singulares nunca aparecem pelo nome. Quando o contrato é com uma, o texto do objeto também não sai (há entidades que lá
escrevem o nome da pessoa): fica a descrição do código CPV.

Saída: data/contratos/recentes.json, com os nomes e os locais em listas à parte, para o ficheiro ser leve. Cada contrato é
[número no BASE, publicação, celebração, entidade, empresa (-1 pessoa singular, -2 vários, -3 de outro país), valor, procedimento, objeto, locais, CPV].
"""

from __future__ import annotations

import heapq
import re
from collections import defaultdict
from datetime import date, timedelta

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


class Recentes:
    def __init__(self) -> None:
        self.dias: dict[str, list] = defaultdict(list)
        self.por_local: dict[str, list] = defaultdict(list)
        self.ultimo = ""

    def juntar(self, c: dict, hoje: str | None = None) -> None:
        from .contratos_lupa import _coletiva, _lista, _nome, _num, chave, grupo, nif_valido

        pub, ident, adj = (c.get("dataPublicacao") or "")[:10], str(c.get("idcontrato") or ""), _lista(c.get("adjudicante"))
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", pub) or not ident or not adj or pub > (hoje or date.today().isoformat()):
            return
        onde = locais(c)
        if len(onde) > MAX_LOCAIS:
            onde = []
        self.ultimo = max(self.ultimo, pub)
        recente = pub > (date.fromisoformat(self.ultimo) - timedelta(days=DIAS)).isoformat()
        entra = [x for x in onde if len(self.por_local[x]) < POR_LOCAL or (pub, ident) > self.por_local[x][0][:2]]
        if not recente and not entra:
            return
        venc = _lista(c.get("adjudicatarios"))
        cpv = (_lista(c.get("CPV")) or [{}])[0]
        # Quem não é, com certeza, uma empresa fica sem nome: -1 pessoa singular (o BASE esconde-lhe o NIF), -3 fornecedor de outro país
        semnome = [x for x in venc if not _coletiva(x.get("nifEntContrato") if nif_valido(x.get("nifEntContrato")) else "", x.get("descEntContrato") or "")]
        empresa = (-1 if any((x.get("codPaisEntContrato") or "PRT") == "PRT" for x in semnome) else -3) if semnome else -2 if len(venc) != 1 else (chave(venc[0]), _nome(venc[0].get("descEntContrato")))
        objeto = _nome(cpv.get("cpvdescricao")) if semnome else _nome(c.get("objectoContrato")) or _nome(cpv.get("cpvdescricao"))
        registo = (pub, ident, (c.get("dataCelebracaoContrato") or "")[:10], (chave(adj[0]), _nome(adj[0].get("descEntContrato"))), empresa,
                   round(_num(c.get("precoContratual"))), grupo(c.get("tipoprocedimento") or ""), objeto if len(objeto) <= 120 else objeto[:119].rstrip() + "…", onde, (cpv.get("cpvID") or "")[:2])
        if recente:
            self.dias[pub].append(registo)
            antes = (date.fromisoformat(self.ultimo) - timedelta(days=DIAS)).isoformat()
            for d in [d for d in self.dias if d <= antes]:
                del self.dias[d]
        for x in entra:
            q = self.por_local[x]
            (heapq.heappush if len(q) < POR_LOCAL else heapq.heapreplace)(q, (pub, ident, registo))

    def resumo(self) -> dict:
        todos = {r[1]: r for d in self.dias.values() for r in d}
        for q in self.por_local.values():
            for _, i, r in q:
                todos.setdefault(i, r)
        nomes: dict[str, int] = {}
        lista_nomes: list[list] = []
        sitios: dict[str, int] = {}

        def quem(x) -> int:
            if isinstance(x, int):
                return x
            k, nome = x
            if k not in nomes:
                nomes[k] = len(lista_nomes)
                lista_nomes.append([k if k.isdigit() else None, nome])
            return nomes[k]

        linhas = [[r[1], r[0], r[2], quem(r[3]), quem(r[4]), r[5], r[6], r[7], [sitios.setdefault(x, len(sitios)) for x in r[8]], r[9]]
                  for r in sorted(todos.values(), key=lambda r: (r[0], int(r[1]) if r[1].isdigit() else 0), reverse=True)]
        dias = [[d, len(v), sum(r[5] for r in v)] for d, v in sorted(self.dias.items())]
        return {"ate": self.ultimo, "dias": dias, "nomes": lista_nomes, "locais": list(sitios), "contratos": linhas}
