"""Desemprego registado no IEFP: o total do país (e do continente e das regiões autónomas) mês a mês.

Não pede nada à rede: lê o ficheiro que `python -m pipeline extras` grava a partir dos ficheiros mensais do IEFP
(pipeline/desemprego_registado.py, data/autarquias/desemprego-registado.json). Assim, os 160 e tal ficheiros do IEFP
só se descarregam uma vez e a série segue a validação e as revisões do resto do site.

Parâmetros: {"zona": "portugal" | "continente" | "acores" | "madeira"}.
"""

from __future__ import annotations

import json

from ..rede import Cliente, PedidoInvalido
from . import Contexto, Linha, RespostaInesperada, Tabela

ZONAS = {"portugal", "continente", "acores", "madeira"}


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    zona = parametros.get("zona", "portugal")
    if zona not in ZONAS:
        raise PedidoInvalido(f"zona desconhecida: {zona}")
    caminho = contexto.pasta_catalogo.parent / "data" / "autarquias" / "desemprego-registado.json"
    if not caminho.exists():
        raise PedidoInvalido("ainda não há o ficheiro do desemprego registado (corre `python -m pipeline extras`)")
    texto = caminho.read_text(encoding="utf-8")
    dados = json.loads(texto)
    pais = dados.get("pais") or {}
    if not pais:
        raise RespostaInesperada("o ficheiro do desemprego registado não tem os totais do país")
    linhas = [Linha(dimensoes={"zona": z}, periodo_bruto=mes, valor=float(v[z]))
              for mes, v in sorted(pais.items()) for z in ZONAS if v.get(z) is not None]
    return Tabela(linhas=linhas, atualizado_em=dados.get("atualizado"), url=dados.get("pagina"), bruto=None)
