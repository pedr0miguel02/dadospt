"""Leitor de JSON-stat 2.0, o formato usado pelo Eurostat e pelo BPstat.

Um dataset JSON-stat é um cubo: uma lista de dimensões (país, unidade, tempo...)
e um vetor de valores em ordem "row-major" (a última dimensão varia mais depressa).
Este leitor transforma o cubo em linhas simples.
"""

from __future__ import annotations

from itertools import product
from typing import Any, Callable

from . import Linha, RespostaInesperada, para_numero

NOMES_TEMPO = ("time", "TIME_PERIOD", "reference_date", "date", "Time", "tempo")
ESTADOS_PROVISORIOS = {"p", "P", "pr", "provisional"}
# Estimativas e previsões, que não entram (ver Linha.estimativa).
# Eurostat: e = estimated, f = forecast, s = Eurostat estimate, i = valor imputado
# pelo Eurostat ou por outra entidade recetora. No IHPC, "e" marca a estimativa
# rápida do último mês (confirmado na Fase 0, out. 2026). Os códigos começados
# por "|" (|C confidencial, |N não publicável) também não entram.
ESTADOS_ESTIMATIVA = {"e", "f", "s", "i", "E", "F", "estimated", "forecast"}
# Limite de células do cubo: as respostas reais têm no máximo algumas centenas de
# milhares; acima disto a resposta está avariada e percorrê-la levaria horas.
MAXIMO_CELULAS = 5_000_000


def classificar_estado(estado: object) -> tuple[bool, bool]:
    """(provisório, estimativa) a partir do estado de uma observação.

    O Eurostat pode combinar códigos de uma letra (ex.: "bp" = quebra de série
    e provisório; "ep" = estimado e provisório).
    """
    t = str(estado or "").strip()
    if not t:
        return False, False
    if t in ESTADOS_PROVISORIOS:
        return True, False
    if t in ESTADOS_ESTIMATIVA or t.startswith("|"):
        return False, True
    if len(t) <= 4 and t.isalpha() and t.islower():
        return "p" in t, any(c in t for c in "efsi")
    return False, False


def _categorias(dimensao: dict[str, Any]) -> list[str]:
    categoria = dimensao.get("category", {})
    indice = categoria.get("index")
    if isinstance(indice, list):
        return [str(c) for c in indice]
    if isinstance(indice, dict):
        return [str(c) for c, _ in sorted(indice.items(), key=lambda kv: kv[1])]
    rotulos = categoria.get("label", {})
    if len(rotulos) == 1:
        return [str(next(iter(rotulos)))]
    raise RespostaInesperada("dimensão sem índice de categorias")


def _valor_em(valores: Any, i: int) -> Any:
    if isinstance(valores, list):
        return valores[i] if i < len(valores) else None
    if isinstance(valores, dict):
        return valores.get(str(i))
    return valores  # um único valor para todas as células (ex.: status "p")


def dataset(documento: dict[str, Any]) -> dict[str, Any]:
    """Devolve o dataset, aceitando também o formato antigo (bundle) e coleções com um dataset."""
    if documento.get("class") == "dataset" or "dimension" in documento and "value" in documento:
        return documento
    if documento.get("class") == "collection":
        itens = documento.get("link", {}).get("item", [])
        datasets = [i for i in itens if i.get("class") == "dataset"]
        if len(datasets) == 1:
            return datasets[0]
    if len(documento) == 1:
        unico = next(iter(documento.values()))
        if isinstance(unico, dict) and "dimension" in unico:
            return unico
    raise RespostaInesperada("não encontrei um dataset JSON-stat na resposta")


def dimensao_tempo(ds: dict[str, Any], preferida: str | None = None) -> str:
    ids: list[str] = ds.get("id") or list(ds["dimension"].keys())
    if preferida:
        if preferida not in ids:
            raise RespostaInesperada(f"dimensão de tempo {preferida!r} não existe; dimensões: {ids}")
        return preferida
    papel = ds.get("role", {}).get("time")
    if papel:
        return papel[0]
    for nome in NOMES_TEMPO:
        if nome in ids:
            return nome
    raise RespostaInesperada(f"não encontrei a dimensão de tempo; dimensões: {ids}")


def tem_quebra(estado: object) -> bool:
    """Eurostat: "b" = quebra de série (sozinho ou combinado, ex.: "bp")."""
    t = str(estado or "").strip()
    return len(t) <= 4 and t.isalpha() and t.islower() and "b" in t


def linhas(
    documento: dict[str, Any],
    tempo: str | None = None,
    classificar: Callable[[object], tuple[bool, bool]] = classificar_estado,
) -> list[Linha]:
    ds = dataset(documento)
    ids: list[str] = ds.get("id") or list(ds["dimension"].keys())
    tamanhos: list[int] = ds.get("size") or [len(_categorias(ds["dimension"][d])) for d in ids]
    categorias = [_categorias(ds["dimension"][d]) for d in ids]
    if [len(c) for c in categorias] != list(tamanhos):
        raise RespostaInesperada("tamanhos das dimensões não batem certo com as categorias")
    celulas = 1
    for n in tamanhos:
        celulas *= n
    if celulas > MAXIMO_CELULAS:
        raise RespostaInesperada(f"cubo JSON-stat com {celulas} células (máximo {MAXIMO_CELULAS})")
    nome_tempo = dimensao_tempo(ds, tempo)
    valores = ds.get("value", [])
    estados = ds.get("status")

    resultado: list[Linha] = []
    for i, combinacao in enumerate(product(*categorias)):
        bruto = _valor_em(valores, i)
        if bruto is None:
            continue  # célula vazia: não existe valor nesta combinação
        dims = dict(zip(ids, combinacao))
        periodo = dims.pop(nome_tempo)
        estado = _valor_em(estados, i) if estados is not None else None
        provisorio, estimativa = classificar(estado)
        resultado.append(
            Linha(
                dimensoes=dims,
                periodo_bruto=periodo,
                valor=para_numero(bruto),
                provisorio=provisorio,
                estimativa=estimativa,
                quebra=tem_quebra(estado),
            )
        )
    return resultado


def atualizado_em(documento: dict[str, Any]) -> str | None:
    try:
        return dataset(documento).get("updated")
    except RespostaInesperada:
        return None
