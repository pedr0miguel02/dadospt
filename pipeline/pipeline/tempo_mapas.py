"""Os campos do tempo para os mapas da meteorologia: a previsão aberta do ECMWF (Centro Europeu de Previsão a Médio Prazo),
da Madeira e dos Açores ao Continente, de três em três horas.

Lê só os campos de que precisa (o índice diz onde está cada um no ficheiro), recorta a janela de Portugal e do Atlântico e grava um
ficheiro pequeno por variável: um byte por ponto da grelha e por hora, com a diferença para o ponto do lado e comprimido.

Estes ficheiros mudam quatro vezes por dia e não têm interesse histórico: não entram no histórico do repositório. Ficam no ramo
«tempo», que é sempre substituído (ver .github/workflows/dados.yml), e o site lê-os por /fonte/tempo.

Licença dos dados: CC BY 4.0, © ECMWF.
"""

from __future__ import annotations

import gzip
import json
import math
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "tempo"
BASE = "https://data.ecmwf.int/forecasts"
OESTE, ESTE, SUL, NORTE, PASSO = -34.0, -4.0, 28.0, 46.0, 0.25
NX = round((ESTE - OESTE) / PASSO) + 1
NY = round((NORTE - SUL) / PASSO) + 1
HORAS = 84
ESPERAS = (3, 8, 20, 45)  # segundos antes de cada nova tentativa, quando o servidor do ECMWF falha
FOLGA = 24  # com menos horas de previsão do que isto pela frente, uma falha da fonte já é um problema do site

# nome no site: (parâmetros do ECMWF, fluxo, mínimo, máximo, raiz quadrada?)
VARIAVEIS: dict[str, tuple[list[str], str, float, float, bool]] = {
    "ar": (["2t"], "oper", -20, 44, False),
    "solo": (["skt"], "oper", -25, 65, False),
    "vento_u": (["10u"], "oper", -45, 45, False),
    "vento_v": (["10v"], "oper", -45, 45, False),
    "rajada": (["10fg"], "oper", 0, 60, False),
    "nuvens": (["tcc"], "oper", 0, 100, False),
    "chuva": (["tp"], "oper", 0, 80, True),
    "pressao": (["msl"], "oper", 950, 1052, False),
    "ondas": (["swh"], "wave", 0, 16, False),
    "ondas_dir": (["mwd"], "wave", 0, 360, False),
}


def _corridas(agora: datetime) -> list[datetime]:
    """As últimas corridas do modelo, da mais recente para a mais antiga."""
    h = agora.replace(minute=0, second=0, microsecond=0)
    h -= timedelta(hours=h.hour % 6)
    return [h - timedelta(hours=6 * i) for i in range(6)]


def _endereco(corrida: datetime, fluxo: str, passo: int) -> str:
    # As corridas das 6h e das 18h têm outro nome (scda e scwv)
    f = fluxo if corrida.hour in (0, 12) else {"oper": "scda", "wave": "scwv"}[fluxo]
    return f"{BASE}/{corrida:%Y%m%d}/{corrida:%H}z/ifs/0p25/{f}/{corrida:%Y%m%d%H}0000-{passo}h-{f}-fc"


def codificar(valores: list[float | None], minimo: float, maximo: float, raiz: bool = False) -> bytes:
    """Um byte por valor: 0 é «sem valor», 1 a 255 vão do mínimo ao máximo (em raiz quadrada, para a chuva)."""
    saida = bytearray()
    for v in valores:
        if v is None or math.isnan(v):
            saida.append(0)
            continue
        f = (min(max(v, minimo), maximo) - minimo) / (maximo - minimo)
        saida.append(1 + round((math.sqrt(f) if raiz else f) * 254))
    return bytes(saida)


def diferencas(b: bytes, largura: int) -> bytes:
    """Cada ponto menos o do lado esquerdo (módulo 256): comprime muito melhor."""
    saida = bytearray(b)
    for i in range(len(b) - 1, 0, -1):
        if i % largura:
            saida[i] = (b[i] - b[i - 1]) & 255
    return bytes(saida)


def _recortar(grib: bytes) -> list[float | None]:
    """A janela de Portugal, de norte para sul e de oeste para este."""
    import eccodes as ec

    h = ec.codes_new_from_message(grib)
    try:
        ni, nj = ec.codes_get(h, "Ni"), ec.codes_get(h, "Nj")
        lat0, lon0 = ec.codes_get(h, "latitudeOfFirstGridPointInDegrees"), ec.codes_get(h, "longitudeOfFirstGridPointInDegrees")
        ec.codes_set(h, "missingValue", 9.0e20)
        v = ec.codes_get_values(h)
    finally:
        ec.codes_release(h)
    saida: list[float | None] = []
    for y in range(NY):
        j = round((lat0 - (NORTE - y * PASSO)) / PASSO)
        for x in range(NX):
            i = round(((OESTE + x * PASSO) - lon0) % 360 / PASSO) % ni
            if not 0 <= j < nj:
                raise ValueError("grelha inesperada")
            w = float(v[j * ni + i])
            saida.append(None if w > 8e20 else w)
    return saida


def pedir(http: httpx.Client, metodo: str, endereco: str, cabecalhos: dict[str, str] | None = None) -> httpx.Response:
    """Um pedido ao ECMWF. O servidor às vezes corta a ligação ou diz que está ocupado: espera-se e tenta-se outra vez."""
    for espera in (*ESPERAS, None):
        try:
            r = http.request(metodo, endereco, headers=cabecalhos)
            if r.status_code != 429 and r.status_code < 500:
                return r
            erro: Exception = httpx.HTTPStatusError(f"HTTP {r.status_code} em {endereco}", request=r.request, response=r)
        except httpx.TransportError as e:
            erro = e
        if espera is None:
            raise erro
        time.sleep(espera)
    raise AssertionError


def _publicado(saida: Path) -> dict:
    """O índice que está no site (o trabalho «Tempo» traz-o para a pasta antes de começar)."""
    try:
        return json.loads((saida / "indice.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def ainda_serve(indice: dict, agora: datetime) -> bool:
    """A previsão que está no site ainda chega para um dia inteiro?"""
    horas = indice.get("horas") or []
    return bool(horas) and datetime.strptime(horas[-1], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) - agora >= timedelta(hours=FOLGA)


def recolher(saida: Path = SAIDA, agora: datetime | None = None) -> bool:
    """Lê a corrida mais recente, se ainda não estiver no site. Uma falha passageira da fonte só é erro quando a previsão que está no
    site já não chega para um dia: até lá, a execução seguinte volta a tentar."""
    agora = agora or datetime.now(timezone.utc)
    antes = _publicado(saida)
    try:
        return _recolher(saida, agora, antes)
    except (httpx.TransportError, httpx.HTTPStatusError) as e:
        if not ainda_serve(antes, agora):
            raise
        print(f"::warning::O ECMWF não respondeu ({type(e).__name__}); fica a corrida de {antes.get('corrida')}, que ainda serve.")
        return False


def _recolher(saida: Path, agora: datetime, antes: dict) -> bool:
    inicio = agora.replace(minute=0, second=0, microsecond=0) - timedelta(hours=agora.hour % 3)
    with httpx.Client(timeout=60, follow_redirects=True, headers={"User-Agent": "Lusometro (dados oficiais; lusometro.pt)"},
                      transport=httpx.HTTPTransport(retries=3), limits=httpx.Limits(max_connections=4)) as http:
        for corrida in _corridas(agora):
            primeiro = int((inicio - corrida).total_seconds() // 3600)
            passos = [p for p in range(max(primeiro, 0), primeiro + HORAS + 1, 3)]
            if pedir(http, "HEAD", _endereco(corrida, "wave", passos[-1]) + ".index").status_code == 200:
                break
        else:
            raise ValueError("nenhuma corrida recente completa")
        if antes.get("corrida") == corrida.strftime("%Y-%m-%dT%H:%MZ"):
            print(f"Mapas do tempo: a corrida das {corrida:%H}h de {corrida:%d/%m} já está no site.")
            return False

        def indice(fluxo: str, passo: int) -> dict[str, tuple[int, int]]:
            r = pedir(http, "GET", _endereco(corrida, fluxo, passo) + ".index")
            r.raise_for_status()
            linhas = [json.loads(x) for x in r.text.splitlines()]
            return {x["param"]: (x["_offset"], x["_length"]) for x in linhas if x["levtype"] == "sfc"}

        def campo(fluxo: str, passo: int, param: str, ind: dict) -> list[float | None]:
            o, n = ind[param]
            r = pedir(http, "GET", _endereco(corrida, fluxo, passo) + ".grib2", {"Range": f"bytes={o}-{o + n - 1}"})
            if r.status_code != 206:
                raise ValueError(f"HTTP {r.status_code} em {param} {passo}h")
            return _recortar(r.content)

        # A chuva vem somada desde o início: a de cada hora é a diferença para três horas antes
        todos = sorted({p for p in passos} | {p - 3 for p in passos if p >= 3})
        with ThreadPoolExecutor(4) as ex:
            ind = {(f, p): x for (f, p), x in zip([(f, p) for f in ("oper", "wave") for p in todos],
                                                  ex.map(lambda a: indice(*a), [(f, p) for f in ("oper", "wave") for p in todos]))}
            tarefas = []
            for nome, (params, fluxo, *_resto) in VARIAVEIS.items():
                for p in (todos if nome == "chuva" else passos):
                    if params[0] in ind[(fluxo, p)]:
                        tarefas.append((nome, fluxo, p, params[0]))
            campos = {(n, p): v for (n, _, p, _), v in zip(tarefas, ex.map(lambda t: campo(t[1], t[2], t[3], ind[(t[1], t[2])]), tarefas))}
            mar = [(v or 0) < 0.5 for v in campo("oper", passos[0], "lsm", ind[("oper", passos[0])])]

    vazio: list[float | None] = [None] * (NX * NY)
    ficheiros: dict[str, bytes] = {}
    for nome, (_, _, mn, mx, raiz) in VARIAVEIS.items():
        pedacos = []
        for p in passos:
            v = campos.get((nome, p), vazio)
            if nome in ("ar", "solo"):
                v = [None if x is None else x - 273.15 for x in v]
            elif nome == "pressao":
                v = [None if x is None else x / 100 for x in v]
            elif nome == "nuvens":
                v = [None if x is None else x * (100 if max(y or 0 for y in v) <= 1.01 else 1) for x in v]
            elif nome == "chuva":
                a = campos.get((nome, p - 3))
                v = vazio if a is None else [max(0.0, ((x or 0) - (y or 0)) * 1000) for x, y in zip(v, a)]
            pedacos.append(codificar(v, mn, mx, raiz))
        ficheiros[nome] = gzip.compress(diferencas(b"".join(pedacos), NX), 9, mtime=0)
    ficheiros["mar"] = gzip.compress(bytes(1 if m else 0 for m in mar), 9, mtime=0)

    saida.mkdir(parents=True, exist_ok=True)
    # O nome de cada ficheiro leva a corrida do modelo: assim nenhuma cópia intermédia mistura duas corridas
    for nome, b in ficheiros.items():
        (saida / f"{nome}-{corrida:%Y%m%d%H}.bin").write_bytes(b)
    (saida / "indice.json").write_text(json.dumps({
        "corrida": corrida.strftime("%Y-%m-%dT%H:%MZ"), "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "horas": [(corrida + timedelta(hours=p)).strftime("%Y-%m-%dT%H:%MZ") for p in passos],
        "grelha": {"oeste": OESTE, "norte": NORTE, "passo": PASSO, "nx": NX, "ny": NY},
        "variaveis": {n: {"min": v[2], "max": v[3], **({"raiz": True} if v[4] else {})} for n, v in VARIAVEIS.items()},
        "fonte": "ECMWF", "licenca": "CC BY 4.0",
    }, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Mapas do tempo: corrida das {corrida:%H}h de {corrida:%d/%m}, {len(passos)} horas, {sum(map(len, ficheiros.values())) // 1024} KB.")
    return True
