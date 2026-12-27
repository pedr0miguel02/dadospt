"""Transplantes e doação de órgãos (página /internamentos), por órgão e por trimestre, desde 2011.

Portal da Transparência do SNS, com dados do Instituto Português do Sangue e da Transplantação: órgãos colhidos, órgãos transplantados e
dadores falecidos e vivos (incluindo os sequenciais, que recebem um fígado e dão o seu). Todo o país.
Saída: data/temas/transplantes.json.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente
from .sns import exportar

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "transplantes.json"
FEITOS, COLHIDOS, DADORES = "orgaos-colhidos-e-transplantados", "orgaos-colhidos", "dadores-vivos-e-falecidos"
C_FEITOS, C_COLHIDOS = "no_orgaos_transplantados", "no_orgaos_colhidos_dador_falecido_vivo_e_sequencial"
ORGAOS = ["Rim", "Fígado", "Pulmão", "Coração", "Pâncreas"]


def trimestre(t: str) -> str:
    """«4º Trimestre/2025» → «2025-T4»."""
    m = re.fullmatch(r"\s*([1-4])\D+(\d{4})\s*", t)
    if not m:
        raise ValueError(f"transplantes: trimestre desconhecido, «{t}»")
    return f"{m[2]}-T{m[1]}"


def montar(feitos: list[dict], colhidos: list[dict], dadores: list[dict]) -> dict:
    ts = sorted({trimestre(r["trimestre"]) for r in feitos})
    por = lambda l, c: {(r["orgao"].strip(), trimestre(r["trimestre"])): round(r[c] or 0) for r in l}  # noqa: E731
    f, c, d = por(feitos, C_FEITOS), por(colhidos, C_COLHIDOS), {trimestre(r["trimestre"]): r for r in dadores}
    if {o for o, _ in f} != set(ORGAOS):
        raise ValueError(f"transplantes: órgãos diferentes do esperado, {sorted({o for o, _ in f})}")
    return {
        "trimestres": ts, "orgaos": ORGAOS, "feitos": [[f[(o, t)] for t in ts] for o in ORGAOS], "colhidos": [[c[(o, t)] for t in ts] for o in ORGAOS],
        "falecidos": [d[t]["no_total_de_dadores_dador_falecido"] for t in ts], "vivos": [d[t]["no_total_de_dadores_dador_vivo"] for t in ts],
    }


def conferir(d: dict) -> None:
    n = len(d["trimestres"])
    if n < 60 or d["trimestres"][0] != "2011-T1" or [int(t[:4]) * 4 + int(t[-1]) for t in d["trimestres"]] != list(range(2011 * 4 + 1, 2011 * 4 + 1 + n)):
        raise ValueError("transplantes: faltam trimestres")
    for i, t in enumerate(d["trimestres"]):
        s, c = sum(l[i] for l in d["feitos"]), sum(l[i] for l in d["colhidos"])
        if not 60 < s <= c < 600:
            raise ValueError(f"transplantes: {s} transplantados e {c} colhidos em {t}")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(days=4):
        return False
    http = http or Cliente(tempo_limite=120)
    d = montar(*(exportar(http, b) for b in (FEITOS, COLHIDOS, DADORES)))
    conferir(d)
    if antes and len(d["trimestres"]) < len(antes["trimestres"]):
        raise ValueError("transplantes: vieram menos trimestres do que já havia")
    SAIDA.write_text(json.dumps({"fonte": "Instituto Português do Sangue e da Transplantação, pelo Portal da Transparência do SNS", "url": f"https://transparencia.sns.gov.pt/explore/dataset/{FEITOS}/", "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Transplantes: {sum(l[-1] for l in d['feitos'])} em {d['trimestres'][-1]}.")
    return {k: v for k, v in antes.items() if k not in ("lido", "fonte", "url")} != d
