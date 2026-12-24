"""Banco Mundial — API de indicadores (v2, JSON).

Documentação: https://datahelpdesk.worldbank.org/knowledgebase/articles/889392
Licença dos dados: Creative Commons Atribuição 4.0 (catálogo de dados do Banco Mundial).

Usado para os Worldwide Governance Indicators (ex.: controlo da corrupção, GOV_WGI_CC_SC), que o
Banco Mundial calcula e publica para todos os países; o índice de perceção da corrupção da
Transparency International não pode ser usado (licença CC BY-ND 4.0, sem obras derivadas).

Parâmetros no catálogo:
    indicador: código do indicador (ex.: "GOV_WGI_CC_SC")
    paises: lista de códigos ISO de 2 letras do Banco Mundial (ex.: [PT, ES, GR])

Resposta: [ {page, pages, per_page, total, lastupdated}, [ {indicator, country: {id, value},
countryiso3code, date: "2025", value, decimal}, ... ] ]. A dimensão "pais" é o código ISO de 2
letras (o Banco Mundial usa GR para a Grécia, e não EL como o Eurostat).
"""

from __future__ import annotations

import json
import re

from ..rede import Cliente, PedidoInvalido
from . import Contexto, Linha, RespostaInesperada, Tabela

BASE = "https://api.worldbank.org/v2/country/{paises}/indicator/{indicador}"
_CODIGO = re.compile(r"[A-Z0-9_.]{2,40}")


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    indicador = str(parametros.get("indicador") or "")
    paises = [str(p) for p in (parametros.get("paises") or [])]
    if not _CODIGO.fullmatch(indicador) or not paises or not all(re.fullmatch(r"[A-Z]{2,3}", p) for p in paises):
        raise PedidoInvalido("parâmetros 'indicador' ou 'paises' inválidos")
    url = BASE.format(paises=";".join(paises), indicador=indicador)
    linhas: list[Linha] = []
    atualizado = None
    pagina, paginas, brutos = 1, 1, []
    while pagina <= paginas:
        r = cliente.obter(url, params={"format": "json", "per_page": "1000", "page": str(pagina)})
        brutos.append(r.texto)
        try:
            doc = json.loads(r.texto)
        except json.JSONDecodeError as e:
            raise RespostaInesperada(f"Banco Mundial não devolveu JSON: {r.texto[:120]!r}") from e
        if not isinstance(doc, list) or len(doc) < 2 or not isinstance(doc[0], dict):
            mensagem = doc[0].get("message") if isinstance(doc, list) and doc and isinstance(doc[0], dict) else None
            raise RespostaInesperada(f"resposta do Banco Mundial em formato inesperado: {mensagem or r.texto[:160]!r}")
        meta, dados = doc[0], doc[1] or []
        paginas = int(meta.get("pages") or 1)
        atualizado = meta.get("lastupdated") or atualizado
        for o in dados:
            pais = (o.get("country") or {}).get("id")
            periodo = str(o.get("date") or "")
            if not pais or not re.fullmatch(r"\d{4}", periodo):
                continue
            v = o.get("value")
            # A API devolve todos os anos desde 1960, com null nos anos sem valor (antes do início
            # do indicador ou anos em que não foi calculado): esses anos ficam de fora.
            if v is None:
                continue
            linhas.append(Linha(dimensoes={"pais": str(pais)}, periodo_bruto=periodo, valor=float(v)))
        pagina += 1
    if not linhas:
        raise RespostaInesperada(f"o Banco Mundial não devolveu valores para {indicador}")
    return Tabela(linhas=linhas, atualizado_em=atualizado, url=url, bruto="\n".join(brutos))
