"""Todos os contratos de cada câmara municipal, desde 2012, para a página do município.

Leem-se na mesma passagem de contratos.py pelos ficheiros anuais do IMPIC (um por ano de assinatura). Cada câmara tem dois ficheiros, com o
mesmo formato: camara-<NIF>.json, com os três últimos anos, que mudam todas as semanas, e camara-<NIF>-antes.json, com os anteriores, que
quase não mudam e só se pedem quando alguém os procura. camaras.json diz que anos já se leram e até que dia.

Os contratos publicados depois do último ficheiro vêm do Portal BASE (contratos_base.py) e ficam em camaras-novos.json; quando um ficheiro
novo os trouxer, saem de lá. Enquanto os ficheiros anuais não se puderem ler, a lista de cada câmara começa no dia que está em «desde»: o
primeiro de recentes.json, que tem todos os contratos dos últimos dias. Dos dias anteriores, recentes.json só tem alguns, e não se usam.

As regras de privacidade são as de contratos_recentes.py (`registo`): as pessoas singulares não têm nome e, nesses contratos, o texto do
objeto também não sai. Cada contrato é [número no BASE, publicação, assinatura, empresa (-1 pessoa singular, -2 vários, -3 de outro país),
valor, procedimento, objeto, divisão do CPV]; a empresa é o lugar na lista «nomes», com [NIF, nome].
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

from .contratos import MUNICIPIO, _limpo, _lista, nome_certo
from .contratos_recentes import registo, registos_guardados

INDICE = "camaras.json"
NOVOS = "camaras-novos.json"
ANOS_RECENTES = 3


def _dia_antes(d: str) -> str:
    return (date.fromisoformat(d[:10]) - timedelta(days=1)).isoformat()


def _dia_depois(d: str) -> str:
    return (date.fromisoformat(d[:10]) + timedelta(days=1)).isoformat()


def ler(caminho: Path) -> dict | None:
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else None


def ano_de(c: tuple) -> int:
    return int((c[2] or c[1])[:4])


# Em memória, um contrato é (número, publicação, assinatura, empresa como (chave, nome) ou -1/-2/-3, valor, procedimento, objeto, CPV)
def curto(r: tuple) -> tuple:
    """Um registo de contratos_recentes.py sem a entidade (é sempre a mesma) nem os locais."""
    pub, ident, cel, _ent, emp, valor, grupo, objeto, _onde, cpv = r
    return ident, pub, cel, emp, valor, grupo, objeto, cpv


def _ordem(c: tuple) -> tuple:
    return c[1], int(c[0]) if c[0].isdigit() else 0


def escrever(contratos) -> dict:
    """«nomes» e «contratos», do mais recente para o mais antigo. Cada empresa fica com o nome que mais vezes aparece."""
    contratos = sorted(contratos, key=_ordem, reverse=True)
    usados: dict[str, Counter] = defaultdict(Counter)
    for c in contratos:
        if not isinstance(c[3], int):
            usados[c[3][0]][c[3][1]] += 1
    lugar: dict[str, int] = {}
    nomes: list[list] = []

    def quem(x) -> int:
        if isinstance(x, int):
            return x
        if x[0] not in lugar:
            lugar[x[0]] = len(nomes)
            nomes.append([x[0] if x[0].isdigit() else None, max(usados[x[0]].items(), key=lambda y: (y[1], len(y[0]), y[0]))[0]])
        return lugar[x[0]]

    return {"contratos": [[*c[:3], quem(c[3]), *c[4:]] for c in contratos], "nomes": nomes}


def guardados(d: dict | None) -> dict[str, tuple]:
    """O contrário de `escrever`: {número: contrato}."""
    from .contratos_lupa import _chave_nome

    def quem(i: int):
        return i if i < 0 else (d["nomes"][i][0] or _chave_nome(d["nomes"][i][1]), nome_certo(*d["nomes"][i]))

    return {c[0]: (*c[:3], quem(c[3]), *c[4:]) for c in (d or {}).get("contratos") or []}


class Camaras:
    """Guarda os contratos das câmaras à medida que os ficheiros anuais se leem."""

    def __init__(self) -> None:
        self.anos: dict[int, dict[str, dict[str, tuple]]] = {}
        self.nomes: dict[str, Counter] = defaultdict(Counter)

    def juntar(self, ano: int, c: dict) -> None:
        do_ano = self.anos.setdefault(ano, defaultdict(dict))
        e = (_lista(c.get("adjudicante")) or [{}])[0]
        nome = _limpo(e.get("descEntContrato"))
        nif = re.sub(r"\D", "", e.get("nifEntContrato") or "")
        if not nif or not MUNICIPIO.match(nome):
            return
        r = registo(c)
        if r:
            do_ano[nif][r[1]] = curto(r)
            self.nomes[nif][nome] += 1


def gravar(pasta: Path, lidos: Camaras, feitos: dict[int, str]) -> None:
    """Troca, em cada câmara, os contratos dos anos que se acabaram de ler. `feitos`: quando se fez o ficheiro de cada ano."""
    from .parlamento import _gravar

    if not lidos.anos:
        return
    indice = ler(pasta / INDICE) or {"anos": {}, "camaras": {}}
    for ano, por_nif in lidos.anos.items():
        indice["anos"][str(ano)] = {"ate": _dia_antes(feitos[ano]), "ficheiro": feitos[ano], "n": sum(len(v) for v in por_nif.values())}
    indice["anos"] = dict(sorted(indice["anos"].items()))
    indice["camaras"] = dict(sorted((indice["camaras"] | {k: v.most_common(1)[0][0] for k, v in lidos.nomes.items()}).items()))
    primeiro_recente = max(int(a) for a in indice["anos"]) - ANOS_RECENTES + 1
    for nif in indice["camaras"]:
        partes = [pasta / f"camara-{nif}.json", pasta / f"camara-{nif}-antes.json"]
        antes = [ler(f) for f in partes]
        # Sem data de assinatura não se sabe de que ficheiro veio o contrato: fica, e se vier num dos que se leram, troca-se por esse
        todos = {i: c for d in antes for i, c in guardados(d).items() if ano_de(c) not in lidos.anos or not c[2]}
        for por_nif in lidos.anos.values():
            todos |= por_nif.get(nif) or {}
        for f, velho, quais in zip(partes, antes, (lambda a: a >= primeiro_recente, lambda a: a < primeiro_recente)):
            novo = escrever(c for c in todos.values() if quais(ano_de(c)))
            if novo != velho and (novo["contratos"] or velho):
                _gravar(f, novo)
    _gravar(pasta / INDICE, indice)
    print(f"Câmaras: contratos de {len(indice['camaras'])} municípios, dos anos {', '.join(str(a) for a in sorted(lidos.anos))}.")


def dos_dias(pasta: Path, camaras: set[str]) -> tuple[set[str], dict[str, dict[str, tuple]]]:
    """Os dias lidos no portal (dia-*.json) e, de cada câmara, todos os contratos desses dias. É a lista que conta: recentes.json só tem os últimos
    dias e, se o portal estivesse parado mais do que isso, as câmaras ficavam sem os do meio. Aqui os contratos vêm sem o texto completo."""
    from .contratos_estado import contrato as da_ficha
    from .contratos_totais import contrato as dos_totais

    dias, r = set(), defaultdict(dict)
    for f in sorted(pasta.glob("dia-20*.json")):
        d = ler(f)
        dias.add(d["dia"])
        seus = {c[0]: c for c in d["totais"] if c[6] in camaras or MUNICIPIO.match(c[7])}
        fichas = {c[0]: da_ficha(c, d["nomes"], d["textos"]) for c in d["fichas"] if c[0] in seus}
        for i, c in seus.items():
            x = registo({**fichas.get(i, dos_totais(c)), "dataPublicacao": d["dia"]})
            if x and re.fullmatch(r"\d{9}", c[6]):
                r[c[6]][i] = curto(x)
    return dias, r


def completar(pasta: Path) -> bool:
    """Os contratos das câmaras que os ficheiros anuais ainda não têm, tirados de recentes.json, em camaras-novos.json."""
    from .parlamento import _gravar

    r = ler(pasta / "recentes.json")
    if not r or not r.get("dias"):
        return False
    anos = {int(k): v["ate"] for k, v in ((ler(pasta / INDICE) or {}).get("anos") or {}).items()}
    velho = ler(pasta / NOVOS) or {}
    janela, ate = r["dias"][0][0], r["ate"]
    por_camara: dict[str, list[tuple]] = defaultdict(list)
    nomes: dict[str, str] = {}
    for x in registos_guardados(r):
        if x[3][0].isdigit() and MUNICIPIO.match(x[3][1]):
            por_camara[x[3][0]].append(curto(x))
            nomes[x[3][0]] = x[3][1]
    # O que já se tinha só se junta se ligar, sem dias pelo meio, com o que há agora
    seguido = bool(velho) and janela <= _dia_depois(velho["ate"])
    indice = (ler(pasta / INDICE) or {}).get("camaras") or {}
    lidos, dia_a_dia = dos_dias(pasta, set(indice))
    novas: dict[str, dict] = {}
    for nif in sorted({*por_camara, *(velho.get("camaras") or {}), *dia_a_dia}):
        todos = {c[0]: c for c in por_camara.get(nif) or [] if c[1] >= janela}
        antes = (velho.get("camaras") or {}).get(nif)
        if antes:
            todos = {i: c for i, c in guardados(antes).items() if seguido or c[1] in lidos} | todos
        # Dos dias lidos no portal, ficam os contratos que lá estão, nem mais nem menos
        seus_dias = dia_a_dia.get(nif) or {}
        todos = {i: c for i, c in todos.items() if c[1] not in lidos or i in seus_dias} | {i: c for i, c in seus_dias.items() if i not in todos and c[1] <= ate}
        # Sai o que já está no ficheiro do ano do contrato
        seus = [c for c in todos.values() if c[1] > anos.get(ano_de(c), "")]
        if seus:
            novas[nif] = {"nome": nomes.get(nif) or (antes or {}).get("nome") or indice.get(nif), **escrever(seus)}
    novo = {"desde": min([janela, *([velho["desde"]] if seguido else []), *lidos]), "ate": ate, "camaras": novas}
    if novo == velho:
        return False
    _gravar(pasta / NOVOS, novo)
    print(f"Câmaras: {sum(len(v['contratos']) for v in novas.values())} contratos de {len(novas)} municípios que os ficheiros anuais ainda não têm.")
    return True
