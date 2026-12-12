"""Banco de Portugal — API do BPstat (JSON-stat).

Documentação oficial: https://bpstat.bportugal.pt/data/docs/ (a ler na Fase 0).
Exemplos usados como referência: https://github.com/carlosefr/bpstat-api-scripts

Parâmetros no catálogo:
    serie: identificador da série no BPstat (ex.: "12518356")
    dominio, dataset: opcionais; se faltarem, são descobertos pelos metadados da série
    dimensao_tempo: opcional; por omissão "reference_date"
    inicio: opcional, primeiro dia a guardar (ex.: "1999-01-01"); o BPstat não filtra no pedido,
            por isso as linhas anteriores descartam-se aqui (séries diárias longas pesam no site)

Fluxo: 1) metadados da série → domínio, dataset e data de atualização;
2) observações do dataset filtradas pela série, em JSON-stat.
Confirmado com respostas reais na Fase 0 (out. 2026). As datas vêm como
"2026-06-30" (último dia do período); a dívida tem valores anuais (31 dez.)
até 1999 e trimestrais depois.
"""

from __future__ import annotations

import json
import re

from ..rede import Cliente, PedidoInvalido
from . import Contexto, RespostaInesperada, Tabela, jsonstat

BASE = "https://bpstat.bportugal.pt/data/v1"
# O domínio e o dataset entram no caminho do URL: só letras, algarismos, "-" e "_".
_IDENTIFICADOR = re.compile(r"[A-Za-z0-9_-]{1,64}")


def classificar_estado(estado: object) -> tuple[bool, bool]:
    """(provisório, estimativa) para os estados do BPstat.

    A API não documenta os códigos. Na Fase 0 (out. 2026), 1 722 observações de
    sete domínios vieram todas com "F", incluindo valores acabados de publicar:
    é o estado normal, NÃO "forecast" como no SDMX. Se aparecer "P" ou "E",
    lê-se como provisório e estimado (convenção SDMX); confirmar quando surgir.
    """
    t = str(estado or "").strip().upper()
    return t == "P", t == "E"


def _json(texto: str, o_que: str):
    try:
        return json.loads(texto)
    except json.JSONDecodeError as e:
        raise RespostaInesperada(f"BPstat não devolveu JSON em {o_que}: {texto[:120]!r}") from e


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    serie = str(parametros.get("serie") or "")
    if not serie:
        raise PedidoInvalido("parâmetro 'serie' em falta")

    # Os metadados da série dizem o domínio, o dataset e quando ESTA série foi
    # atualizada (obs_updated_at); a data do dataset mistura todas as séries.
    r = cliente.obter(f"{BASE}/series/", params={"lang": "PT", "series_ids": serie})
    meta = _json(r.texto, "metadados")
    if not isinstance(meta, list) or not meta:
        raise RespostaInesperada(f"série {serie} não encontrada nos metadados do BPstat")
    dominio = parametros.get("dominio") or meta[0]["domain_ids"][0]
    dataset = parametros.get("dataset") or meta[0]["dataset_id"]
    atualizado = meta[0].get("obs_updated_at")
    for nome, valor in (("domínio", dominio), ("dataset", dataset)):
        if not _IDENTIFICADOR.fullmatch(str(valor)):
            raise RespostaInesperada(f"{nome} do BPstat com formato inesperado: {str(valor)[:40]!r}")

    r = cliente.obter(
        f"{BASE}/domains/{dominio}/datasets/{dataset}/",
        params={"lang": "PT", "series_ids": serie},
    )
    doc = _json(r.texto, "observações")
    linhas = jsonstat.linhas(doc, parametros.get("dimensao_tempo", "reference_date"), classificar_estado)
    if parametros.get("inicio"):
        inicio = str(parametros["inicio"])
        linhas = [x for x in linhas if x.periodo_bruto >= inicio]
    return Tabela(
        linhas=linhas,
        atualizado_em=atualizado or jsonstat.atualizado_em(doc),
        url=r.url,
        bruto=r.texto,
    )
