"""OCDE — OECD Data Explorer (SDMX), resposta em CSV.

Documentação: https://gitlab.algobank.oecd.org/public-documentation/dotstat-migration/-/raw/main/OECD_Data_API_documentation.pdf
Pedido: https://sdmx.oecd.org/public/rest/data/<fluxo>/<chave>?format=csvfile

Parâmetros no catálogo:
    fluxo: agência, estrutura e versão (ex.: "OECD.ECO.MPD,DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES,1.0")
    chave: chave da série, dimensões separadas por pontos (ex.: "PRT+ESP.Q.HPI_YDH.IX")
    inicio: opcional, primeiro período (ex.: "1990-Q1")
"""

from __future__ import annotations

from ..rede import Cliente, PedidoInvalido
from . import Contexto, Tabela
from .sdmx import ler_csv

BASE = "https://sdmx.oecd.org/public/rest/data"


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    fluxo, chave = parametros.get("fluxo"), parametros.get("chave")
    if not fluxo or not chave:
        raise PedidoInvalido("parâmetros 'fluxo' e 'chave' são obrigatórios")
    params = {"format": "csvfile"}
    if parametros.get("inicio"):
        params["startPeriod"] = str(parametros["inicio"])
    r = cliente.obter(f"{BASE}/{fluxo}/{chave}", params=params)
    return Tabela(linhas=ler_csv(r.texto, "OCDE"), url=r.url, bruto=r.texto)
