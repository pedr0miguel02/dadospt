"""O tempo medido nas estações meteorológicas do IPMA, hora a hora, nas últimas 24 horas.

O IPMA publica nos dados abertos as observações de cada hora das suas estações automáticas (continente, Açores e
Madeira): temperatura do ar, humidade relativa, vento médio (velocidade e rumo) e precipitação na hora. O ficheiro
tem sempre as últimas 24 horas; as horas estão em UTC. O valor -99 quer dizer "sem medição".

Guarda-se tal como publicado, sem médias nem valores calculados: cada estação, cada hora, cada grandeza.

Licença: o aviso legal do IPMA permite usar a informação para uso pessoal ou público, sem fins lucrativos,
referindo a fonte.

Saída: data/meteorologia/observacoes.json.
"""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "meteorologia" / "observacoes.json"
OBSERVACOES = "https://api.ipma.pt/open-data/observation/meteorology/stations/observations.json"
ESTACOES = "https://api.ipma.pt/open-data/observation/meteorology/stations/stations.json"
PAGINA = "https://api.ipma.pt/"

# Grandeza no site ← campo do IPMA, com as casas decimais que se guardam
CAMPOS = {
    "temperatura": ("temperatura", 1),
    "humidade": ("humidade", 0),
    "vento": ("intensidadeVentoKM", 0),
    "rumo": ("idDireccVento", 0),
    "chuva": ("precAcumulada", 1),
}


class DadosInvalidos(ValueError):
    pass


def regiao(lat: float, lon: float) -> str:
    if lon < -20:
        return "acores"
    if lat < 34:
        return "madeira"
    return "continente"


def ler_estacoes(lista: list[dict]) -> dict[str, dict]:
    out = {}
    for f in lista:
        p, g = f.get("properties") or {}, f.get("geometry") or {}
        try:
            lon, lat = (float(x) for x in g["coordinates"][:2])
        except (KeyError, TypeError, ValueError):
            continue
        cod = str(p.get("idEstacao", "")).strip()
        nome = str(p.get("localEstacao", "")).strip()
        if cod and nome:
            out[cod] = {"nome": nome, "lat": round(lat, 4), "lon": round(lon, 4), "regiao": regiao(lat, lon)}
    return out


def valor(registo: dict | None, campo: str, casas: int) -> float | int | None:
    if not registo:
        return None
    v = registo.get(campo)
    if v is None:
        return None
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    if v <= -90:  # -99: sem medição
        return None
    return math.floor(v + 0.5) if casas == 0 else round(v, casas)


def agregar(obs: dict[str, dict], estacoes: dict[str, dict]) -> dict:
    horas = sorted(obs)[-24:]
    if len(horas) < 12:
        raise DadosInvalidos(f"só {len(horas)} horas")
    valores: dict[str, dict[str, list]] = {g: {} for g in CAMPOS}
    for cod in estacoes:
        for g, (campo, casas) in CAMPOS.items():
            serie = [valor((obs[h] or {}).get(cod), campo, casas) for h in horas]
            if g == "rumo":
                # O rumo só conta onde há vento medido
                vento = valores["vento"].get(cod) or [None] * len(horas)
                serie = [r if v is not None else None for r, v in zip(serie, vento)]
            if any(v is not None for v in serie):
                valores[g][cod] = serie
    usadas = sorted({c for g in valores.values() for c in g})
    com_temp = sum(1 for s in valores["temperatura"].values() if s[-1] is not None or s[-2] is not None)
    if com_temp < 80:
        raise DadosInvalidos(f"só {com_temp} estações com temperatura nas últimas horas")
    return {
        "horas": [f"{h}:00Z" if len(h) == 16 else h for h in horas],
        "estacoes": {c: estacoes[c] for c in usadas},
        "valores": valores,
    }


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente()
    estacoes = ler_estacoes(json.loads(cliente.obter(ESTACOES).texto))
    if len(estacoes) < 100:
        raise DadosInvalidos(f"só {len(estacoes)} estações")
    novo = agregar(json.loads(cliente.obter(OBSERVACOES).texto), estacoes)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    mudou = {k: antigo.get(k) for k in novo} != novo
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(SAIDA, {
        **novo,
        "fonte": "IPMA, observações das estações meteorológicas",
        "url": PAGINA,
        "atualizado": agora if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "lido": agora,
    })
    print(f"Observações do IPMA: {len(novo['estacoes'])} estações, até {novo['horas'][-1]}{' (mudou)' if mudou else ''}.")
    return mudou
