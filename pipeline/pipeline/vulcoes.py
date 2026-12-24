"""As erupções dos vulcões portugueses (página /geologia): as confirmadas nos últimos doze mil anos, nos Açores e na Madeira.

Smithsonian Institution, Global Volcanism Program, base de dados «Volcanoes of the World». Lê-se uma vez por semana: se um vulcão entrar em
erupção, aparece aqui sem ninguém mexer. Saída: data/temas/vulcoes.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "vulcoes.json"
WFS = "https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows"
NOMES = {"Fayal": "Faial", "Sao Jorge": "São Jorge", "Don Joao de Castro Bank": "Banco D. João de Castro", "Agua de Pau": "Fogo", "Picos Fissural Volcanic System": "Picos", "Monaco Bank": "Banco Mónaco"}
# O sítio de cada erupção, em português; as do fundo do mar reconhecem-se pela palavra «submarine»
LOCAIS = {"West flank (Capelinhos) and summit": "Capelinhos", "Fissure zone (east of Santa Barbara)": "a leste da serra de Santa Bárbara", "SE flank (400 m)": "encosta sudeste", "SE flank (200 m), NW flank (1200 m)": "encostas sudeste e noroeste", "West flank (Pico das Camarinhas)": "Pico das Camarinhas", "West flank": "encosta oeste",
          "South end of caldera (Pico da Areia)": "Pico da Areia, dentro da caldeira", "Sao Jorge (SW side)": "costa sudoeste", "Lagoa do Fogo caldera": "caldeira da lagoa do Fogo", "Caldera, NW flank (Cerro Queimado)": "caldeira da lagoa do Fogo", "East flank (800 m)": "encosta leste", "SW side of caldera (Caldeira Seca)": "Caldeira Seca",
          "Center of caldera (Gaspar)": "Pico do Gaspar", "Serreta Ridge (submarine vent W of Terceira)": "ao largo da Serreta"}


def erupcoes(d: dict) -> list[list]:
    """[vulcão, ano em que começou, ano em que acabou, índice de explosividade, 1 se foi no fundo do mar, sítio], da mais antiga para a mais recente."""
    out = []
    for x in d["features"]:
        p = x["properties"]
        if p.get("Activity_Type") != "Confirmed Eruption" or p.get("StartDateYear") is None:
            continue
        a = p.get("ActivityArea") or ""
        out.append([NOMES.get(p["Volcano_Name"], p["Volcano_Name"]), p["StartDateYear"], p.get("EndDateYear"), p.get("ExplosivityIndexMax"), int("submarine" in a.lower() or "Bank" in p["Volcano_Name"]), LOCAIS.get(a)])
    return sorted(out, key=lambda e: (e[1], e[0]))


def vulcoes(d: dict) -> dict[str, list]:
    """Por vulcão: [altitude do cimo em metros (negativa no fundo do mar), longitude, latitude]."""
    return {NOMES.get(p["Volcano_Name"], p["Volcano_Name"]): [p["Elevation"], round(p["Longitude"], 3), round(p["Latitude"], 3)] for p in (x["properties"] for x in d["features"])}


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(days=6.5):
        return False
    http = http or Cliente(tempo_limite=90)
    pedir = lambda c: json.loads(http.obter(WFS, params={"service": "WFS", "version": "1.0.0", "request": "GetFeature", "typeName": f"GVP-VOTW:Smithsonian_VOTW_Holocene_{c}", "outputFormat": "application/json", "CQL_FILTER": "Volcano_Number BETWEEN 382000 AND 382999"}).texto)  # noqa: E731
    e, v = erupcoes(pedir("Eruptions")), vulcoes(pedir("Volcanoes"))
    if len(e) < 60:
        raise ValueError(f"vulcões: só vieram {len(e)} erupções")
    SAIDA.write_text(json.dumps({"fonte": "Smithsonian Institution, Global Volcanism Program", "url": "https://volcano.si.edu", "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), "vulcoes": v, "erupcoes": e}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Vulcões: {len(e)} erupções, a última em {e[-1][1]}.")
    return e != antes.get("erupcoes")
