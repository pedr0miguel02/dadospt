"""As redes de metro de Lisboa e do Porto e os autocarros da STCP, a partir do GTFS oficial de cada uma (página /transportes).

Cada operador publica o plano da sua rede em GTFS; lê-se uma vez por dia e só se usa o plano (nada em tempo real):

- Metro de Lisboa: www.metrolisboa.pt/google_transit/googleTransit.zip, publicado também em dados.gov.pt pelo
  Metropolitano de Lisboa com a licença Creative Commons Atribuição 4.0 (CC BY 4.0);
- Metro do Porto: o ficheiro «GTFS» da página de mapas e horários de www.metrodoporto.pt (a Metro do Porto é uma
  empresa pública; o portal de dados abertos do Porto, onde também o publica, indicava a licença CC0);
- STCP: o conjunto «Horários, paragens e rotas da STCP» do portal de dados abertos do Porto
  (dadosabertos.cm-porto.pt), publicado pela STCP com a licença Creative Commons CC0; usa-se o ficheiro mais recente.

Daqui saem, tal como publicados: as paragens (as estações, no metro), as linhas com a cor de cada uma, o traçado mais
comprido de cada sentido, quantas viagens cada linha tem num dia útil de referência e os percursos desse dia (ver
gtfs.py). Os nomes escritos todos em maiúsculas passam a maiúsculas e minúsculas («AV. ALIADOS» → «Av. Aliados»).

Saídas, por rede: data/transportes/<rede>.json (para o mapa) e data/transportes/<rede>-percursos.json (para indicar
que linhas apanhar).
"""

from __future__ import annotations

import hashlib
import io
import json
import math
import re
import zipfile
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Callable
from urllib.parse import urljoin
from zoneinfo import ZoneInfo

from .carris_metropolitana import codificar, simplificar
from .gtfs import GtfsInvalido, dia_de_referencia, iso, ler, ler_viagens, nome_proprio, servicos_por_dia
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "transportes"
INTERVALO = timedelta(hours=24)
TAMANHO_MAXIMO = 80_000_000
PASSO = 10_000
LISBOA = ZoneInfo("Europe/Lisbon")
CAIXAS = {"lisboa": (-9.75, 38.2, -8.1, 39.4), "porto": (-8.95, 40.95, -8.3, 41.55)}


@dataclass(frozen=True)
class Rede:
    nome: str
    operador: str
    regiao: str
    modo: str  # "metro" ou "autocarro"
    pagina: str
    dados: str
    licenca: str
    licenca_url: str
    minimo_paragens: int
    minimo_linhas: int
    descobrir: Callable[[Cliente], list[str]]


def _ckan_mais_recente(cliente: Cliente, base: str, conjunto: str) -> list[str]:
    """O ficheiro ZIP mais recente de um conjunto de dados num portal CKAN."""
    r = cliente.obter(f"{base}/api/3/action/package_show", params={"id": conjunto})
    recursos = [x for x in json.loads(r.texto)["result"]["resources"] if (x.get("format") or "").upper() == "ZIP" and x.get("url")]
    recursos.sort(key=lambda x: x.get("created") or "")
    return [recursos[-1]["url"]] if recursos else []


def _metro_lisboa(cliente: Cliente) -> list[str]:
    urls = ["https://www.metrolisboa.pt/google_transit/googleTransit.zip"]
    try:
        r = cliente.obter("https://dados.gov.pt/api/1/datasets/gtfs-do-metropolitano-de-lisboa/")
        recursos = sorted(json.loads(r.texto).get("resources", []), key=lambda x: x.get("last_modified") or "")
        urls += [recursos[-1]["url"]] if recursos else []
    except Exception as e:  # noqa: BLE001 — o endereço do próprio Metro chega
        print(f"Metro de Lisboa: dados.gov.pt indisponível ({e}).")
    return urls


def _metro_porto(cliente: Cliente) -> list[str]:
    urls: list[str] = []
    pagina = "https://www.metrodoporto.pt/pages/337"
    try:
        r = cliente.obter(pagina)
        urls += [urljoin(pagina, m) for m in re.findall(r'href="([^"]*google_transit[^"]*\.zip)"', r.texto, re.I)][:1]
    except Exception as e:  # noqa: BLE001
        print(f"Metro do Porto: página de horários indisponível ({e}).")
    try:
        urls += _ckan_mais_recente(cliente, "https://dadosabertos.cm-porto.pt", "horarios-paragens-e-rotas-metro-porto")
    except Exception as e:  # noqa: BLE001
        print(f"Metro do Porto: portal de dados abertos indisponível ({e}).")
    return urls


def _stcp(cliente: Cliente) -> list[str]:
    return _ckan_mais_recente(cliente, "https://dadosabertos.cm-porto.pt", "horarios-paragens-e-rotas-stcp")


REDES: dict[str, Rede] = {
    "metro-lisboa": Rede(
        nome="Metro de Lisboa", operador="Metropolitano de Lisboa", regiao="lisboa", modo="metro",
        pagina="https://www.metrolisboa.pt/", dados="https://dados.gov.pt/pt/datasets/gtfs-do-metropolitano-de-lisboa/",
        licenca="CC BY 4.0", licenca_url="https://creativecommons.org/licenses/by/4.0/deed.pt",
        minimo_paragens=40, minimo_linhas=3, descobrir=_metro_lisboa),
    "metro-porto": Rede(
        nome="Metro do Porto", operador="Metro do Porto", regiao="porto", modo="metro",
        pagina="https://www.metrodoporto.pt/", dados="https://www.metrodoporto.pt/pages/337",
        licenca="Lei n.º 26/2016", licenca_url="https://diariodarepublica.pt/dr/detalhe/lei/26-2016-75177807",
        minimo_paragens=60, minimo_linhas=5, descobrir=_metro_porto),
    "stcp": Rede(
        nome="STCP", operador="Sociedade de Transportes Colectivos do Porto", regiao="porto", modo="autocarro",
        pagina="https://www.stcp.pt/", dados="https://dadosabertos.cm-porto.pt/dataset/horarios-paragens-e-rotas-stcp",
        licenca="CC0 1.0", licenca_url="https://creativecommons.org/publicdomain/zero/1.0/deed.pt",
        minimo_paragens=1000, minimo_linhas=40, descobrir=_stcp),
}


def _metros(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    f1, f2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((f2 - f1) / 2) ** 2 + math.cos(f1) * math.cos(f2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(a))


def _terminais(nome: str) -> str:
    """«Estádio do Dragão - Areias» → «Estádio do Dragão – Areias» (o traço entre os dois terminais)."""
    return re.sub(r"\s*-\s*", " – ", nome).strip(" –")


def ler_rede(conteudo: bytes, hoje: date, rede: Rede, chave: str = "") -> tuple[dict, dict]:
    try:
        z = zipfile.ZipFile(io.BytesIO(conteudo))
    except zipfile.BadZipFile as e:
        raise GtfsInvalido("o ficheiro não é um ZIP") from e
    versao = (next(iter(ler(z, "feed_info.txt", obrigatorio=False)), {}) or {}).get("feed_version", "").strip()
    versao = versao[:40] if versao else hashlib.sha1(conteudo).hexdigest()[:12]
    caixa = CAIXAS[rede.regiao]

    # Paragens: as plataformas contam como a estação a que pertencem
    brutas: dict[str, dict] = {}
    for p in ler(z, "stops.txt"):
        if (p.get("location_type") or "0").strip() not in ("0", "1", ""):
            continue
        brutas[p["stop_id"]] = p
    no: dict[str, str] = {}
    for sid, p in brutas.items():
        pai = (p.get("parent_station") or "").strip()
        no[sid] = pai if pai in brutas else sid
    ordem: list[str] = []
    indice_no: dict[str, int] = {}

    def indice(sid: str) -> int | None:
        n = no.get(sid)
        if n is None:
            return None
        i = indice_no.get(n)
        if i is None:
            p = brutas[n]
            try:
                lat, lon = float(p["stop_lat"]), float(p["stop_lon"])
            except (KeyError, ValueError) as e:
                raise GtfsInvalido(f"paragem sem coordenadas: {n}") from e
            if not (caixa[0] < lon < caixa[2] and caixa[1] < lat < caixa[3]):
                raise GtfsInvalido(f"paragem fora da área: {n} ({lat}, {lon})")
            i = indice_no[n] = len(ordem)
            ordem.append(n)
        return i

    # Linhas
    rota_linha: dict[str, str] = {}
    linhas: dict[str, dict] = {}
    for r in ler(z, "routes.txt"):
        curto = " ".join((r.get("route_short_name") or "").split())
        longo = " ".join((r.get("route_long_name") or "").split()).strip(" -")
        if rede.modo == "metro" and longo and len(curto) <= 2 and re.fullmatch(r"[A-Za-zÀ-ÿ]+", longo):
            ident = longo  # Metro de Lisboa: «Az» / «Azul» → a linha Azul
        else:
            ident = curto or longo
        if not ident:
            raise GtfsInvalido(f"linha sem nome: {r.get('route_id')}")
        rota_linha[r["route_id"]] = ident
        if ident not in linhas:
            cor = (r.get("route_color") or "").strip().upper()
            linhas[ident] = {"longo": "" if longo == ident else longo, "cor": f"#{cor}" if re.fullmatch(r"[0-9A-F]{6}", cor) else "#6B7684"}

    # Dia de referência
    servicos = servicos_por_dia(z)
    if not servicos:
        raise GtfsInvalido("o GTFS não tem dias com serviço")
    dia = dia_de_referencia(set(servicos), hoje)
    ativos = servicos.get(dia, set()) if dia else set()
    viagens: dict[str, int] = defaultdict(int)
    linha_viagem: dict[str, str] = {}
    ativas: set[str] = set()
    forma_linha: dict[str, set[tuple[str, str]]] = defaultdict(set)  # um traçado pode servir mais do que uma linha
    for t in ler(z, "trips.txt"):
        ident = rota_linha.get(t["route_id"])
        if ident is None:
            raise GtfsInvalido(f"viagem de uma linha que não existe: {t['route_id']}")
        linha_viagem[t["trip_id"]] = ident
        if t.get("service_id") in ativos:
            viagens[ident] += 1
            ativas.add(t["trip_id"])
        if t.get("shape_id"):
            forma_linha[t["shape_id"]].add((ident, t.get("direction_id") or "0"))

    paragens_linha, percursos = ler_viagens(z, linha_viagem, ativas, indice)
    if len(ordem) < rede.minimo_paragens:
        raise GtfsInvalido(f"só {len(ordem)} paragens")
    linhas = {k: v for k, v in linhas.items() if k in paragens_linha}
    if len(linhas) < rede.minimo_linhas:
        raise GtfsInvalido(f"só {len(linhas)} linhas")

    pontos = []
    for n in ordem:
        p = brutas[n]
        pontos.append((float(p["stop_lat"]), float(p["stop_lon"])))
    lon0 = round(min(lon for _, lon in pontos) - 0.001, 4)
    lat1 = round(max(lat for lat, _ in pontos) + 0.001, 4)
    lon1 = round(max(lon for _, lon in pontos) + 0.001, 4)
    lat0 = round(min(lat for lat, _ in pontos) - 0.001, 4)
    grelha = lambda lat, lon: (round((lon - lon0) * PASSO), round((lat1 - lat) * PASSO))

    # Traçados: o mais comprido de cada sentido (a extensão publicada ou, sem ela, medida no traçado)
    formas: dict[str, list[tuple[float, float, float]]] = defaultdict(list)
    publicada: dict[str, float] = defaultdict(float)
    for s in ler(z, "shapes.txt", obrigatorio=False):
        sid = s["shape_id"]
        if sid not in forma_linha:
            continue
        try:
            formas[sid].append((float(s["shape_pt_sequence"]), float(s["shape_pt_lat"]), float(s["shape_pt_lon"])))
        except (KeyError, ValueError) as e:
            raise GtfsInvalido(f"ponto de traçado inválido: {sid}") from e
        d = (s.get("shape_dist_traveled") or "").strip()
        if d:
            publicada[sid] = max(publicada[sid], float(d))
    extensao: dict[str, float] = {}
    for sid, pts in formas.items():
        pts.sort()
        if publicada.get(sid):
            d = publicada[sid]
            extensao[sid] = d / 1000 if d > 300 else d
        else:
            extensao[sid] = sum(_metros(a[1], a[2], b[1], b[2]) for a, b in zip(pts, pts[1:])) / 1000
    escolhida: dict[tuple[str, str], str] = {}
    for sid, usos in sorted(forma_linha.items()):
        for ident, sentido in usos:
            atual = escolhida.get((ident, sentido))
            if sid in formas and (atual is None or extensao[sid] > extensao[atual]):
                escolhida[(ident, sentido)] = sid

    # Nomes: as paragens e, quando a linha não tem nome, os terminais do percurso com mais viagens
    nomes = [nome_proprio(brutas[n].get("stop_name") or "") for n in ordem]
    nomes = [x if any(c.isalnum() for c in x) else "" for x in nomes]  # «.»: paragem sem nome no plano
    terminais: dict[str, str] = {}
    for ident, _, seq, _ in percursos:  # ordenados por viagens dentro de cada linha
        if ident not in terminais:
            terminais[ident] = f"{nomes[seq[0]]} – {nomes[seq[-1]]}"

    def nome_linha(ident: str) -> str:
        longo = linhas[ident]["longo"]
        if longo:
            return _terminais(nome_proprio(longo))
        base = f"Linha {ident}"
        return f"{base}: {terminais[ident]}" if ident in terminais else base

    if rede.modo == "metro":
        ordem_linhas = sorted(linhas)
    else:
        ordem_linhas = sorted(linhas, key=lambda n: (int(re.sub(r"\D", "", n) or 0), n))
    linhas_por_paragem: dict[int, int] = defaultdict(int)
    for ident in linhas:
        for i in paragens_linha.get(ident, ()):
            linhas_por_paragem[i] += 1
    xy: list[int] = []
    for lat, lon in pontos:
        xy += list(grelha(lat, lon))
    def km(ident: str) -> float:
        return round(max((extensao[escolhida[(ident, s)]] for s in ("0", "1") if (ident, s) in escolhida), default=0), 1)

    datas = sorted(servicos)
    dados = {
        "rede": chave,
        "nome": rede.nome,
        "operador": rede.operador,
        "regiao": rede.regiao,
        "modo": rede.modo,
        "versao": versao,
        "dia_referencia": iso(dia),
        "valido_de": iso(datas[0]),
        "valido_ate": iso(datas[-1]),
        "caixa": [lon0, lat0, lon1, lat1],
        "passo": PASSO,
        "paragens": {"ids": ordem, "xy": xy, "nomes": nomes, "linhas": [linhas_por_paragem.get(i, 0) for i in range(len(ordem))]},
        "linhas": [[n, nome_linha(n), linhas[n]["cor"], km(n), viagens.get(n, 0), len(paragens_linha.get(n, ()))] for n in ordem_linhas],
        "tracados": {
            n: {"t": [codificar(simplificar([grelha(la, lo) for _, la, lo in formas[escolhida[(n, s)]]])) for s in ("0", "1") if (n, s) in escolhida],
                "p": sorted(paragens_linha.get(n, ()))}
            for n in ordem_linhas
        },
    }
    return dados, {"versao": versao, "dia_referencia": iso(dia), "percursos": percursos}


def recolher_rede(chave: str, forcar: bool, cliente: Cliente, agora: datetime) -> bool:
    from .parlamento import _gravar

    rede = REDES[chave]
    saida = PASTA / f"{chave}.json"
    saida_percursos = PASTA / f"{chave}-percursos.json"
    antigo = json.loads(saida.read_text(encoding="utf-8")) if saida.exists() else {}
    verificado = antigo.get("verificado")
    if not forcar and verificado and agora - datetime.fromisoformat(verificado.replace("Z", "+00:00")) < INTERVALO:
        print(f"{rede.nome}: verificado há menos de 24 horas; nada a fazer.")
        return False
    urls = rede.descobrir(cliente)
    if not urls:
        raise GtfsInvalido(f"{rede.nome}: não se encontrou o ficheiro GTFS")
    erro: Exception | None = None
    for url in urls:
        try:
            r = cliente.obter(url, tamanho_maximo=TAMANHO_MAXIMO)
            dados, percursos = ler_rede(r.conteudo, agora.astimezone(LISBOA).date(), rede, chave)
            break
        except Exception as e:  # noqa: BLE001 — tenta o endereço seguinte
            print(f"{rede.nome}: {url} falhou ({e}).")
            erro = e
    else:
        raise GtfsInvalido(f"{rede.nome}: nenhum GTFS válido ({erro})")
    mudou = {k: antigo.get(k) for k in dados} != dados
    tempo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(saida, {
        **dados,
        "fonte": f"{rede.operador}, GTFS",
        "pagina": rede.pagina,
        "dados": rede.dados,
        "gtfs": url,
        "licenca": rede.licenca,
        "licenca_url": rede.licenca_url,
        "atualizado": tempo if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "verificado": tempo,
    })
    antigos = json.loads(saida_percursos.read_text(encoding="utf-8")) if saida_percursos.exists() else {}
    if antigos != percursos:
        _gravar(saida_percursos, percursos)
    print(f"{rede.nome}: {len(dados['linhas'])} linhas, {len(dados['paragens']['ids'])} paragens, "
          f"{len(percursos['percursos'])} percursos a {dados['dia_referencia']} (plano até {dados['valido_ate']}){' (mudou)' if mudou else ''}.")
    return mudou


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    agora = agora or datetime.now(timezone.utc)
    cliente = cliente or Cliente(tempo_limite=180)
    mudou, falhas = False, []
    for chave in REDES:
        try:
            mudou = recolher_rede(chave, forcar, cliente, agora) or mudou
        except Exception as e:  # noqa: BLE001 — as outras redes seguem; a falha aparece no fim
            print(f"{REDES[chave].nome}: falhou ({e}).")
            falhas.append(f"{REDES[chave].nome}: {e}")
    if falhas:
        raise RuntimeError("; ".join(falhas))
    return mudou
