"""A qualidade do ar nas estações da APA, hora a hora, nas últimas 24 horas.

As redes de qualidade do ar da Agência Portuguesa do Ambiente enviam as medições de cada hora à
Agência Europeia do Ambiente (AEA), que as publica no seu serviço de descarga ("up-to-date data",
conjunto E2a), em ficheiros Parquet, um por ponto de amostragem e poluente. Lêem-se quatro poluentes:
dióxido de azoto (NO2), partículas PM10 e PM2,5 e ozono (O3), em µg/m³.

São medições por validar: a APA só as valida mais tarde, e os valores podem mudar ou sair. Entram as
que a AEA marca como válidas, tal como publicadas.

Os mesmos ficheiros trazem o ano civil desde 1 de janeiro. Com eles conta-se, em cada estação, o que a lei limita (Decreto-Lei
n.º 102/2010 e Diretiva (UE) 2024/2881, anexo I): a média do ano, as horas e os dias acima de cada valor. O dia é o civil em UTC
(a hora legal de inverno de Portugal continental) e precisa de 18 horas válidas; a média de oito horas do ozono, de 6. Uma estação
só conta com medições em, pelo menos, 75 % das horas do ano até agora.

A AEA dá as horas em hora da Europa Central (UTC+1); aqui guardam-se em UTC.

Estações (nome, coordenadas, rede): a lista da rede de qualidade do ar da APA (conjunto de dados de
elevado valor, em dados.gov.pt).

Licenças: os dados da AEA seguem a política de dados da AEA (licença aberta ODC-By, com indicação da fonte); as
medições e a lista das estações da APA são conjuntos de dados de elevado valor (Regulamento de Execução (UE)
2023/138), de reutilização livre com indicação da fonte.

Saída: data/meteorologia/qualidade-ar.json.
"""

from __future__ import annotations

import io
import json
import struct
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente, FonteIndisponivel, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "meteorologia" / "qualidade-ar.json"
API_URLS = "https://eeadmz1-downloads-api-appservice.azurewebsites.net/ParquetFile/urls"
ESTACOES = "https://sniambgeoviewer.apambiente.pt/GeoDocs/shpzips/qualar_estacao_inspire_vw.zip"
PAGINA_AEA = "https://eeadmz1-downloads-webapp.azurewebsites.net/"
PAGINA_ESTACOES = "https://dados.gov.pt/datasets/rede-de-estacoes-de-qualidade-do-ar"
POLUENTES = {"NO2": "8", "PM10": "5", "PM2.5": "6001", "O3": "7"}
HORAS = 24
CET = timedelta(hours=1)
TRABALHADORES = 6


class DadosInvalidos(ValueError):
    pass


def ler_dbf(conteudo: bytes) -> list[dict[str, str]]:
    """As linhas de uma tabela DBF (o formato dos atributos de uma shapefile)."""
    n = struct.unpack("<I", conteudo[4:8])[0]
    cabeca = struct.unpack("<H", conteudo[8:10])[0]
    tamanho = struct.unpack("<H", conteudo[10:12])[0]
    campos: list[tuple[str, int]] = []
    i = 32
    while conteudo[i] != 0x0D:
        campos.append((conteudo[i:i + 11].split(b"\0")[0].decode("ascii"), conteudo[i + 16]))
        i += 32
    linhas = []
    for k in range(n):
        r = conteudo[cabeca + k * tamanho:cabeca + (k + 1) * tamanho]
        if not r or r[:1] == b"*":  # apagada
            continue
        pos, linha = 1, {}
        for nome, t in campos:
            linha[nome] = r[pos:pos + t].decode("utf-8", "replace").strip()
            pos += t
        linhas.append(linha)
    return linhas


def estacoes(zip_bytes: bytes) -> dict[str, dict]:
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as z:
        nome = next(n for n in z.namelist() if n.lower().endswith(".dbf"))
        linhas = ler_dbf(z.read(nome))
    out = {}
    for r in linhas:
        cod = r.get("codigo_est", "").replace("STA-", "")
        try:
            lat, lon = float(r["latitude"]), float(r["longitude"])
        except (KeyError, ValueError):
            continue
        if not cod or r.get("data_fim"):
            continue
        out[cod] = {"nome": r.get("nome_estac", cod), "lat": round(lat, 5), "lon": round(lon, 5), "rede": r.get("rede_nome", "")}
    if len(out) < 30:
        raise DadosInvalidos(f"só {len(out)} estações")
    return out


def estacao_do_ponto(ponto: str) -> str:
    """"PT/SPO-PT01024_00008_100" → "PT01024"."""
    return ponto.split("SPO-")[-1].split("_")[0]


def medicoes(parquet: bytes, desde_utc: datetime) -> list[tuple[str, float]]:
    """[(hora UTC "AAAA-MM-DDTHH", valor)] das medições válidas desde uma hora."""
    import pyarrow.parquet as pq

    t = pq.read_table(io.BytesIO(parquet), columns=["Start", "Value", "Unit", "Validity", "AggType"]).to_pydict()
    out = []
    for inicio, valor, unidade, validade, agg in zip(t["Start"], t["Value"], t["Unit"], t["Validity"], t["AggType"]):
        if valor is None or agg != "hour" or unidade != "ug.m-3" or validade is None or int(validade) < 1:
            continue
        utc = (inicio - CET).replace(tzinfo=timezone.utc) if inicio.tzinfo is None else inicio.astimezone(timezone.utc)
        if utc >= desde_utc:
            out.append((utc.strftime("%Y-%m-%dT%H"), float(valor)))
    return out


def medias_dos_dias(horas: dict[str, float]) -> list[float]:
    """A média de cada dia com 18 horas válidas ou mais."""
    dias: dict[str, list[float]] = {}
    for h, v in horas.items():
        dias.setdefault(h[:10], []).append(v)
    return [sum(x) / len(x) for x in dias.values() if len(x) >= 18]


def maximos_de_oito_horas(horas: dict[str, float]) -> list[float]:
    """O máximo diário das médias de oito horas: cada média é do dia em que acaba e precisa de seis horas; o dia, de 18 médias."""
    t = {datetime.strptime(h, "%Y-%m-%dT%H"): v for h, v in horas.items()}
    dias: dict[object, list[float]] = {}
    for h in t:
        w = [t[k] for k in (h - timedelta(hours=i) for i in range(8)) if k in t]
        if len(w) >= 6:
            dias.setdefault((h + timedelta(minutes=59)).date(), []).append(sum(w) / len(w))
    return [max(w) for w in dias.values() if len(w) >= 18]


def conta_do_ano(pol: str, horas: dict[str, float], total_horas: int) -> dict | None:
    """O que a lei limita, numa estação: a média do ano e as horas ou os dias acima de cada valor."""
    if total_horas <= 0 or len(horas) < 0.75 * total_horas:
        return None
    media = round(sum(horas.values()) / len(horas), 1)
    if pol == "NO2":
        return {"media": media, "h200": sum(v > 200 for v in horas.values()), "d50": sum(v > 50 for v in medias_dos_dias(horas))}
    if pol == "PM10":
        dias = medias_dos_dias(horas)
        return {"media": media, "d50": sum(v > 50 for v in dias), "d45": sum(v > 45 for v in dias)}
    if pol == "PM2.5":
        return {"media": media, "d25": sum(v > 25 for v in medias_dos_dias(horas))}
    return {"d120": sum(v > 120 for v in maximos_de_oito_horas(horas)), "h180": sum(v > 180 for v in horas.values()), "h240": sum(v > 240 for v in horas.values())}


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=90)
    agora = agora or datetime.now(timezone.utc)
    est = estacoes(cliente.obter(ESTACOES).conteudo)
    desde = (agora - timedelta(hours=HORAS + 6)).replace(minute=0, second=0, microsecond=0)
    # Em janeiro há poucos dias para contar: fica o ano anterior, com o que os ficheiros ainda trouxerem ou com a última conta feita
    ano = agora.year if agora.month > 1 else agora.year - 1
    inicio_ano = datetime(ano, 1, 1, tzinfo=timezone.utc)

    # As listas de ficheiros (um pedido por poluente)
    ficheiros: list[tuple[str, str]] = []
    for pol in POLUENTES:
        corpo = {"countries": ["PT"], "cities": [], "pollutants": [pol], "dataset": 1, "source": "Api",
                 "dateTimeStart": (desde - timedelta(days=1)).strftime("%Y-%m-%dT%H:00:00Z"), "dateTimeEnd": agora.strftime("%Y-%m-%dT%H:00:00Z"),
                 "aggregationType": "hour"}
        r = cliente.obter(API_URLS, corpo_json=corpo)
        for linha in r.texto.lstrip("﻿").splitlines()[1:]:
            if linha.strip().endswith(".parquet"):
                ficheiros.append((pol, linha.strip()))
    if len(ficheiros) < 50:
        raise DadosInvalidos(f"só {len(ficheiros)} ficheiros da AEA")

    def ler(item: tuple[str, str]):
        pol, url = item
        try:
            return pol, url, medicoes(Cliente(tempo_limite=90).obter(url).conteudo, min(desde, inicio_ano))
        except (PedidoInvalido, FonteIndisponivel):
            return pol, url, None

    valores: dict[str, dict[str, dict[str, float]]] = {p: {} for p in POLUENTES}
    do_ano: dict[str, dict[str, dict[str, float]]] = {p: {} for p in POLUENTES}
    primeira, ultimo_ano = desde.strftime("%Y-%m-%dT%H"), str(ano)
    falhas = 0
    with ThreadPoolExecutor(max_workers=TRABALHADORES) as ex:
        for pol, url, med in ex.map(ler, ficheiros):
            if med is None:
                falhas += 1
                continue
            cod = estacao_do_ponto(url.rsplit("/", 1)[-1])
            if cod not in est or not med:
                continue
            # Uma estação pode ter mais de um ponto de amostragem do mesmo poluente: fica o primeiro
            destino, anual = valores[pol].setdefault(cod, {}), do_ano[pol].setdefault(cod, {})
            for hora, v in med:
                if hora >= primeira:
                    destino.setdefault(hora, v)
                if hora[:4] == ultimo_ano:
                    anual.setdefault(hora, v)
    if falhas > len(ficheiros) // 3:
        raise DadosInvalidos(f"{falhas} de {len(ficheiros)} ficheiros falharam")

    todas = sorted({h for p in valores.values() for s in p.values() for h in s})
    if not todas:
        raise DadosInvalidos("sem medições recentes")
    horas = todas[-HORAS:]
    saida_valores = {
        pol: {cod: [s.get(h) for h in horas] for cod, s in sorted(por.items()) if any(s.get(h) is not None for h in horas)}
        for pol, por in valores.items()
    }
    # O ano até ao último dia completo
    fim = min(datetime.strptime(horas[-1], "%Y-%m-%dT%H").replace(hour=0, tzinfo=timezone.utc), datetime(ano + 1, 1, 1, tzinfo=timezone.utc))
    corte, total_horas = fim.strftime("%Y-%m-%dT%H"), int((fim - inicio_ano).total_seconds() // 3600)
    contas = {pol: {cod: c for cod, s in sorted(por.items()) if (c := conta_do_ano(pol, {h: v for h, v in s.items() if h < corte}, total_horas))} for pol, por in do_ano.items()}
    usadas = sorted({cod for por in [*saida_valores.values(), *contas.values()] for cod in por})
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    carimbo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    do_periodo = {"ano": ano, "ate": (fim - timedelta(days=1)).strftime("%Y-%m-%d"), "contas": contas}
    if sum(map(len, contas.values())) < 60:  # os ficheiros deixaram de trazer o ano: fica a última conta feita
        do_periodo = antigo.get("ano") or do_periodo
        usadas = sorted({*usadas, *(cod for por in do_periodo["contas"].values() for cod in por if cod in est)})
    novo = {
        "horas": [f"{h}:00:00Z" for h in horas],
        "estacoes": {cod: est[cod] for cod in usadas},
        "valores": saida_valores,
        "ano": do_periodo,
    }
    mudou = {k: antigo.get(k) for k in novo} != novo
    _gravar(SAIDA, {
        **novo,
        "fonte": "Agência Portuguesa do Ambiente (redes de qualidade do ar), pela Agência Europeia do Ambiente (dados E2a, por validar)",
        "paginas": {"medicoes": PAGINA_AEA, "estacoes": PAGINA_ESTACOES},
        "licenca": "ODC-By (política de dados da AEA)",
        "atualizado": carimbo if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "lido": carimbo,
    })
    print(f"Qualidade do ar: {len(usadas)} estações, até {horas[-1]} UTC{' (mudou)' if mudou else ''}.")
    return mudou
