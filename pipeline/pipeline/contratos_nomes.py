"""Os nomes trocados nos ficheiros do IMPIC, encontrados e corrigidos sem ninguém ter de os procurar.

Cada ficheiro dá um só nome a cada NIF. Desde dezembro de 2026, a algumas entidades dá o de uma das unidades delas (a Universidade do Porto
aparece como uma das faculdades) ou o de outra pessoa (um município com o nome de uma empresa). Os contratos e os valores estão certos; só o
nome não está. Antes de cada ficheiro novo entrar nas contas, compara-se o nome que ele dá a cada NIF com dois outros:

- o que o Portal BASE dá nos contratos lidos lá (dia-*.json). Com três contratos ou mais, é esse que conta:
  se o do ficheiro não for parecido com o mais usado no portal, fica o do portal;
- sem contratos no portal, o que já se usava no site: só se troca se os dois nomes não tiverem uma única palavra em comum.

Uma entidade que mudou mesmo de nome aparece com o novo também no portal, e passa a usar-se esse. NOMES_CERTOS (contratos.py) tem os que se
confirmaram à mão e vale mais do que isto.

Saída: data/contratos/nomes.json: {"certos": {NIF: [nome certo, nome do ficheiro]}, "portal": {NIF: {nome: contratos}}}, só das entidades com o nome
trocado. «portal» guarda o que o portal dizia delas, porque os dias lidos lá apagam-se quando chega um ficheiro que já os tem.
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from functools import lru_cache
from pathlib import Path

from .contratos import NOMES_CERTOS, _sem_acentos

SAIDA = "nomes.json"
MINIMO_NO_PORTAL = 3
PARECIDO = 0.8
# Palavras que não dizem de quem se trata: formas jurídicas e ligações
SOLTAS = frozenset("ip epe sa lda ldª e p i s a o de do da dos das em eim crl c r l d m limitada unipessoal sociedade sucursal portugal municipal".split())


@lru_cache(maxsize=None)
def _palavras(nome: str) -> tuple[str, ...]:
    t = re.sub(r"^camara municipal\b", "municipio", re.sub(r"\s+-\s+camara municipal$", "", _sem_acentos(nome).strip()))
    return tuple(x for x in re.findall(r"[a-z0-9ª]+", t) if x not in SOLTAS)


def parecidos(a: str, b: str) -> bool:
    x, y = _palavras(a), _palavras(b)
    return x == y or SequenceMatcher(None, " ".join(x), " ".join(y)).ratio() >= PARECIDO


def _partilhadas(a: str, b: str) -> float:
    """Que parte das palavras dos dois nomes é comum. A sigla de um no outro («UNL», «MAI») conta como se fosse o nome."""
    x, y = set(_palavras(a)), set(_palavras(b))
    for u, v in ((x, b), (y, a)):
        sigla = "".join(p[0] for p in _palavras(v))
        if any(len(p) >= 3 and p in sigla for p in u):
            return 0.5
    return len(x & y) / max(1, len(x | y))


def certo(do_ficheiro: str, no_portal: Counter, no_site: str | None) -> str:
    """O nome a usar para um NIF."""
    if sum(no_portal.values()) >= MINIMO_NO_PORTAL:
        grupos: list[Counter] = []
        for nome, n in no_portal.most_common():
            g = next((g for g in grupos if parecidos(nome, g.most_common(1)[0][0])), None)
            if g is None:
                grupos.append(g := Counter())
            g[nome] += n
        maior = max(grupos, key=lambda g: sum(g.values()))
        usado = maior.most_common(1)[0][0]
        # Um nome abreviado de outra maneira serve; o de uma unidade («Universidade do Porto - Faculdade de Ciências») não
        unidade = set(_palavras(usado)) < set(_palavras(do_ficheiro)) or " - " in do_ficheiro
        if any(parecidos(do_ficheiro, x) for x in maior) or (not unidade and _partilhadas(do_ficheiro, usado) >= 0.5):
            return do_ficheiro
        return usado
    if any(parecidos(do_ficheiro, x) for x in no_portal):
        return do_ficheiro
    return no_site if no_site and not _partilhadas(do_ficheiro, no_site) else do_ficheiro


def _ler(caminho: Path) -> dict:
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else {}


def do_portal(pasta: Path, guardado: dict | None = None) -> dict[str, Counter]:
    """Quantas vezes o portal deu cada nome a cada NIF nos dias que ainda não estão em nenhum ficheiro; com poucos contratos, o que se guardou antes."""
    r: dict[str, Counter] = defaultdict(Counter)
    for f in sorted(pasta.glob("dia-20*.json")):
        for c in _ler(f).get("totais") or []:
            for nif, nome in [(c[6], c[7]), *((x[0], x[1]) for x in c[8] if isinstance(x, list))]:
                if re.fullmatch(r"\d{9}", nif or "") and nome:
                    r[nif][nome] += 1
    for nif, nomes in (guardado or {}).items():
        if sum(r[nif].values()) < MINIMO_NO_PORTAL:
            r[nif] = Counter(nomes)
    return r


def do_site(pasta: Path) -> dict[str, str]:
    """O nome mais usado de cada NIF nos contratos guardados um a um."""
    r: dict[str, Counter] = defaultdict(Counter)
    for f in sorted(pasta.glob("base-20*.json")):
        d = _ler(f)
        for c in d["contratos"]:
            for i in {c[10], *c[11]}:
                if i >= 0 and d["nomes"][i][0]:
                    r[d["nomes"][i][0]][d["nomes"][i][1]] += 1
    return {nif: n.most_common(1)[0][0] for nif, n in r.items()}


def trocados(ficheiro: dict[str, Counter], portal: dict[str, Counter], site: dict[str, str]) -> dict[str, list[str]]:
    """{NIF: [nome certo, nome do ficheiro]} dos que o ficheiro traz com outro nome. `ficheiro`: só as entidades que contratam. As empresas mudam de
    nome muitas vezes, e o do ficheiro é o atual; os nomes trocados apareceram todos em entidades públicas."""
    r = {}
    for nif, nomes in ficheiro.items():
        if nif in NOMES_CERTOS or not re.fullmatch(r"\d{9}", nif):
            continue
        dele = nomes.most_common(1)[0][0]
        bom = certo(dele, portal.get(nif) or Counter(), site.get(nif))
        if bom != dele:
            r[nif] = [bom, dele]
    return r


def apurar(pasta: Path, do_ficheiro: dict[str, Counter]) -> dict[str, list[str]]:
    """Encontra os nomes trocados num ficheiro que se vai ler, guarda-os e passa a usá-los em contratos.nome_certo."""
    from . import contratos
    from .parlamento import _gravar

    antes = _ler(pasta / SAIDA)
    portal = do_portal(pasta, antes.get("portal"))
    certos = {nif: x for nif, x in (antes.get("certos") or {}).items() if nif not in do_ficheiro} | trocados(do_ficheiro, portal, do_site(pasta))
    novo = {"certos": dict(sorted(certos.items())), "portal": {nif: dict(portal[nif]) for nif in sorted(certos) if portal.get(nif)}}
    if novo != antes and (certos or antes):
        _gravar(pasta / SAIDA, novo)
    for nif, (bom, dele) in certos.items():
        if (antes.get("certos") or {}).get(nif) != [bom, dele]:
            print(f"Nomes: o ficheiro chama «{dele}» a {nif}; fica «{bom}».")
    contratos.usar_nomes({nif: x[0] for nif, x in certos.items()})
    return certos
