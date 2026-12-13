"""As praias com Bandeira Azul do continente, dos dados abertos do Turismo de Portugal.

O Turismo de Portugal publica no seu servidor de mapas (geo.turismodeportugal.pt, camada "Praias com Bandeira Azul",
também listada no portal de dados abertos do Turismo de Portugal) cada praia galardoada: o nome, o tipo (costeira,
interior ou de transição), as coordenadas e o código do concelho. Só tem o continente: as praias dos Açores e da
Madeira não estão nesta lista.

Lê-se no máximo uma vez por dia. Os valores entram tal como publicados; uma praia sem coordenadas ou com um concelho
que não existe faz a recolha falhar (fica a versão anterior).

Fonte: Turismo de Portugal, IP, licença Creative Commons Atribuição 4.0 (CC BY 4.0).

Saída: data/autarquias/praias.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .concelhos_pt import CONCELHOS
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "autarquias" / "praias.json"
SERVICO = "https://geo.turismodeportugal.pt/server/rest/services/TDP/OpenData_PraiasBA/MapServer/30/query"
PAGINA = "https://dadosabertos.turismodeportugal.pt/datasets/turismoportugal::praias-com-bandeira-azul"
INTERVALO = timedelta(hours=24)
TIPOS = {"Praia costeira": "costeira", "Praia interior": "interior", "Praia de transição": "transicao"}


class RespostaInvalida(ValueError):
    """A camada do Turismo de Portugal não tem a forma esperada."""


def ler(resposta: dict) -> list[dict]:
    if "features" not in resposta:
        raise RespostaInvalida(f"resposta sem praias: {str(resposta)[:200]}")
    if resposta.get("exceededTransferLimit"):
        raise RespostaInvalida("a camada tem mais praias do que as que vieram numa resposta")
    praias = []
    for f in resposta["features"]:
        a = f.get("attributes") or {}
        nome = (a.get("Denominação") or "").strip()
        tipo = TIPOS.get((a.get("Tipo") or "").strip())
        dico = str(a.get("DICO") or "").strip().zfill(4)
        lat, lon = a.get("Latitude"), a.get("Longitude")
        if not nome or tipo is None or dico not in CONCELHOS:
            raise RespostaInvalida(f"praia incompleta: {a}")
        if not (isinstance(lat, (int, float)) and isinstance(lon, (int, float)) and 36 < lat < 42.2 and -9.6 < lon < -6.1):
            raise RespostaInvalida(f"coordenadas fora do continente: {nome}")
        praias.append({"nome": nome, "tipo": tipo, "concelho": dico, "lat": round(lat, 5), "lon": round(lon, 5)})
    if len(praias) < 100:
        raise RespostaInvalida(f"só {len(praias)} praias")
    return sorted(praias, key=lambda p: (p["concelho"], p["nome"]))


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    from .parlamento import _gravar

    agora = agora or datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    verificado = antigo.get("verificado")
    if not forcar and verificado and agora - datetime.fromisoformat(verificado.replace("Z", "+00:00")) < INTERVALO:
        print("Praias: verificado há menos de 24 horas; nada a fazer.")
        return False
    cliente = cliente or Cliente(tempo_limite=60)
    r = cliente.obter(SERVICO, params={"where": "1=1", "outFields": "*", "returnGeometry": "false", "f": "json"})
    praias = ler(json.loads(r.texto))
    mudou = praias != antigo.get("praias")
    tempo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(SAIDA, {
        "fonte": "Turismo de Portugal, Praias com Bandeira Azul",
        "pagina": PAGINA,
        "licenca": "CC BY 4.0",
        "praias": praias,
        "atualizado": tempo if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "verificado": tempo,
    })
    print(f"Praias: {len(praias)} praias com Bandeira Azul{' (mudou)' if mudou else ''}.")
    return mudou
