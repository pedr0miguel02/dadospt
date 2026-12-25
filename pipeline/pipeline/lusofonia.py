"""Os países de língua portuguesa (página /lingua-portuguesa): quem de cada um vive em Portugal, ano a ano, pela nacionalidade.

Eurostat, migr_pop1ctz: residentes a 1 de janeiro por nacionalidade, desde 1998. O resto da página lê‑se do que já se recolhe noutros módulos: Banco
Mundial (mundo.py), votos na ONU (votos_onu.py), comércio (comercio_mundo.py) e voos (voos.py).
Saída: data/temas/lusofonia.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .comercio_mundo import linhas
from .rede import Cliente
from .voos import pedir

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "lusofonia.json"
PAISES = ["AO", "BR", "CV", "GW", "GQ", "MZ", "ST", "TL"]


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.strptime(antes["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=7):
        return False
    r: dict[str, dict[str, int]] = {}
    for x, v in linhas(pedir(http or Cliente(tempo_limite=90), "migr_pop1ctz", geo="PT", sex="T", age="TOTAL", unit="NR", citizen=PAISES)):
        r.setdefault(x["citizen"], {})[x["time"]] = round(v)
    d = {"fonte": "Eurostat, migr_pop1ctz", "atualizado": agora.strftime("%Y-%m-%dT%H:%MZ"), "residentes": {c: dict(sorted(r.get(c, {}).items())) for c in PAISES}}
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True


def conferir(d: dict) -> None:
    r = d["residentes"]
    if set(r) != set(PAISES) or any(not s for s in r.values()) or r["BR"][max(r["BR"])] < 100_000:
        raise ValueError("Lusofonia: faltam residentes de algum país")
