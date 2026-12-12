"""Onde encontrar cada série do INE no quadro do próprio INE.

A ligação da fonte (www.ine.pt/xurl/indx/<indicador>) abre o quadro do INE com as escolhas por
omissão (em geral, o total e as primeiras categorias). Quando a série do site é uma categoria
mais fina (ex.: as rendas dentro do índice de preços no consumidor), o leitor não a encontra
sem mudar as condições de seleção. Este módulo lê, nos metadados do INE, os nomes das dimensões
e das categorias escolhidas por cada série (o `seletor` do catálogo) e grava-os em
`catalogo/na-fonte-ine.json`, que o site mostra na ficha técnica.

    python -m pipeline na-fonte            # só as séries que ainda não estão no ficheiro
    python -m pipeline na-fonte --tudo     # refaz o ficheiro todo

Correr depois de acrescentar séries do INE ao catálogo.
"""

from __future__ import annotations

import json
from pathlib import Path

from . import catalogo
from .rede import Cliente

URL_META = "https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp"


def _metadados(cliente: Cliente, varcd: str) -> tuple[dict[str, str], dict[str, dict[str, str]]]:
    """(nome de cada dimensão, {dimensão: {código: nome da categoria}})."""
    r = cliente.obter(URL_META, params={"varcd": varcd, "lang": "PT"})
    dados = json.loads(r.texto)
    x = dados[0] if isinstance(dados, list) else dados
    dims = x["Dimensoes"]
    nomes = {d["dim_num"]: d["abrv"] for d in dims["Descricao_Dim"]}
    categorias: dict[str, dict[str, str]] = {}
    for bloco in dims["Categoria_Dim"]:
        for lista in bloco.values():
            for c in lista:
                categorias.setdefault(c["dim_num"], {})[c["cat_id"]] = c["categ_dsg"]
    return nomes, categorias


def gerar(raiz: Path, tudo: bool = False) -> tuple[int, list[str]]:
    destino = raiz / "catalogo" / "na-fonte-ine.json"
    atual: dict = {} if tudo or not destino.exists() else json.loads(destino.read_text(encoding="utf-8"))
    definicoes = [d for d in catalogo.carregar(raiz / "catalogo" / "series.yaml")
                  if d.fonte.adaptador == "ine" and not d.por_confirmar]
    ids = {d.id for d in definicoes}
    resultado = {k: v for k, v in atual.items() if k in ids}
    falta = [d for d in definicoes if d.id not in resultado]
    problemas: list[str] = []
    cache: dict[str, tuple[dict[str, str], dict[str, dict[str, str]]] | None] = {}
    with Cliente() as cliente:
        for d in falta:
            varcd = str(d.fonte.parametros.get("varcd"))
            if varcd not in cache:
                try:
                    cache[varcd] = _metadados(cliente, varcd)
                except Exception as e:  # noqa: BLE001 - uma falha não pára as outras séries
                    cache[varcd] = None
                    problemas.append(f"{varcd}: {e}")
            meta = cache[varcd]
            if meta is None:
                continue
            nomes, categorias = meta
            escolhas = []
            for chave, codigo in (d.fonte.seletor or {}).items():
                num = "2" if chave == "geocod" else chave.removeprefix("dim_")
                rotulo = categorias.get(num, {}).get(str(codigo))
                if not rotulo or num not in nomes:
                    problemas.append(f"{d.id}: sem nome para {chave}={codigo}")
                    continue
                escolhas.append({"dimensao": nomes[num], "categoria": rotulo, "codigo": str(codigo)})
            resultado[d.id] = {"indicador": varcd, "escolhas": escolhas}
    ordenado = dict(sorted(resultado.items()))
    destino.write_text(json.dumps(ordenado, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return len(falta), problemas
