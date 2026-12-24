"""Eurostat — API de estatísticas (JSON-stat 2.0).

Documentação: https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-getting-started

Parâmetros no catálogo:
    dataset: código do dataset (ex.: "prc_hicp_manr")
    filtros: dicionário de filtros por dimensão; listas pedem vários valores
             (ex.: {"geo": ["PT", "ES", "EU27_2020"], "coicop": "CP00"})

O Eurostat pede um pedido de cada vez e pode responder de forma assíncrona a
pedidos grandes (aviso 413). Nesse caso tratamos como indisponibilidade
temporária: a próxima execução volta a tentar.
"""

from __future__ import annotations

import json

from ..rede import Cliente, FonteIndisponivel, PedidoInvalido
from . import Contexto, RespostaInesperada, Tabela, jsonstat

BASE = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    dataset = parametros.get("dataset")
    if not dataset:
        raise PedidoInvalido("parâmetro 'dataset' em falta")
    params: list[tuple[str, str]] = [("format", "JSON"), ("lang", "EN")]
    for chave, valor in (parametros.get("filtros") or {}).items():
        for v in valor if isinstance(valor, list) else [valor]:
            params.append((chave, str(v)))

    r = cliente.obter(BASE + dataset, params=params)
    try:
        doc = json.loads(r.texto)
    except json.JSONDecodeError as e:
        raise RespostaInesperada(f"Eurostat não devolveu JSON: {r.texto[:120]!r}") from e

    aviso = doc.get("warning") if isinstance(doc, dict) else None
    if aviso and str(aviso.get("status")) == "413":
        raise FonteIndisponivel(f"Eurostat respondeu de forma assíncrona: {aviso.get('label')}")
    erro = doc.get("error") if isinstance(doc, dict) else None
    if erro:
        raise PedidoInvalido(f"Eurostat recusou o pedido: {erro}")

    return Tabela(
        linhas=jsonstat.linhas(doc, parametros.get("dimensao_tempo")),
        atualizado_em=jsonstat.atualizado_em(doc),
        url=r.url,
        bruto=r.texto,
    )
