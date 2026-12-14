"""A rede da Carris Metropolitana: linhas, traçados e paragens, a partir do GTFS oficial (página /transportes).

A Carris Metropolitana é a rede de autocarros da Área Metropolitana de Lisboa, gerida pela TML (Transportes
Metropolitanos de Lisboa). O plano da rede é publicado em GTFS (api.carrismetropolitana.pt/gtfs, cerca de 60 MB),
com a licença Creative Commons Atribuição 4.0 (CC BY 4.0). Lê-se uma vez por dia; só se usa o GTFS (nada em tempo
real). Daqui saem, tal como publicados:

- as paragens (coordenadas, nome e município);
- as linhas (número, nome e cor) e, para cada uma, o traçado mais comprido de cada sentido e a extensão publicada
  (`shape_dist_traveled` do último ponto; uns operadores escrevem-na em km, outros em metros: passa tudo a km), e as
  paragens por onde passa;
- quantas viagens cada linha tem marcadas num dia útil de referência (a próxima quarta-feira com horários no plano):
  uma contagem das viagens do GTFS, nos dois sentidos;
- os percursos desse dia (ver gtfs.py).

Os traçados são simplificados (Douglas-Peucker, cerca de 15 m) e codificados como no "encoded polyline" da Google,
em décimas de milésimo de grau, para o ficheiro ficar leve.

Saídas:
- data/transportes/carris-metropolitana.json: resumo, paragens, municípios e linhas (sem traçados);
- data/transportes/carris-metropolitana-tracados.json: os traçados e as paragens de cada linha (pedidos pelo mapa);
- data/transportes/carris-metropolitana-percursos.json: os percursos do dia de referência, com as paragens pela ordem
  e os minutos entre elas segundo o horário (para indicar que linhas apanhar entre dois pontos; ver gtfs.py).
"""

from __future__ import annotations

import csv
import io
import json
import re
import zipfile
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from .concelhos_pt import CONCELHOS, chave_solta
from .gtfs import GtfsInvalido, ler_viagens, nome_proprio, servicos_por_dia
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "transportes"
SAIDA = PASTA / "carris-metropolitana.json"
SAIDA_TRACADOS = PASTA / "carris-metropolitana-tracados.json"
SAIDA_PERCURSOS = PASTA / "carris-metropolitana-percursos.json"
GTFS = "https://api.carrismetropolitana.pt/gtfs"
PAGINA = "https://www.carrismetropolitana.pt/"
PAGINA_DADOS = "https://github.com/carrismetropolitana/gtfs"
INTERVALO = timedelta(hours=24)
TAMANHO_MAXIMO = 150_000_000
CAIXA = (-9.75, 38.2, -8.1, 39.4)  # a AML e os concelhos vizinhos com paragens (com folga)
PASSO = 10_000  # 1/10 000 de grau (cerca de 10 m)
TOLERANCIA = 1.4  # em décimas de milésimo de grau (cerca de 15 m)
LISBOA = ZoneInfo("Europe/Lisbon")
DIA_REFERENCIA = 2  # quarta-feira
_POR_DICO = {chave_solta(n): c for c, n in CONCELHOS.items()}


class RespostaInvalida(ValueError):
    """O GTFS da Carris Metropolitana não tem a forma esperada."""


def _ler(z: zipfile.ZipFile, nome: str):
    try:
        return csv.DictReader(io.TextIOWrapper(z.open(nome), encoding="utf-8-sig", newline=""))
    except KeyError as e:
        raise RespostaInvalida(f"o GTFS não tem {nome}") from e


def nome_paragem(nome: str, tts: str = "") -> str:
    """O nome publicado; quando vem todo em maiúsculas, em maiúsculas e minúsculas («BELA VISTA (R AFONSO
    ALBUQUERQUE 9)» → «Bela Vista (R Afonso Albuquerque 9)»). O nome para leitura em voz alta (tts_stop_name) não
    serve: tem acentos que só ajudam a pronunciar («Estevál», «Terminál»)."""
    nome = nome_proprio(" ".join(nome.split()))
    return re.sub(r"\(\s+", "(", re.sub(r"\s+\)", ")", nome))


def simplificar(pontos: list[tuple[int, int]], tolerancia: float = TOLERANCIA) -> list[tuple[int, int]]:
    """Douglas-Peucker iterativo: tira os pontos que se afastam menos do que a tolerância da reta entre vizinhos."""
    if len(pontos) < 3:
        return pontos
    manter = [False] * len(pontos)
    manter[0] = manter[-1] = True
    pilha = [(0, len(pontos) - 1)]
    t2 = tolerancia * tolerancia
    while pilha:
        a, b = pilha.pop()
        (ax, ay), (bx, by) = pontos[a], pontos[b]
        dx, dy = bx - ax, by - ay
        comp2 = dx * dx + dy * dy
        melhor, indice = -1.0, -1
        for i in range(a + 1, b):
            px, py = pontos[i]
            if comp2 == 0:
                d2 = (px - ax) ** 2 + (py - ay) ** 2
            else:
                cruz = dx * (py - ay) - dy * (px - ax)
                d2 = cruz * cruz / comp2
            if d2 > melhor:
                melhor, indice = d2, i
        if melhor > t2:
            manter[indice] = True
            pilha += [(a, indice), (indice, b)]
    return [p for p, m in zip(pontos, manter) if m]


def codificar(pontos: list[tuple[int, int]]) -> str:
    """"Encoded polyline": diferenças entre pontos seguidos, em blocos de 5 bits."""
    saida = []
    px = py = 0
    for x, y in pontos:
        for v in (x - px, y - py):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 0x20:
                saida.append(chr((0x20 | (v & 0x1F)) + 63))
                v >>= 5
            saida.append(chr(v + 63))
        px, py = x, y
    return "".join(saida)


def dia_de_referencia(datas: set[str], hoje: date) -> str | None:
    """A próxima quarta-feira (a partir de hoje) com horários no plano."""
    for k in range(0, 120):
        d = hoje + timedelta(days=k)
        if d.weekday() == DIA_REFERENCIA and d.strftime("%Y%m%d") in datas:
            return d.strftime("%Y%m%d")
    return None


def ler_gtfs(conteudo: bytes, hoje: date) -> tuple[dict, dict, dict]:
    z = zipfile.ZipFile(io.BytesIO(conteudo))
    versao = next(iter(_ler(z, "feed_info.txt")), {}).get("feed_version", "")

    # Paragens
    paragens: list[dict] = []
    for p in _ler(z, "stops.txt"):
        if (p.get("location_type") or "0") not in ("0", ""):
            continue
        try:
            lat, lon = float(p["stop_lat"]), float(p["stop_lon"])
        except (KeyError, ValueError) as e:
            raise RespostaInvalida(f"paragem sem coordenadas: {p.get('stop_id')}") from e
        if not (CAIXA[0] < lon < CAIXA[2] and CAIXA[1] < lat < CAIXA[3]):
            raise RespostaInvalida(f"paragem fora da área: {p.get('stop_id')} ({lat}, {lon})")
        mun = (p.get("municipality_name") or "").strip()
        paragens.append({"id": p["stop_id"], "lat": lat, "lon": lon, "nome": nome_paragem(p.get("stop_name") or "", p.get("tts_stop_name") or ""),
                         "municipio": _POR_DICO.get(chave_solta(mun), ""), "municipio_nome": mun})
    if len(paragens) < 5000:
        raise RespostaInvalida(f"só {len(paragens)} paragens")
    paragens.sort(key=lambda p: p["id"])
    indice = {p["id"]: i for i, p in enumerate(paragens)}
    lon0 = round(min(p["lon"] for p in paragens) - 0.001, 4)
    lat1 = round(max(p["lat"] for p in paragens) + 0.001, 4)
    lon1 = round(max(p["lon"] for p in paragens) + 0.001, 4)
    lat0 = round(min(p["lat"] for p in paragens) - 0.001, 4)
    grelha = lambda lat, lon: (round((lon - lon0) * PASSO), round((lat1 - lat) * PASSO))

    # Linhas (as variantes de uma linha, com o mesmo número, juntam-se)
    rota_linha: dict[str, str] = {}
    linhas: dict[str, dict] = {}
    for r in _ler(z, "routes.txt"):
        numero = (r.get("route_short_name") or "").strip()
        if not numero:
            raise RespostaInvalida(f"linha sem número: {r.get('route_id')}")
        rota_linha[r["route_id"]] = numero
        cor = "#" + (r.get("route_color") or "8A94A1").strip().upper()
        if numero not in linhas:
            linhas[numero] = {"nome": " ".join((r.get("route_long_name") or "").split()), "cor": cor}
    if len(linhas) < 300:
        raise RespostaInvalida(f"só {len(linhas)} linhas")

    # Dia de referência e viagens desse dia
    servicos_dia = servicos_por_dia(z)
    dia = dia_de_referencia(set(servicos_dia), hoje)
    ativos = servicos_dia.get(dia, set()) if dia else set()
    viagens: dict[str, int] = defaultdict(int)
    forma_linha: dict[str, tuple[str, str]] = {}  # shape_id → (linha, sentido)
    linha_viagem: dict[str, str] = {}
    ativas: set[str] = set()
    for t in _ler(z, "trips.txt"):
        numero = rota_linha.get(t["route_id"])
        if numero is None:
            raise RespostaInvalida(f"viagem de uma linha que não existe: {t['route_id']}")
        linha_viagem[t["trip_id"]] = numero
        if t.get("service_id") in ativos:
            viagens[numero] += 1
            ativas.add(t["trip_id"])
        if t.get("shape_id"):
            forma_linha.setdefault(t["shape_id"], (numero, t.get("direction_id") or "0"))

    # Traçados: o mais comprido de cada sentido
    formas: dict[str, list[tuple[float, int, int]]] = defaultdict(list)
    extensao: dict[str, float] = defaultdict(float)
    for s in _ler(z, "shapes.txt"):
        sid = s["shape_id"]
        if sid not in forma_linha:
            continue
        try:
            seq = float(s["shape_pt_sequence"])
            x, y = grelha(float(s["shape_pt_lat"]), float(s["shape_pt_lon"]))
        except (KeyError, ValueError) as e:
            raise RespostaInvalida(f"ponto de traçado inválido: {sid}") from e
        formas[sid].append((seq, x, y))
        d = s.get("shape_dist_traveled")
        if d:
            extensao[sid] = max(extensao[sid], float(d))
    # O GTFS indica a distância em quilómetros nuns operadores e em metros noutros; nenhuma linha tem mais de
    # 300 km nem menos de 300 m, por isso um valor acima de 300 está em metros.
    for sid, d in extensao.items():
        if d > 300:
            extensao[sid] = d / 1000
    escolhida: dict[tuple[str, str], str] = {}
    for sid, (numero, sentido) in forma_linha.items():
        atual = escolhida.get((numero, sentido))
        if sid in formas and (atual is None or extensao[sid] > extensao[atual]):
            escolhida[(numero, sentido)] = sid

    # Paragens de cada linha (em qualquer viagem) e percursos do dia de referência, numa passagem pelos horários
    try:
        paragens_linha, percursos = ler_viagens(z, linha_viagem, ativas, indice.get)
    except GtfsInvalido as e:
        raise RespostaInvalida(str(e)) from e

    # Saídas
    municipios = sorted({p["municipio"] or p["municipio_nome"] for p in paragens})
    m_indice = {m: k for k, m in enumerate(municipios)}
    m_de = lambda p: m_indice[p["municipio"] or p["municipio_nome"]]
    linhas_por_paragem: dict[int, set[str]] = defaultdict(set)
    for numero, ps in paragens_linha.items():
        for i in ps:
            linhas_por_paragem[i].add(numero)
    paragens_m = [0] * len(paragens)
    contagem_p: dict[int, int] = defaultdict(int)
    linhas_m: dict[int, set[str]] = defaultdict(set)
    for i, p in enumerate(paragens):
        k = m_de(p)
        paragens_m[i] = k
        contagem_p[k] += 1
        linhas_m[k] |= linhas_por_paragem.get(i, set())
    xy: list[int] = []
    for p in paragens:
        xy += list(grelha(p["lat"], p["lon"]))
    nomes_m = {p["municipio"] or p["municipio_nome"]: (CONCELHOS.get(p["municipio"], p["municipio_nome"]) if p["municipio"] else p["municipio_nome"]) for p in paragens}
    ordem = sorted(linhas, key=lambda n: (int(re.sub(r"\D", "", n) or 0), n))
    resumo = {
        "versao": versao,
        "dia_referencia": f"{dia[:4]}-{dia[4:6]}-{dia[6:]}" if dia else None,
        "caixa": [lon0, lat0, lon1, lat1],
        "passo": PASSO,
        "paragens": {"ids": [p["id"] for p in paragens], "xy": xy, "m": paragens_m,
                     "nomes": [p["nome"] for p in paragens], "linhas": [len(linhas_por_paragem.get(i, ())) for i in range(len(paragens))]},
        "municipios": [[m if re.fullmatch(r"\d{4}", m) else "", nomes_m[m], contagem_p[k], len(linhas_m[k])] for k, m in enumerate(municipios)],
        "linhas": [[n, linhas[n]["nome"], linhas[n]["cor"],
                    round(max((extensao[escolhida[(n, s)]] for s in ("0", "1") if (n, s) in escolhida), default=0), 1),
                    viagens.get(n, 0), len(paragens_linha.get(n, ()))] for n in ordem],
    }
    tracados = {
        "versao": versao,
        "linhas": {n: {"t": [codificar(simplificar([(x, y) for _, x, y in sorted(formas[escolhida[(n, s)]])])) for s in ("0", "1") if (n, s) in escolhida],
                       "p": sorted(paragens_linha.get(n, ()))} for n in ordem},
    }
    if sum(1 for n in ordem if tracados["linhas"][n]["t"]) < 0.9 * len(ordem):
        raise RespostaInvalida("muitas linhas sem traçado")
    return resumo, tracados, {"versao": versao, "dia_referencia": resumo["dia_referencia"], "percursos": percursos}


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    from .parlamento import _gravar

    agora = agora or datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    verificado = antigo.get("verificado")
    if not forcar and verificado and agora - datetime.fromisoformat(verificado.replace("Z", "+00:00")) < INTERVALO:
        print("Carris Metropolitana: verificado há menos de 24 horas; nada a fazer.")
        return False
    cliente = cliente or Cliente(tempo_limite=180)
    r = cliente.obter(GTFS, tamanho_maximo=TAMANHO_MAXIMO)
    resumo, tracados, percursos = ler_gtfs(r.conteudo, agora.astimezone(LISBOA).date())
    mudou = {k: antigo.get(k) for k in resumo} != resumo
    tempo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(SAIDA, {
        "fonte": "Carris Metropolitana (TML, Transportes Metropolitanos de Lisboa), GTFS",
        "pagina": PAGINA,
        "dados": PAGINA_DADOS,
        "licenca": "CC BY 4.0",
        **resumo,
        "atualizado": tempo if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "verificado": tempo,
    })
    antigos = json.loads(SAIDA_TRACADOS.read_text(encoding="utf-8")) if SAIDA_TRACADOS.exists() else {}
    if antigos != tracados:
        _gravar(SAIDA_TRACADOS, tracados)
    antigos = json.loads(SAIDA_PERCURSOS.read_text(encoding="utf-8")) if SAIDA_PERCURSOS.exists() else {}
    if antigos != percursos:
        _gravar(SAIDA_PERCURSOS, percursos)
    print(f"Carris Metropolitana: {len(resumo['linhas'])} linhas e {len(resumo['paragens']['ids'])} paragens (plano {resumo['versao']}){' (mudou)' if mudou else ''}.")
    return mudou
