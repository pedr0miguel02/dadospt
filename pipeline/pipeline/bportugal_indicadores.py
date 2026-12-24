"""Indicadores do Banco de Portugal sem página própria no site: cópias guardadas dos valores.

A lista está em catalogo/bportugal-indicadores.json, escolhida à mão: cada indicador é uma série do
BPstat (https://bpstat.bportugal.pt), com nome, tema e assunto. As séries parecidas formam grupos
(ex.: os novos créditos ao consumo por tipo), que o site mostra como um só indicador.

    python -m pipeline bportugal                # atualiza as cópias que o Banco de Portugal mudou
    python -m pipeline bportugal --minutos 5

As cópias ficam em data/bportugal/<série>.json, com os valores tal como o BPstat os publica, os
períodos no formato do site (2026-11, 2026-Q3, 2026) e as escolhas da série (unidade, métrica,
periodicidade, fonte). Os metadados de todas as séries pedem-se de uma vez; só se pedem outra vez
os valores das séries que o BPstat atualizou desde a última leitura (obs_updated_at). O site mostra
a cópia logo que a página abre e confirma no BPstat se já há valores mais recentes.

Fonte: Banco de Portugal, BPstat. Reutilização autorizada com indicação da fonte e sem alterar a
informação.
"""

from __future__ import annotations

import json
import os
import tempfile
import time
from datetime import date, datetime, timezone
from pathlib import Path

from . import periodos
from .adapters import jsonstat
from .adapters.bpstat import BASE, classificar_estado
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

CATALOGO = Path("catalogo") / "bportugal-indicadores.json"
PASTA = Path("data") / "bportugal"
FREQUENCIAS = {"Mensal": "mensal", "Trimestral": "trimestral", "Semestral": "semestral", "Anual": "anual"}
# Dimensões do BPstat que se guardam (pelo nome), para a ficha técnica e a unidade
DIMENSOES = {"Unidade de medida": "unidade", "Periodicidade": "periodicidade", "Métrica": "metrica", "Fonte": "entidade"}
POR_PEDIDO = 40


def _gravar(caminho: Path, dados: dict) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=caminho.parent, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
    os.chmod(tmp, 0o644)
    os.replace(tmp, caminho)


def _ler(caminho: Path) -> dict | None:
    try:
        return json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def ler_catalogo(raiz: Path) -> dict[str, dict]:
    return json.loads((raiz / CATALOGO).read_text(encoding="utf-8"))["indicadores"]


def compactar(doc: dict, meta: dict) -> dict | None:
    """Valores de uma série (JSON-stat do BPstat) no formato das cópias; None se a periodicidade não servir."""
    ds = jsonstat.dataset(doc)
    escolhas: dict[str, str] = {}
    for d in ds.get("id") or []:
        dim = ds["dimension"][d]
        chave = DIMENSOES.get(dim.get("label", ""))
        if chave:
            cats = dim.get("category") or {}
            indice = cats.get("index") or {}
            codigos = indice if isinstance(indice, list) else sorted(indice, key=lambda k: indice[k])
            if len(codigos) == 1:
                escolhas[chave] = (cats.get("label") or {}).get(codigos[0], codigos[0])
    freq = FREQUENCIAS.get(escolhas.get("periodicidade", ""))
    if not freq:
        return None
    pontos = []
    for linha in jsonstat.linhas(doc, "reference_date", classificar_estado):
        # Só valores oficiais: as estimativas não se guardam (regra do projeto)
        if linha.valor is None or linha.estimativa:
            continue
        try:
            d = date.fromisoformat(str(linha.periodo_bruto)[:10])
        except ValueError:
            continue
        sinais = ("p" if linha.provisorio else "") + ("b" if linha.quebra else "")
        pontos.append([periodos.de_data(d, freq), linha.valor, sinais])
    pontos.sort(key=lambda p: periodos.chave(p[0], freq))
    return {
        "serie": str(meta["id"]),
        "titulo": meta.get("label", ""),
        "descricao": meta.get("description", ""),
        "freq": freq,
        **escolhas,
        "atualizado": meta.get("obs_updated_at", ""),
        "pontos": pontos,
    }


def atualizar(raiz: Path, minutos: float = 5, cliente_fabrica=Cliente) -> dict:
    """Atualiza as cópias das séries que o BPstat atualizou desde a última leitura."""
    fim = time.monotonic() + minutos * 60
    catalogo = ler_catalogo(raiz)
    contas = {"series": len(catalogo), "gravadas": 0, "iguais": 0, "sem_valores": 0, "sem_resposta": 0, "retiradas": 0}
    pasta = raiz / PASTA
    for f in pasta.glob("*.json") if pasta.exists() else []:
        if f.stem not in catalogo:
            f.unlink()
            contas["retiradas"] += 1
    ids = list(catalogo)
    with cliente_fabrica() as cliente:
        metas: dict[str, dict] = {}
        for i in range(0, len(ids), POR_PEDIDO):
            r = cliente.obter(f"{BASE}/series/", params={"lang": "PT", "series_ids": ",".join(ids[i:i + POR_PEDIDO])})
            for m in json.loads(r.texto):
                metas[str(m["id"])] = m
        for serie in ids:
            if time.monotonic() > fim:
                break
            meta = metas.get(serie)
            if not meta:
                contas["sem_resposta"] += 1
                continue
            atual = _ler(pasta / f"{serie}.json")
            if atual and atual.get("atualizado") == meta.get("obs_updated_at"):
                contas["iguais"] += 1
                continue
            dominio, dataset = (meta.get("domain_ids") or [None])[0], meta.get("dataset_id")
            try:
                r = cliente.obter(f"{BASE}/domains/{dominio}/datasets/{dataset}/", params={"lang": "PT", "series_ids": serie})
                dados = compactar(json.loads(r.texto), meta)
            except (FonteIndisponivel, PedidoInvalido, ValueError, KeyError):
                contas["sem_resposta"] += 1
                continue
            if not dados or not dados["pontos"]:
                contas["sem_valores"] += 1
                continue
            dados["lido"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            _gravar(pasta / f"{serie}.json", dados)
            contas["gravadas"] += 1
    return contas
