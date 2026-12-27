"""O horário dos comboios de passageiros (página /transportes): CP – Comboios de Portugal e Fertagus.

Cada empresa publica o plano dos seus comboios em GTFS: publico.cp.pt/gtfs/gtfs.zip, renovado todos os dias, e
www.fertagus.pt/GTFSTMLzip/Fertagus_GTFS.zip. Lê-se uma vez por dia. É o horário planeado: não traz atrasos nem supressões do próprio dia.

O horário da CP vem sem os nomes acentuados e sem o traçado. As estações, os nomes certos e o caminho pelos carris entre cada duas estações
estão em data/transportes/ferrovia.json (web/scripts/preparar-redes-transportes.py). Uma estação nova, que ainda não esteja nesse ficheiro,
vem em «novas», no lugar que a empresa publica, e o mapa liga-a às vizinhas em linha reta até ao domingo seguinte.

Saída: data/transportes/comboios.json, com os percursos agrupados (ver agrupar_horario, em gtfs.py).
"""

from __future__ import annotations

import io
import json
import math
import re
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from .gtfs import GtfsInvalido, agrupar_horario, janela, ler, ler_paragens_das_linhas, mascaras_dos_servicos
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "transportes"
SAIDA = PASTA / "comboios.json"
INTERVALO = timedelta(hours=20)
LISBOA = ZoneInfo("Europe/Lisbon")
# Os serviços, pela ordem com que aparecem na página
TIPOS = ["AP", "IC", "IR", "R", "U", "F"]
EMPRESAS = {
    "CP": {"gtfs": "https://publico.cp.pt/gtfs/gtfs.zip", "minimo": 900},
    "Fertagus": {"gtfs": "https://www.fertagus.pt/GTFSTMLzip/Fertagus_GTFS.zip", "minimo": 80},
}


def tm06(lon: float, lat: float) -> tuple[float, float]:
    """Graus → metros PT-TM06/ETRS89 (EPSG:3763), pelas fórmulas da projeção transversa de Mercator."""
    a, f, lon0, lat0 = 6378137.0, 1 / 298.257222101, math.radians(-(8 + 7 / 60 + 59.19 / 3600)), math.radians(39 + 40 / 60 + 5.73 / 3600)
    e2 = f * (2 - f)
    n = f / (2 - f)
    A = a / (1 + n) * (1 + n**2 / 4 + n**4 / 64)
    alfa = [n / 2 - 2 * n**2 / 3 + 5 * n**3 / 16, 13 * n**2 / 48 - 3 * n**3 / 5, 61 * n**3 / 240]
    e = math.sqrt(e2)

    def meridiano(fi: float, dl: float) -> tuple[float, float]:
        t = math.sinh(math.atanh(math.sin(fi)) - e * math.atanh(e * math.sin(fi)))
        xi, eta = math.atan2(t, math.cos(dl)), math.asinh(math.sin(dl) / math.hypot(t, math.cos(dl)))
        return (A * (eta + sum(c * math.cos(2 * j * xi) * math.sinh(2 * j * eta) for j, c in enumerate(alfa, 1))),
                A * (xi + sum(c * math.sin(2 * j * xi) * math.cosh(2 * j * eta) for j, c in enumerate(alfa, 1))))

    x, y = meridiano(math.radians(lat), math.radians(lon) - lon0)
    return x, y - meridiano(lat0, 0.0)[1]


def ler_empresa(conteudo: bytes, empresa: str, codigos: dict[str, int], novas: list, primeira_nova: int, de, dias: int, origem: tuple[float, float]) -> tuple[list, str | None]:
    """As viagens de uma empresa: [(tipo, número, dias, [(estação, chegada, partida)])] e o último dia do plano."""
    try:
        z = zipfile.ZipFile(io.BytesIO(conteudo))
    except zipfile.BadZipFile as e:
        raise GtfsInvalido(f"{empresa}: o ficheiro não é um ZIP") from e
    paragens = {p["stop_id"]: p for p in ler(z, "stops.txt")}

    def indice(sid: str) -> int | None:
        chave = f"{empresa}:{sid}"
        if chave not in codigos:
            p = paragens.get(sid)
            if p is None:
                return None
            x, y = tm06(float(p["stop_lon"]), float(p["stop_lat"]))
            codigos[chave] = primeira_nova + len(novas)
            novas.append([re.sub(r"\s+", " ", p["stop_name"]).strip().replace(" - ", "-"), round((x - origem[0]) / 10), round((origem[1] - y) / 10)])
            print(f"{empresa}: estação nova, {p['stop_name']}.")
        return codigos[chave]

    tipo_rota = {r["route_id"]: ("F" if empresa == "Fertagus" else (r.get("route_short_name") or "").strip()) for r in ler(z, "routes.txt")}
    estranhos = set(tipo_rota.values()) - set(TIPOS)
    if estranhos:
        raise GtfsInvalido(f"{empresa}: serviços que a página não conhece: {sorted(estranhos)}")
    bits, ultimo = mascaras_dos_servicos(z, de, dias)
    viagem = {t["trip_id"]: t for t in ler(z, "trips.txt")}
    _, horario = ler_paragens_das_linhas(z, {k: t["route_id"] for k, t in viagem.items()}, indice)
    saida = []
    for v, ps in horario.items():
        t = viagem[v]
        numero = (t.get("trip_short_name") or "").strip() or (v if empresa == "Fertagus" else "")
        saida.append((TIPOS.index(tipo_rota[t["route_id"]]), numero, bits.get(t["service_id"], 0), ps))
    return saida, ultimo


def juntar(conteudos: dict[str, bytes], ferrovia: dict, hoje, origem: tuple[float, float]) -> dict:
    de, dias = janela(hoje)
    codigos, novas, viagens, ate = dict(ferrovia["codigos"]), [], [], {}
    for empresa, conteudo in conteudos.items():
        vs, ultimo = ler_empresa(conteudo, empresa, codigos, novas, len(ferrovia["estacoes"]), de, dias, origem)
        if len(vs) < EMPRESAS[empresa]["minimo"]:
            raise GtfsInvalido(f"{empresa}: só {len(vs)} comboios no plano")
        hoje_ha = sum(1 for _, _, m, _ in vs if m >> (hoje - de).days & 1)
        print(f"{empresa}: {len(vs)} comboios no plano, {hoje_ha} a {hoje.isoformat()} (plano até {ultimo}).")
        viagens += vs
        ate[empresa] = ultimo
    return {"de": de.isoformat(), "dias": dias, "ate": ate, "tipos": TIPOS, **({"novas": novas} if novas else {}), **agrupar_horario(viagens, com_numero=True)}


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    from .parlamento import _gravar

    agora = agora or datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    verificado = antigo.get("verificado")
    hoje = agora.astimezone(LISBOA).date()
    if not forcar and verificado and antigo.get("de") == hoje.replace(day=1).isoformat() and agora - datetime.fromisoformat(verificado.replace("Z", "+00:00")) < INTERVALO:
        print("Comboios: verificado há pouco; nada a fazer.")
        return False
    cliente = cliente or Cliente(tempo_limite=120)
    ferrovia = json.loads((PASTA / "ferrovia.json").read_text(encoding="utf-8"))
    origem = tuple(json.loads((PASTA / "mapa-portugal.json").read_text(encoding="utf-8"))["origem"])
    conteudos = {e: cliente.obter(d["gtfs"], tamanho_maximo=20_000_000).conteudo for e, d in EMPRESAS.items()}
    dados = juntar(conteudos, ferrovia, hoje, origem)
    mudou = {k: antigo.get(k) for k in dados} != dados
    tempo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(SAIDA, {**dados, "fonte": "CP – Comboios de Portugal e Fertagus, GTFS", "gtfs": {e: d["gtfs"] for e, d in EMPRESAS.items()},
                    "atualizado": tempo if mudou or not antigo.get("atualizado") else antigo["atualizado"], "verificado": tempo})
    print(f"Comboios: {len(dados['percursos'])} percursos, {len(dados['mascaras'])} calendários{' (mudou)' if mudou else ''}.")
    return mudou
