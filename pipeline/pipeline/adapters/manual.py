"""Séries introduzidas à mão (ex.: salário mínimo, fixado por diploma uma vez por ano).

Ficheiro CSV em catalogo/manual/<nome>.csv com as colunas:
    periodo,valor,fonte_url,nota

Cada linha TEM de ter `fonte_url` (o link para o diploma ou publicação oficial).
Linhas sem fonte são recusadas — um valor sem fonte não entra no site.
"""

from __future__ import annotations

import csv
from pathlib import Path

from ..rede import Cliente, PedidoInvalido
from . import Contexto, Linha, RespostaInesperada, Tabela, para_numero

COLUNAS = {"periodo", "valor", "fonte_url"}


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    nome = parametros.get("ficheiro")
    if not nome:
        raise PedidoInvalido("parâmetro 'ficheiro' em falta")
    caminho = (contexto.pasta_catalogo / "manual" / nome).resolve()
    if contexto.pasta_catalogo.resolve() not in caminho.parents:
        raise PedidoInvalido("o ficheiro manual tem de estar em catalogo/manual/")
    if not caminho.exists():
        raise PedidoInvalido(f"ficheiro manual não existe: {caminho.name}")

    texto = caminho.read_text(encoding="utf-8")
    leitor = csv.DictReader(line for line in texto.splitlines() if not line.startswith("#"))
    if not leitor.fieldnames or not COLUNAS.issubset(leitor.fieldnames):
        raise RespostaInesperada(f"{caminho.name}: colunas obrigatórias {sorted(COLUNAS)}")

    linhas: list[Linha] = []
    for n, reg in enumerate(leitor, start=2):
        if not (reg.get("fonte_url") or "").startswith("https://"):
            raise RespostaInesperada(f"{caminho.name}, linha {n}: falta o link https para a fonte oficial")
        valor = para_numero(reg.get("valor"))
        if valor is None:
            raise RespostaInesperada(f"{caminho.name}, linha {n}: valor vazio ou inválido")
        linhas.append(Linha(dimensoes={}, periodo_bruto=reg["periodo"], valor=valor))
    return Tabela(linhas=linhas, atualizado_em=None, url=None, bruto=texto)
