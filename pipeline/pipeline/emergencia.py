"""As chamadas para o 112 que chegam ao INEM: ocorrências e meios de cada dia, e o motivo de cada chamada, mês a mês.

Portal da Transparência do SNS: «Evolução Diária das Ocorrências Pré-Hospitalares por Prioridade», «Evolução Diária dos Acionamentos de
Meios de Emergência Médica» e «Evolução Mensal das Ocorrências Pré-Hospitalares por Tipologia». Valores tal como publicados.

Saída: data/temas/emergencia.json.
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from . import sns
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "emergencia.json"
B_PRIO, B_MEIOS, B_TIPO = "numero-de-ocorrencia-com-prioridade", "acionamentos-de-meios-de-emergencia-medica", "evolucao-mensal-das-ocorrencias-pre-hospitalares-por-tipologia"
INICIO = date(2016, 11, 1)
# Fim do nome de cada campo do portal → chave
PRIORIDADES = {"outras_prioridades": "outras", "prioridade_1": "p1", "prioridade_2": "p2", "prioridade_3": "p3", "prioridade_4": "p4", "prioridade_5": "p5"}
MEIOS = {"_shem": "heli", "_vmer": "vmer", "_tip": "tip", "_siv": "siv", "_aem": "aem", "_mem": "moto", "_umipe": "umipe", "_pem": "pem", "_res": "res", "_ninem": "ninem"}
PREFIXO = "no_de_ocorrencias_com_a_tipologia_"


def por_dia(linhas: list[dict], chave) -> tuple[dict[str, list], int]:
    ultimo = max(date.fromisoformat(str(r["periodo"])[:10]) for r in linhas)
    n = (ultimo - INICIO).days + 1
    out: dict[str, list] = {}
    for r in linhas:
        k = (date.fromisoformat(str(r["periodo"])[:10]) - INICIO).days
        for campo, v in r.items():
            c = chave(campo)
            if c and k >= 0:
                out.setdefault(c, [None] * n)[k] = None if v is None else int(v)
    return out, n


def montar(prio: list[dict], meios: list[dict], tipos: list[dict]) -> dict:
    p, n = por_dia(prio, lambda c: next((k for t, k in PRIORIDADES.items() if t in c), None))
    m, n2 = por_dia(meios, lambda c: next((k for t, k in MEIOS.items() if c.endswith(t)), None))
    n = min(n, n2)
    p, m = ({k: v[:n] for k, v in x.items()} for x in (p, m))
    tipos = sorted(tipos, key=lambda r: str(r["tempo"]))
    nomes = [c for c in tipos[-1] if c.startswith(PREFIXO)]
    return {"inicio": INICIO.isoformat(), "fim": (INICIO + timedelta(days=n - 1)).isoformat(), "prioridades": p, "meios": m,
            "meses": [str(r["tempo"])[:7] for r in tipos], "tipos": {c[len(PREFIXO):]: [int(r[c] or 0) for r in tipos] for c in nomes}}


def conferir(d: dict) -> None:
    if len(d["prioridades"]) != 6 or len(d["meios"]) != 10:
        raise ValueError(f"mudaram os campos: {sorted(d['prioridades'])}, {sorted(d['meios'])}")
    n = len(d["prioridades"]["p1"])
    if n < 3600 or len(d["tipos"]) < 30 or len(d["meses"]) < 160:
        raise ValueError("série curta de mais")
    ultimos = [sum(v[k] or 0 for v in d["prioridades"].values()) for k in range(n - 7, n)]
    if not all(2000 < x < 9000 for x in ultimos):
        raise ValueError(f"totais diários estranhos: {ultimos}")


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=180)
    marcas = {b: sns.alterada(http, b) for b in (B_PRIO, B_MEIOS, B_TIPO)}
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes.get("alteradas") == marcas and not forcar:
        print("Emergência médica: sem dados novos.")
        return False
    dados = montar(*(sns.exportar(http, b) for b in (B_PRIO, B_MEIOS, B_TIPO)))
    conferir(dados)
    if not forcar and all(antes.get(k) == dados[k] for k in dados):
        print("Emergência médica: os valores são os mesmos.")
        return False
    dados = {"alteradas": marcas, "fonte": "Portal da Transparência do SNS, com dados do INEM", "urls": {b: sns.PAGINA.format(b) for b in marcas}, "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **dados}
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Emergência médica: dias até {dados['fim']}, meses até {dados['meses'][-1]}.")
    return True
