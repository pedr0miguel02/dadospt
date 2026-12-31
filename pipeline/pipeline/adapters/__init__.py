"""Adaptadores: um por tipo de fonte, todos com a mesma saída.

Cada adaptador recebe os `parametros` do catálogo e devolve uma `Tabela`:
linhas com as dimensões da fonte (país, unidade...), o período tal como a fonte
o escreve e o valor. `selecionar()` escolhe depois a série pedida pelo catálogo.
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Callable

from .. import periodos
from ..modelos import Observacao
from ..rede import Cliente

log = logging.getLogger("pipeline")


class RespostaInesperada(ValueError):
    """A fonte respondeu, mas não no formato esperado."""


@dataclass
class Linha:
    dimensoes: dict[str, str]
    periodo_bruto: str
    valor: float | None
    provisorio: bool = False
    # A fonte marca o valor como estimativa ou previsão (ex.: estimativa rápida).
    # Regra do projeto: só mostramos valores oficiais publicados, por isso estas
    # linhas são descartadas em `selecionar()`. Quando a fonte publicar o valor
    # definitivo (ou provisório), ele entra normalmente.
    estimativa: bool = False
    quebra: bool = False               # a fonte assinala quebra de série neste período
    # Sem valor porque o resultado é nulo ou não aplicável (sinal "-" do INE):
    # numa soma, conta como zero.
    nulo: bool = False


@dataclass
class Tabela:
    linhas: list[Linha] = field(default_factory=list)
    atualizado_em: str | None = None   # data indicada pela fonte, se existir
    nao_modificado: bool = False       # a fonte disse "nada mudou" (HTTP 304)
    url: str | None = None
    bruto: str | None = None           # resposta original, para auditoria


@dataclass
class Contexto:
    """Informação que alguns adaptadores usam."""

    pasta_catalogo: Path
    desde: datetime | None = None      # para pedidos condicionais (If-Modified-Since)
    series: dict | None = None         # séries já processadas nesta execução (para as derivadas)


Adaptador = Callable[[Cliente, dict, Contexto], Tabela]


def chave_pedido(adaptador: str, parametros: dict) -> str:
    """Identifica um pedido. Séries com a mesma chave partilham um único pedido."""
    return f"{adaptador}:{json.dumps(parametros, sort_keys=True, ensure_ascii=False)}"


def para_numero(texto: object) -> float | None:
    """Converte o valor da fonte. Vazio ou sinais como '..', 'x', '-' → None (nunca zero)."""
    if texto is None:
        return None
    if isinstance(texto, (int, float)):
        return float(texto)
    t = str(texto).strip().replace(" ", "").replace(" ", "")
    if t in {"", "..", ".", "-", "x", "X", "§", "NaN", "nan", "NA", ":"}:
        return None
    if "," in t and "." in t:
        # O separador que aparece por último é o decimal: "1.234,5" ou "1,234.5".
        if t.rfind(",") > t.rfind("."):
            t = t.replace(".", "").replace(",", ".")
        else:
            t = t.replace(",", "")
    else:
        t = t.replace(",", ".")
    try:
        return float(t)
    except ValueError:
        return None


def selecionar(tabela: Tabela, seletor: dict[str, str], freq: str, escala: float = 1.0, aceitar_estimativas: bool = False) -> list[Observacao]:
    """Escolhe as linhas da série pedida e converte-as em observações.

    As estimativas da fonte ficam de fora, salvo com `aceitar_estimativas` (e então vão
    marcadas na observação)."""
    escolhidas = [
        linha for linha in tabela.linhas
        if all(str(linha.dimensoes.get(k)) == str(v) for k, v in seletor.items())
    ]
    if not escolhidas:
        dims = _resumo_dimensoes(tabela)
        raise RespostaInesperada(f"nenhuma linha corresponde ao seletor {seletor}; dimensões disponíveis: {dims}")
    if not aceitar_estimativas:
        escolhidas = [linha for linha in escolhidas if not linha.estimativa]
    if not escolhidas:
        raise RespostaInesperada(f"a fonte só tem estimativas para o seletor {seletor}")
    por_periodo: dict[str, Observacao] = {}
    dims_do_periodo: dict[str, dict[str, str]] = {}
    ambiguos: set[str] = set()
    for linha in escolhidas:
        periodo = periodos.normalizar(linha.periodo_bruto, freq)
        valor = None if linha.valor is None else (linha.valor if escala == 1.0 else float(f"{linha.valor * escala:.12g}"))
        if periodo in dims_do_periodo:
            if dims_do_periodo[periodo] != linha.dimensoes:
                raise RespostaInesperada(
                    f"o seletor {seletor} não chega para isolar uma série: o período {periodo} aparece "
                    f"mais do que uma vez. Dimensões disponíveis: {_resumo_dimensoes(tabela)}"
                )
            # A fonte repetiu o período com as mesmas dimensões. Se o valor for
            # igual, é só repetição; se for diferente, não há forma de saber qual
            # está certo e o período fica de fora (nunca escolhemos à sorte).
            anterior = por_periodo.get(periodo)
            if periodo not in ambiguos and (anterior is None or anterior.valor != valor):
                ambiguos.add(periodo)
                por_periodo.pop(periodo, None)
                log.warning("período %s com valores contraditórios na fonte; fica sem valor", periodo)
            continue
        dims_do_periodo[periodo] = linha.dimensoes
        por_periodo[periodo] = Observacao(
            periodo=periodo, valor=valor, provisorio=linha.provisorio, quebra=linha.quebra,
            estimativa=aceitar_estimativas and linha.estimativa,
        )
    return list(por_periodo.values())


def periodos_estimados(tabela: Tabela, seletor: dict[str, str], freq: str) -> set[str]:
    """Períodos que a fonte publica para a série, mas só como estimativa.

    Ficam de fora em `selecionar()`. A validação usa esta lista para não os tratar como
    períodos em falta: a fonte não os esqueceu, só ainda não tem um valor oficial.
    """
    estimados: set[str] = set()
    oficiais: set[str] = set()
    for linha in tabela.linhas:
        if not all(str(linha.dimensoes.get(k)) == str(v) for k, v in seletor.items()):
            continue
        periodo = periodos.normalizar(linha.periodo_bruto, freq)
        (estimados if linha.estimativa else oficiais).add(periodo)
    return estimados - oficiais


def _resumo_dimensoes(tabela: Tabela, maximo: int = 8) -> dict[str, list[str]]:
    valores: dict[str, set[str]] = {}
    for linha in tabela.linhas:
        for k, v in linha.dimensoes.items():
            valores.setdefault(k, set()).add(str(v))
    return {k: sorted(v)[:maximo] for k, v in valores.items()}


def obter_adaptador(nome: str) -> Adaptador:
    from . import bancomundial, bce, bpstat, derivada, enipssa, eurostat, iefp, ine, manual, ocde, petroleo, sns

    return {
        "ine": ine.obter,
        "bpstat": bpstat.obter,
        "eurostat": eurostat.obter,
        "bce": bce.obter,
        "ocde": ocde.obter,
        "petroleo": petroleo.obter,
        "sns": sns.obter,
        "manual": manual.obter,
        "derivada": derivada.obter,
        "bancomundial": bancomundial.obter,
        "iefp": iefp.obter,
        "enipssa": enipssa.obter,
    }[nome]
