"""Leitura comum das respostas SDMX em CSV (usada pela OCDE).

A resposta segue o modelo SDMX: uma coluna por dimensão
(país, medida, frequência...), o período em TIME_PERIOD, o valor em OBS_VALUE e o
estado da observação em OBS_STATUS (lista de códigos SDMX CL_OBS_STATUS).
"""

from __future__ import annotations

import csv
import io

from . import Linha, RespostaInesperada, para_numero

# Colunas que descrevem a observação ou o ficheiro, e não a série.
COLUNAS_NAO_DIMENSAO = {
    "TIME_PERIOD", "OBS_VALUE", "OBS_STATUS", "OBS_CONF", "OBS_PRE_BREAK", "UNIT_MULT", "DECIMALS",
    "BASE_PER", "STRUCTURE", "STRUCTURE_ID", "STRUCTURE_NAME", "DATAFLOW", "ACTION", "KEY", "TITLE_TS",
    "COLLECTION",
}
# CL_OBS_STATUS: P provisório; E estimado e F previsão (não entram, regra do projeto); B quebra de série.
PROVISORIOS = {"P"}
ESTIMATIVAS = {"E", "F"}
QUEBRAS = {"B"}


def ler_csv(texto: str, fonte: str) -> list[Linha]:
    leitor = csv.DictReader(io.StringIO(texto.lstrip("﻿")))
    campos = set(leitor.fieldnames or [])
    if not {"TIME_PERIOD", "OBS_VALUE"} <= campos:
        raise RespostaInesperada(f"CSV da {fonte} sem TIME_PERIOD/OBS_VALUE: {texto[:120]!r}")
    linhas = []
    for reg in leitor:
        estado = (reg.get("OBS_STATUS") or "").strip()
        linhas.append(Linha(
            dimensoes={k: v for k, v in reg.items() if k and k not in COLUNAS_NAO_DIMENSAO and v is not None},
            periodo_bruto=reg["TIME_PERIOD"],
            valor=para_numero(reg.get("OBS_VALUE")),
            provisorio=estado in PROVISORIOS,
            estimativa=estado in ESTIMATIVAS,
            quebra=estado in QUEBRAS,
        ))
    return linhas
