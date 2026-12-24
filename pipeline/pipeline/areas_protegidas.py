"""O registo das áreas protegidas mudou? (página /areas-protegidas)

Os limites, o terreno, o que ardeu e as espécies de cada área preparam-se à parte, com ferramentas de mapas
(web/scripts/preparar-areas-protegidas.py). Esta recolha só confirma, uma vez por semana, se a lista de áreas do
Instituto da Conservação da Natureza e das Florestas (ICNF) e o último ano de áreas ardidas são os que estão no site.
Se forem outros, não muda nada: o trabalho «Mapas» do GitHub (.github/workflows/mapas.yml), que corre todos os domingos e
faz a mesma pergunta (python -m pipeline.areas_protegidas), prepara as áreas de novo e grava-as. A data da última
confirmação só anda quando o site está igual ao registo; se ficar parada três semanas, o resumo das falhas avisa.

Saída: data/temas/areas-protegidas-registo.json.
"""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "areas-protegidas-registo.json"
REGISTO = "https://si.icnf.pt/wfs/rnap?service=WFS&version=2.0.0&request=GetFeature&typeNames=BDG:rnap&outputFormat=application/json&propertyName=sigla,area_ha"
FOGOS = "https://si.icnf.pt/wfs/areas_ardidas?service=WFS&request=GetCapabilities"
DIAS = 6


def siglas(registo: dict) -> dict[str, int]:
    """Cada área do registo, com os hectares arredondados."""
    return {x["properties"]["sigla"]: round(x["properties"]["area_ha"] or 0) for x in registo["features"] if x["properties"].get("sigla")}


def ultimo_ano(capacidades: str) -> int | None:
    anos = [int(a) for a in re.findall(r"ardida_(20\d\d)\b", capacidades)]
    return max(anos, default=None)


def diferencas(antes: dict, areas: dict[str, int], ano: int | None) -> list[str]:
    velhas = antes["areas"]
    return (
        [f"área nova: {s}" for s in areas if s not in velhas]
        + [f"saiu do registo: {s}" for s in velhas if s not in areas]
        + [f"mudou de limites: {s}, de {velhas[s]} para {h} hectares" for s, h in areas.items() if s in velhas and abs(h - velhas[s]) > max(5, velhas[s] * 0.01)]
        + ([f"já há áreas ardidas de {ano}"] if ano and ano > antes["fogos"] else [])
    )


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    antes = json.loads(SAIDA.read_text(encoding="utf-8"))
    agora = datetime.now(timezone.utc)
    if not forcar and agora - datetime.fromisoformat(antes["verificado"].replace("Z", "+00:00")) < timedelta(days=DIAS):
        return False
    cliente = cliente or Cliente(tempo_limite=90)
    areas = siglas(json.loads(cliente.obter(REGISTO).texto))
    if len(areas) < 40:
        raise ValueError(f"o registo do ICNF só trouxe {len(areas)} áreas")
    novidades = diferencas(antes, areas, ultimo_ano(cliente.obter(FOGOS).texto))
    if novidades:
        print("Áreas protegidas: o registo mudou e o trabalho «Mapas» trata disso no domingo; " + "; ".join(novidades))
        return False
    _gravar(SAIDA, {**antes, "verificado": agora.isoformat(timespec="seconds").replace("+00:00", "Z")})
    return True


if __name__ == "__main__":  # Para o trabalho «Mapas»: diz se é preciso preparar as áreas de novo
    _c = Cliente(tempo_limite=120)
    _n = diferencas(json.loads(SAIDA.read_text(encoding="utf-8")), siglas(json.loads(_c.obter(REGISTO).texto)), ultimo_ano(_c.obter(FOGOS).texto))
    print("mudou=" + ("true" if _n else "false"))
    for _x in _n:
        print(f"::notice::{_x}", file=sys.stderr)
