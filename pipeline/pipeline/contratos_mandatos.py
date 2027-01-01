"""Os contratos das câmaras por mandato: que câmaras contrataram cada empresa em cada mandato, as empresas com mais valor em cada um, quantas
empresas novas aparecem depois de cada eleição e quantos contratos se assinam antes e depois dela.

Lê os contratos de cada câmara (camara-<NIF>.json, camara-<NIF>-antes.json e camaras-novos.json, de contratos_camaras.py) e as datas das
eleições autárquicas. Aqui não entram partidos: o site junta-os ao compilar, com a regra dos partidos que já usa nas páginas das eleições.

Um contrato conta para a câmara em funções no dia em que foi assinado. As câmaras tomam posse nas semanas seguintes à eleição, em dias
diferentes; como essa data não está publicada, os contratos assinados até POSSE dias depois da eleição contam para o mandato anterior.

Empresa nova: no ano que começa com a posse, uma empresa contratada por ajuste direto ou consulta prévia (as escolhas que a câmara faz sem
concurso) com quem a câmara não tinha nenhum contrato, de qualquer tipo, nos três anos anteriores. Só com pelo menos MINIMO contratos. Para
se saber o que é normal, faz-se a mesma conta a meio do mandato anterior, quando ninguém mudou.

Antes e depois das eleições: os contratos de todas as câmaras em cada período de trinta dias, nos seis antes e nos seis depois da eleição,
em percentagem da média dos seis anteriores. Ao lado, o mesmo nos anos sem eleições, com o dia 1 de outubro no lugar da eleição. Um período
só conta RESTO dias depois de acabar, quando menos de 3 em cada 100 contratos ainda estão por publicar. O mesmo, em número de contratos,
para cada câmara (eleicoes-camaras.json).

Escreve empresas-camaras.json, mercado-camaras.json (quantos contratos de cada tipo de compra tem cada câmara em cada mandato), mudancas.json e
eleicoes-camaras.json.
"""

from __future__ import annotations

import json
import re
from bisect import bisect_left
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

from .contratos import _limpo
from .contratos_camaras import guardados, ler
from .contratos_lupa import fim_do_prazo
from .financas_locais import Municipios

ELEICOES = Path(__file__).resolve().parents[2] / "data" / "eleicoes" / "autarquicas.json"
POSSE = 30
JANELA_ANTES = 3
MINIMO = 20
MUNICIPIO = re.compile(r"^(?:mun[íi]c[íi]pio|c[âa]mara municipal)\s*(?:-\s*|d[eoa]s?\s+)?", re.I)
PRIMEIRA = 2017  # antes, faltam anos para saber que empresas já trabalhavam com a câmara
CAMARAS_MINIMAS = 3
TOPO = 6
PERIODOS = 6
RESTO = 60


def _mais(d: str, dias: int) -> str:
    return (date.fromisoformat(d) + timedelta(days=dias)).isoformat()


def eleicoes(caminho: Path = ELEICOES) -> list[str]:
    return sorted(e["data"] for e in json.loads(caminho.read_text(encoding="utf-8"))["eleicoes"] if e["data"] >= "2009")


def mandato(dia: str, posses: list[tuple[str, int]]) -> int | None:
    """O ano da eleição de onde saiu a câmara em funções nesse dia."""
    r = None
    for posse, ano in posses:
        if dia >= posse:
            r = ano
    return r


def codigos(indice: dict[str, str]) -> dict[str, str]:
    """{NIF: código do concelho}, pelo nome com que o município se regista no BASE."""
    m = Municipios()
    # «Município de Cuba - Câmara Municipal», «MUNICÍPIO - HORTA», «MUNICÍPIO - VILA DO CORVO»
    so_nome = lambda t: re.sub(r"^vila do (?=corvo$)", "", MUNICIPIO.sub("", re.sub(r"\s+-\s+c[âa]mara municipal$", "", _limpo(t), flags=re.I)).strip(" -"), flags=re.I)  # noqa: E731
    return {nif: c for nif, nome in indice.items() if (c := m.codigo(so_nome(nome)))}


def contratos(pasta: Path, nif: str, novos: dict) -> list[tuple]:
    """Todos os contratos de uma câmara, do mais antigo para o mais recente."""
    todos = guardados(ler(pasta / f"camara-{nif}-antes.json")) | guardados(ler(pasta / f"camara-{nif}.json")) | guardados((novos.get("camaras") or {}).get(nif))
    return sorted(todos.values(), key=lambda c: (c[2] or c[1], c[0]))


def empresas_novas(seus: list[tuple], inicio: str, ate: str) -> dict | None:
    """O ano que começa em `inicio`: a parte do valor sem concurso que foi para empresas novas, e as maiores."""
    fim = f"{int(inicio[:4]) + 1}{inicio[4:]}" if inicio[4:] != "-02-29" else f"{int(inicio[:4]) + 1}-03-01"
    if fim > ate:
        return None
    antes = f"{int(inicio[:4]) - JANELA_ANTES}{inicio[4:]}"
    conhecidas = {c[3][0] for c in seus if not isinstance(c[3], int) and antes <= (c[2] or c[1]) < inicio}
    ano = [c for c in seus if not isinstance(c[3], int) and inicio <= (c[2] or c[1]) < fim and c[5] in ("a", "c")]
    total = sum(c[4] for c in ano)
    if len(ano) < MINIMO or total <= 0:
        return None
    por: dict[str, list] = defaultdict(lambda: [0, 0.0, ""])
    for c in ano:
        if c[3][0] not in conhecidas:
            x = por[c[3][0]]
            x[0], x[1], x[2] = x[0] + 1, x[1] + c[4], c[3][1]
    maiores = sorted(por.items(), key=lambda x: (-x[1][1], x[0]))[:6]
    return {"n": len(ano), "valor": round(total), "novas": len(por), "novas_n": sum(x[0] for x in por.values()), "novas_valor": round(sum(x[1] for x in por.values())),
            "empresas": [[k if k.isdigit() else None, nome, q, round(v)] for k, (q, v, nome) in maiores]}


def _fechado(inicio: str, k: int, ate: str) -> bool:
    return _mais(inicio, 30 * (k + 1) - 1 + RESTO) <= ate


def por_periodos(seus: list[tuple], centros: dict[int, str], ate: str) -> dict[str, list[list[int | None]]]:
    """Os contratos de uma câmara em cada período de trinta dias à volta de cada centro: todos (`t`) e só os que não tiveram concurso (`s`)."""
    r: dict[str, list[list[int | None]]] = {}
    for tipo in ("t", "s"):
        dela = sorted(c[2] or c[1] for c in seus if tipo == "t" or c[5] in ("a", "c"))
        r[tipo] = []
        for centro in centros.values():
            inicio = _mais(centro, -30 * PERIODOS)
            limites = [bisect_left(dela, _mais(inicio, 30 * k)) for k in range(2 * PERIODOS + 1)]
            r[tipo].append([b - a if _fechado(inicio, k, ate) else None for k, (a, b) in enumerate(zip(limites, limites[1:]))])
    return r


def a_volta(dias: dict[str, list], centro: str, ate: str) -> dict | None:
    """Os contratos e o valor em cada período de trinta dias à volta de `centro`, com a média dos anteriores igual a 100."""
    inicio, fim = _mais(centro, -30 * PERIODOS), _mais(centro, 30 * PERIODOS)
    if _mais(centro, 30 + RESTO) > ate:
        return None
    soma = [[0, 0.0] for _ in range(2 * PERIODOS)]
    d = inicio
    while d < fim:
        k = (date.fromisoformat(d) - date.fromisoformat(inicio)).days // 30
        if d in dias:
            soma[k][0] += dias[d][0]
            soma[k][1] += dias[d][1]
        d = _mais(d, 1)
    inteiros = [x if _fechado(inicio, k, ate) else None for k, x in enumerate(soma)]
    medias = [sum(x[i] for x in soma[:PERIODOS]) / PERIODOS for i in (0, 1)]
    if not all(medias):
        return None
    return {"n": [x and round(100 * x[0] / medias[0], 1) for x in inteiros], "v": [x and round(100 * x[1] / medias[1], 1) for x in inteiros], "contratos": [x and x[0] for x in inteiros]}


def calendario(dias: dict[str, list], datas: list[str], desde: int, ate: str) -> dict:
    """`dias`: {dia: [contratos, valor]} de todas as câmaras."""
    com = {d[:4]: x for d in datas if int(d[:4]) > desde and (x := a_volta(dias, d, ate))}
    eleitorais = {d[:4] for d in datas}
    sem = {str(a): x for a in range(desde + 1, int(ate[:4]) + 1) if str(a) not in eleitorais and (x := a_volta(dias, f"{a}-10-01", ate))}
    return {"datas": {d[:4]: d for d in datas if d[:4] in com}, "eleicoes": com, "outros": sem}


def calcular(pasta: Path, datas: list[str], fichas: set[str] | None = None) -> tuple[dict, dict, dict, dict]:
    indice, novos = ler(pasta / "camaras.json") or {}, ler(pasta / "camaras-novos.json") or {}
    cod = codigos(indice["camaras"])
    posses = [(_mais(d, POSSE), int(d[:4])) for d in datas]
    ate = max([novos.get("ate") or "", *(a["ate"] for a in indice["anos"].values())])
    empresas: dict[str, dict[tuple[str, int], list]] = defaultdict(dict)
    mercado: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    mudancas: dict[str, dict] = {}
    dias: dict[str, list] = defaultdict(lambda: [0, 0.0])
    topo: dict[str, dict] = {}
    desde = min(int(a) for a in indice["anos"])
    eleitorais = {int(d[:4]): d for d in datas}
    centros = {a: c for a in range(desde + 1, int(ate[:4]) + 1) if _mais(c := eleitorais.get(a, f"{a}-10-01"), 30 + RESTO) <= ate}
    por_camara: dict[str, dict] = {}
    for nif, codigo in sorted(cod.items(), key=lambda x: x[1]):
        seus = contratos(pasta, nif, novos)
        por_camara[codigo] = por_periodos(seus, centros, ate)
        valores: dict[int, list] = defaultdict(lambda: [0, 0.0, defaultdict(lambda: [0, 0.0, ""]), 0.0, 0, 0])
        for c in seus:
            dia = c[2] or c[1]
            dias[dia][0] += 1
            dias[dia][1] += c[4]
            if m := mandato(dia, posses):
                valores[m][0] += 1
                valores[m][1] += c[4]
                valores[m][3] += c[4] if c[5] in ("a", "c") else 0
                if c[2] and c[1] >= c[2]:
                    valores[m][4] += c[1] > fim_do_prazo(c[2])
                    valores[m][5] += 1
                if not isinstance(c[3], int):
                    y = valores[m][2][c[3][0]]
                    y[0], y[1], y[2] = y[0] + 1, y[1] + c[4], c[3][1]
            if isinstance(c[3], int) or not (ano := mandato(dia, posses)):
                continue
            mercado[f"{ano}|{c[7]}"][codigo] += 1
            x = empresas[c[3][0]].setdefault((codigo, ano), [0, 0.0, defaultdict(int)])
            x[0] += 1
            x[1] += c[4]
            x[2][c[7]] += 1
        topo[codigo] = {str(m): {"n": n, "valor": round(v), "sem": round(sem), "tarde": [tarde, sabidos], "empresas": [[k if k.isdigit() else None, nome, q, round(x)] for k, (q, x, nome) in sorted(es.items(), key=lambda y: (-y[1][1], y[0]))[:TOPO]]}
                        for m, (n, v, es, sem, tarde, sabidos) in sorted(valores.items())}
        dele = {}
        for posse, ano in posses:
            if ano >= PRIMEIRA:
                meio = f"{int(posse[:4]) - 2}{posse[4:]}"
                if depois := empresas_novas(seus, posse, ate):
                    normal = empresas_novas(seus, meio, ate)
                    dele[str(ano)] = {**depois, "meio": [normal["novas_valor"], normal["valor"]] if normal else None}
        if dele:
            mudancas[codigo] = dele
    linhas = {k: [[c, a, n, round(v), max(cpv, key=lambda y: (cpv[y], y))] for (c, a), (n, v, cpv) in sorted(x.items())]
              for k, x in sorted(empresas.items()) if k.isdigit() and len({c for c, _ in x}) >= CAMARAS_MINIMAS and (fichas is None or k in fichas)}
    return ({"ate": ate, "desde": desde, "empresas": linhas},
            {"ate": ate, "municipios": mudancas, "mandatos": topo, "calendario": calendario(dias, datas, desde, ate)},
            {"ate": ate, "mercado": {k: dict(sorted(v.items())) for k, v in sorted(mercado.items())}},
            {"ate": ate, "anos": list(centros), "eleicoes": {str(a): eleitorais[a] for a in centros if a in eleitorais}, "camaras": por_camara})


def gravar(pasta: Path) -> bool:
    """Só quando já se leram os ficheiros de todos os anos: com menos, uma empresa antiga parecia nova. Em janeiro, o ano novo
    ainda não tem ficheiro: os contratos dele vêm dos que se leem no portal (camaras-novos.json)."""
    from .parlamento import _gravar

    indice, disponiveis = ler(pasta / "camaras.json"), ler(pasta / "contratos.json") or {}
    lidos, anos = {int(a) for a in (indice or {}).get("anos") or {}}, {a["ano"] for a in disponiveis.get("anos") or []}
    if not lidos or not lidos <= anos or any(a < max(lidos) for a in anos - lidos):
        return False
    empresas = ler(pasta / "lupa-empresas.json") or {}
    e, m, c, v = calcular(pasta, eleicoes(), set(empresas.get("empresas") or {}) or None)
    _gravar(pasta / "empresas-camaras.json", e)
    _gravar(pasta / "mudancas.json", m)
    _gravar(pasta / "mercado-camaras.json", c)
    _gravar(pasta / "eleicoes-camaras.json", v)
    print(f"Mandatos: {len(e['empresas'])} empresas com contratos de {CAMARAS_MINIMAS} ou mais câmaras, até {e['ate']}.")
    return True
