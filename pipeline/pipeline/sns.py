"""Portal da Transparência do SNS: consultas somadas no próprio portal (API v2.1), para não transferir as bases de dados inteiras."""

from __future__ import annotations

import json
from urllib.parse import urlencode

from .rede import Cliente

API = "https://transparencia.sns.gov.pt/api/explore/v2.1/catalog/datasets/"
PAGINA = "https://transparencia.sns.gov.pt/explore/dataset/{}/"
MAXIMO = 20000  # linhas por consulta agrupada


def alterada(http: Cliente, base: str) -> str:
    """Quando a base de dados foi alterada pela última vez, segundo o portal."""
    return json.loads(http.obter(API + base).texto)["metas"]["default"]["data_processed"]


def somar(http: Cliente, base: str, campos: list[str], por: list[str], onde: str | None = None) -> list[dict]:
    """As somas de cada campo por grupo. Falha se a resposta vier cortada, em vez de guardar meia base de dados."""
    q = {"select": ",".join(f"sum({c}) as {c}" for c in campos), "group_by": ",".join(por), "limit": MAXIMO}
    if onde:
        q["where"] = onde
    r = json.loads(http.obter(f"{API}{base}/records?{urlencode(q)}").texto)
    if len(r["results"]) != r["total_count"]:
        raise ValueError(f"{base}: resposta cortada ({len(r['results'])} de {r['total_count']})")
    return r["results"]


def ultimo_periodo(http: Cliente, base: str, campo: str = "periodo") -> str:
    r = json.loads(http.obter(f"{API}{base}/records?{urlencode({'select': f'max({campo}) as m', 'limit': 1})}").texto)
    return str(r["results"][0]["m"])[:10]


def exportar(http: Cliente, base: str, onde: str | None = None) -> list[dict]:
    """Todas as linhas de uma base de dados (ou as que cumprem a condição)."""
    return json.loads(http.obter(f"{API}{base}/exports/json" + (f"?{urlencode({'where': onde})}" if onde else "")).texto)
