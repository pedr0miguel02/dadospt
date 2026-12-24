"""As orcas na costa portuguesa (página /mar): os avisos à navegação sobre avistamentos e interações com barcos, desde 2022.

Instituto Hidrográfico, serviço aberto «Eventos com orcas registados em geoanavnet.hidrografico.pt» (CC BY 4.0). Lê-se uma vez por dia.
Saída: data/temas/orcas.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "orcas.json"
WFS = "https://webgeo4.hidrografico.pt/geoserver/biology/orca_anavnet_{f}/ows"


def centro(g: dict) -> tuple[float, float] | None:
    """O meio do retângulo à volta: os avisos vêm como pontos, linhas ou zonas."""
    p: list = []

    def junta(c) -> None:
        if c and isinstance(c[0], (int, float)):
            p.append(c)
        else:
            for x in c:
                junta(x)

    junta(g.get("coordinates") or [])
    if not p:
        return None
    x, y = [c[0] for c in p], [c[1] for c in p]
    return round((min(x) + max(x)) / 2, 3), round((min(y) + max(y)) / 2, 3)


def avisos(colecoes: list[dict]) -> list[list]:
    """[data, longitude, latitude, 1 se houve interação com um barco (0 se foi só um avistamento)], sem repetidos."""
    out: dict[str, list] = {}
    for d in colecoes:
        for x in d["features"]:
            p, c = x["properties"], centro(x.get("geometry") or {})
            if not c or not p.get("start_date") or not (-32 < c[0] < -6 and 30 < c[1] < 44):
                continue
            out[p["anav"]] = [p["start_date"][:10], *c, int("vistamento" not in (p.get("subcategory") or ""))]
    return sorted(out.values())


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(hours=20):
        return False
    http = http or Cliente(tempo_limite=90)
    d = avisos([json.loads(http.obter(WFS.format(f=f), params={"service": "WFS", "version": "2.0.0", "request": "GetFeature", "typeNames": f"biology:orca_anavnet_{f}", "outputFormat": "application/json", "srsName": "EPSG:4326"}).texto) for f in ("point", "line", "polygon")])
    if len(d) < max(200, len(antes.get("avisos", [])) * 0.9):
        raise ValueError(f"orcas: só vieram {len(d)} avisos")
    SAIDA.write_text(json.dumps({"fonte": "Instituto Hidrográfico, avisos à navegação", "url": "https://geoanavnet.hidrografico.pt", "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), "avisos": d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Orcas: {len(d)} avisos, o último de {d[-1][0]}.")
    return d != antes.get("avisos")
