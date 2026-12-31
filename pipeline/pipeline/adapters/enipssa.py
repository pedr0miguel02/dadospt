"""Pessoas em situação de sem-abrigo no continente, uma vez por ano (ENIPSSA).

Não pede nada à rede: lê o ficheiro que `python -m pipeline extras` grava a partir dos relatórios da ENIPSSA (pipeline/sem_abrigo.py,
data/temas/sem-abrigo.json). Assim, os relatórios só se descarregam uma vez e a série segue a validação e as revisões do resto do site.

Parâmetros: nenhum. As linhas têm a dimensão «situacao»: total, sem-teto ou sem-casa.
"""

from __future__ import annotations

import json

from ..rede import Cliente, PedidoInvalido
from . import Contexto, Linha, RespostaInesperada, Tabela

SITUACOES = {"total": "total", "sem-teto": "semTeto", "sem-casa": "semCasa"}


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    caminho = contexto.pasta_catalogo.parent / "data" / "temas" / "sem-abrigo.json"
    if not caminho.exists():
        raise PedidoInvalido("ainda não há o ficheiro das pessoas em situação de sem-abrigo (corre `python -m pipeline extras`)")
    anos = json.loads(caminho.read_text(encoding="utf-8")).get("anos") or []
    if not anos:
        raise RespostaInesperada("o ficheiro das pessoas em situação de sem-abrigo não tem anos")
    return Tabela(linhas=[Linha(dimensoes={"situacao": s}, periodo_bruto=str(a["ano"]), valor=float(a[campo])) for a in anos for s, campo in SITUACOES.items()],
                  atualizado_em=anos[-1].get("publicado"), url=anos[-1]["url"], bruto=None)
