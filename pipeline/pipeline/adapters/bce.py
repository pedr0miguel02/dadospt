"""BCE — ECB Data Portal (SDMX), resposta em CSV.

Documentação: https://data.ecb.europa.eu/help/api/data
Pedido: https://data-api.ecb.europa.eu/service/data/<fluxo>/<chave>?format=csvdata

Parâmetros no catálogo:
    fluxo: ex.: "FM"
    chave: chave da série, dimensões separadas por pontos (ex.: "M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA")
    inicio: opcional, primeiro período (ex.: "1999-01")

Usa If-Modified-Since: se nada mudou desde a última verificação, o BCE responde
304 e não descarregamos nada.
"""

from __future__ import annotations

import csv
import io
from email.utils import format_datetime, parsedate_to_datetime

from ..rede import Cliente, PedidoInvalido
from . import Contexto, Linha, RespostaInesperada, Tabela, para_numero

BASE = "https://data-api.ecb.europa.eu/service/data"
COLUNAS_NAO_DIMENSAO = {"TIME_PERIOD", "OBS_VALUE", "OBS_STATUS", "OBS_CONF", "KEY"}
ESTADOS_PROVISORIOS = {"P"}
# Estimativas e previsões (lista SDMX CL_OBS_STATUS), que não entram.
ESTADOS_ESTIMATIVA = {"E", "F"}


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    fluxo, chave = parametros.get("fluxo"), parametros.get("chave")
    if not fluxo or not chave:
        raise PedidoInvalido("parâmetros 'fluxo' e 'chave' são obrigatórios")
    params = {"format": "csvdata"}
    if parametros.get("inicio"):
        params["startPeriod"] = str(parametros["inicio"])
    cabecalhos = {}
    if contexto.desde is not None:
        cabecalhos["If-Modified-Since"] = format_datetime(contexto.desde, usegmt=True)

    r = cliente.obter(f"{BASE}/{fluxo}/{chave}", params=params, cabecalhos=cabecalhos)
    if r.nao_modificado:
        return Tabela(nao_modificado=True, url=r.url)

    leitor = csv.DictReader(io.StringIO(r.texto))
    if not leitor.fieldnames or "TIME_PERIOD" not in leitor.fieldnames or "OBS_VALUE" not in leitor.fieldnames:
        raise RespostaInesperada(f"CSV do BCE sem TIME_PERIOD/OBS_VALUE: {r.texto[:120]!r}")
    linhas = [
        Linha(
            dimensoes={k: v for k, v in reg.items() if k not in COLUNAS_NAO_DIMENSAO and v is not None},
            periodo_bruto=reg["TIME_PERIOD"],
            valor=para_numero(reg.get("OBS_VALUE")),
            provisorio=(reg.get("OBS_STATUS") or "").strip() in ESTADOS_PROVISORIOS,
            estimativa=(reg.get("OBS_STATUS") or "").strip() in ESTADOS_ESTIMATIVA,
        )
        for reg in leitor
        # Nas séries diárias, o BCE às vezes traz também os fins de semana, sem valor (estado «M»): não são dias com dados
        if not (str(chave).startswith("D.") and (reg.get("OBS_STATUS") or "").strip() == "M" and not (reg.get("OBS_VALUE") or "").strip())
    ]

    atualizado = None
    if r.cabecalhos.get("last-modified"):
        try:
            atualizado = parsedate_to_datetime(r.cabecalhos["last-modified"]).date().isoformat()
        except (TypeError, ValueError):
            atualizado = None
    return Tabela(linhas=linhas, atualizado_em=atualizado, url=r.url, bruto=r.texto)
