"""Lugares conhecidos para o mapa dos transportes (página /transportes): estádios, museus, hospitais, universidades,
centros comerciais, estações de comboio, aeroportos, terminais fluviais, teatros, praças, parques, praias, mercados e
monumentos de Lisboa e do Porto e arredores, com o nome em português e as coordenadas.

Fonte: Wikidata (dados em domínio público, CC0), pelo serviço de consultas SPARQL (query.wikidata.org). Só entram
os lugares com página em pelo menos uma Wikipédia (e, nos monumentos, parques, teatros e praias, em mais do que uma),
para o mapa ficar com os lugares conhecidos e não com todos os que existem. Lê-se uma vez por semana.

Saída: data/transportes/lugares-<região>.json, com [nome, tipo, longitude, latitude, páginas na Wikipédia].
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "transportes"
SPARQL = "https://query.wikidata.org/sparql"
PAGINA = "https://www.wikidata.org/"
INTERVALO = timedelta(days=7)
REGIOES = {
    "lisboa": {"caixa": (-9.55, 38.40, -8.40, 39.10), "minimo": 150},
    "porto": {"caixa": (-8.80, 41.05, -8.40, 41.42), "minimo": 40},
}
# Os tipos, por ordem de preferência (um lugar com mais do que um tipo fica com o primeiro), as classes do Wikidata
# de cada um e quantas páginas na Wikipédia tem de ter, no mínimo.
TIPOS: list[tuple[str, list[str], int]] = [
    ("Estádio", ["Q483110", "Q1154710", "Q641226", "Q15127838"], 1),
    ("Aeroporto", ["Q1248784", "Q644371"], 1),
    ("Estação de comboio", ["Q55488", "Q4663385", "Q1793804"], 1),
    ("Terminal fluvial", ["Q1195098", "Q11796127", "Q2101736"], 1),
    ("Hospital", ["Q16917", "Q1059324", "Q1774898"], 1),
    ("Universidade", ["Q3918", "Q38723", "Q875538", "Q1371037", "Q902104"], 1),
    ("Centro comercial", ["Q11315", "Q31374404"], 1),
    ("Museu", ["Q33506", "Q207694", "Q588140", "Q2772772", "Q1007870", "Q17431399"], 1),
    ("Mercado", ["Q37654", "Q132510", "Q330284"], 1),
    ("Teatro", ["Q24354", "Q1060829", "Q153562", "Q41253"], 2),
    ("Praça", ["Q174782"], 1),
    ("Parque", ["Q22698", "Q1107656"], 2),
    ("Praia", ["Q40080"], 2),
    ("Monumento", ["Q570116", "Q4989906", "Q23413", "Q16970", "Q44539", "Q2977"], 3),
]


class RespostaInvalida(ValueError):
    """O Wikidata respondeu com uma forma inesperada."""


def consulta(caixa: tuple[float, float, float, float]) -> str:
    oeste, sul, este, norte = caixa
    valores = " ".join(f'(wd:{c} "{tipo}")' for tipo, classes, _ in TIPOS for c in classes)
    return f"""SELECT ?i ?l ?c ?k ?links WHERE {{
  SERVICE wikibase:box {{ ?i wdt:P625 ?c.
    bd:serviceParam wikibase:cornerSouthWest "Point({oeste} {sul})"^^geo:wktLiteral.
    bd:serviceParam wikibase:cornerNorthEast "Point({este} {norte})"^^geo:wktLiteral. }}
  VALUES (?classe ?k) {{ {valores} }}
  ?i wdt:P31 ?classe.
  ?i rdfs:label ?l. FILTER(LANG(?l) = "pt")
  ?i wikibase:sitelinks ?links.
  FILTER NOT EXISTS {{ ?i wdt:P576 ?fim }}
}}"""


def ler(resposta: dict, caixa: tuple[float, float, float, float]) -> list[list]:
    """[nome, tipo, longitude, latitude, páginas na Wikipédia], um por lugar, dos mais conhecidos para os menos."""
    try:
        linhas = resposta["results"]["bindings"]
    except (KeyError, TypeError) as e:
        raise RespostaInvalida("sem resultados") from e
    ordem = {tipo: k for k, (tipo, _, _) in enumerate(TIPOS)}
    minimo = {tipo: m for tipo, _, m in TIPOS}
    lugares: dict[str, dict] = {}
    for b in linhas:
        try:
            item = b["i"]["value"].rsplit("/", 1)[-1]
            nome = " ".join(b["l"]["value"].split())
            tipo = b["k"]["value"]
            links = int(b["links"]["value"])
            ponto = b["c"]["value"]  # Point(lon lat)
            lon, lat = (float(x) for x in ponto[ponto.index("(") + 1: ponto.index(")")].split())
        except (KeyError, ValueError) as e:
            raise RespostaInvalida(f"linha inválida: {b}") from e
        if tipo not in ordem or not nome or links < minimo[tipo]:
            continue
        if not (caixa[0] <= lon <= caixa[2] and caixa[1] <= lat <= caixa[3]):
            continue
        atual = lugares.get(item)
        if atual is None or ordem[tipo] < ordem[atual["tipo"]]:
            lugares[item] = {"nome": nome, "tipo": tipo, "lon": round(lon, 5), "lat": round(lat, 5), "links": links}
    return [[l["nome"], l["tipo"], l["lon"], l["lat"], l["links"]]
            for l in sorted(lugares.values(), key=lambda l: (-l["links"], l["nome"]))]


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    from .parlamento import _gravar

    agora = agora or datetime.now(timezone.utc)
    cliente = cliente or Cliente(tempo_limite=120)
    mudou = False
    for regiao, cfg in REGIOES.items():
        saida = PASTA / f"lugares-{regiao}.json"
        antigo = json.loads(saida.read_text(encoding="utf-8")) if saida.exists() else {}
        verificado = antigo.get("verificado")
        if not forcar and verificado and agora - datetime.fromisoformat(verificado.replace("Z", "+00:00")) < INTERVALO:
            print(f"Lugares ({regiao}): verificados há menos de uma semana; nada a fazer.")
            continue
        r = cliente.obter(SPARQL, params={"query": consulta(cfg["caixa"]), "format": "json"},
                          cabecalhos={"Accept": "application/sparql-results+json"})
        lugares = ler(json.loads(r.texto), cfg["caixa"])
        if len(lugares) < cfg["minimo"]:
            raise RespostaInvalida(f"só {len(lugares)} lugares em {regiao}")
        novo = antigo.get("lugares") != lugares
        tempo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
        _gravar(saida, {
            "fonte": "Wikidata",
            "pagina": PAGINA,
            "licenca": "CC0 1.0",
            "regiao": regiao,
            "lugares": lugares,
            "atualizado": tempo if novo or not antigo.get("atualizado") else antigo["atualizado"],
            "verificado": tempo,
        })
        print(f"Lugares ({regiao}): {len(lugares)}{' (mudou)' if novo else ''}.")
        mudou = mudou or novo
    return mudou
