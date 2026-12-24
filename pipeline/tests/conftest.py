"""Utilitários comuns aos testes.

NOTA: todos os valores numéricos nos testes são FICTÍCIOS. Servem só para
verificar o comportamento do código e nunca são publicados.
"""

from __future__ import annotations

import pytest

from pipeline.modelos import Definicao, Observacao


def definicao(**extra) -> Definicao:
    base = dict(
        id="teste.serie",
        slug="serie-de-teste",
        nome="Série de teste",
        pergunta="Funciona?",
        tema="economia",
        unidade="%",
        tipo_valor="taxa",
        frequencia="mensal",
        polaridade="menos_melhor",
        atraso_tipico_dias=30,
        validacao={"minimo": -50, "maximo": 50},
        fonte={"adaptador": "eurostat", "entidade": "Teste", "parametros": {"dataset": "x"}, "citacao": "Fonte de teste"},
        por_confirmar=False,
    )
    base.update(extra)
    return Definicao.model_validate(base)


def obs(pares: list[tuple[str, float | None]]) -> list[Observacao]:
    return [Observacao(periodo=p, valor=v) for p, v in pares]


def mensais(inicio_ano: int, valores: list[float]) -> list[Observacao]:
    resultado = []
    ano, mes = inicio_ano, 1
    for v in valores:
        resultado.append(Observacao(periodo=f"{ano}-{mes:02d}", valor=v))
        mes += 1
        if mes == 13:
            ano, mes = ano + 1, 1
    return resultado


@pytest.fixture
def d_mensal() -> Definicao:
    return definicao()
