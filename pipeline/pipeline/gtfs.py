"""Leitura de planos de rede em GTFS (General Transit Feed Specification), comum às redes de /transportes.

Daqui saem, para cada rede:
- os dias com serviço (calendar.txt e calendar_dates.txt) e o dia de referência: a próxima quarta-feira com horários
  no plano ou, num plano que já acabou, a última quarta-feira que tem;
- os percursos de cada linha nesse dia: a sequência das paragens e os minutos entre elas, tirados de uma viagem do
  horário (a que parte mais perto do meio-dia), e quantas viagens fazem esse percurso nesse dia;
- as paragens por onde cada linha passa (em qualquer dia do plano).

Os percursos servem para indicar, na página, que linhas apanhar entre dois pontos e quanto tempo demora cada troço,
segundo o horário publicado.
"""

from __future__ import annotations

import csv
import io
import re
import zipfile
from array import array
from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Callable, Iterator

DIA_REFERENCIA = 2  # quarta-feira
MEIO_DIA = 12 * 3600


class GtfsInvalido(ValueError):
    """O GTFS não tem a forma esperada."""


def ler(z: zipfile.ZipFile, nome: str, obrigatorio: bool = True) -> Iterator[dict]:
    if nome not in z.namelist():
        if obrigatorio:
            raise GtfsInvalido(f"o GTFS não tem {nome}")
        return iter(())
    return csv.DictReader(io.TextIOWrapper(z.open(nome), encoding="utf-8-sig", newline=""))


def segundos(hora: str) -> int:
    """«25:10:00» → segundos desde a meia-noite (as horas do GTFS passam das 24 nas viagens da madrugada)."""
    h, m, s = (hora.strip() or "0:0:0").split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def servicos_por_dia(z: zipfile.ZipFile) -> dict[str, set[str]]:
    """{«AAAAMMDD»: serviços com viagens nesse dia}, juntando calendar.txt e as exceções de calendar_dates.txt."""
    dias: dict[str, set[str]] = defaultdict(set)
    for c in ler(z, "calendar.txt", obrigatorio=False):
        try:
            d0 = datetime.strptime(c["start_date"], "%Y%m%d").date()
            d1 = datetime.strptime(c["end_date"], "%Y%m%d").date()
        except (KeyError, ValueError) as e:
            raise GtfsInvalido(f"calendário inválido: {c.get('service_id')}") from e
        semana = [c.get(k) == "1" for k in ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")]
        d = d0
        while d <= d1 and (d - d0).days < 800:
            if semana[d.weekday()]:
                dias[d.strftime("%Y%m%d")].add(c["service_id"])
            d += timedelta(days=1)
    for c in ler(z, "calendar_dates.txt", obrigatorio=False):
        if c.get("exception_type") == "1":
            dias[c["date"]].add(c["service_id"])
        elif c.get("exception_type") == "2":
            dias[c["date"]].discard(c["service_id"])
    return {d: s for d, s in dias.items() if s}


def dia_de_referencia(datas: set[str], hoje: date, recuar: bool = True) -> str | None:
    """A próxima quarta-feira (a partir de hoje) com horários; se o plano já acabou, a última que tem."""
    for k in range(0, 120):
        d = hoje + timedelta(days=k)
        if d.weekday() == DIA_REFERENCIA and d.strftime("%Y%m%d") in datas:
            return d.strftime("%Y%m%d")
    if recuar:
        quartas = sorted(d for d in datas if datetime.strptime(d, "%Y%m%d").weekday() == DIA_REFERENCIA)
        if quartas:
            return quartas[-1]
    return None


def iso(d: str | None) -> str | None:
    return f"{d[:4]}-{d[4:6]}-{d[6:]}" if d else None


_MENORES = {"a", "à", "ao", "aos", "as", "às", "com", "da", "das", "de", "do", "dos", "e", "em", "na", "nas", "no", "nos", "o", "os", "via"}
_SIGLAS = {"APDL", "CM", "CTT", "CUF", "EB", "EM", "EN", "ER", "ES", "IC", "IP", "ESE", "ETAR", "FC", "FEUP", "GNR", "II", "III", "IPO", "ISCAP", "ISEP", "ISMAI",
           "IV", "PSP", "SMAS", "TIC", "UP", "VI", "VII", "VIII"}
_SUFIXOS = {"TA", "TAS", "TO", "TOS", "RA", "RAS", "R", "MA", "GO"}  # S.ta, S.ra, L.go...


def nome_proprio(nome: str) -> str:
    """Um nome escrito todo em maiúsculas («AV.ALIADOS - HOSP. S. JOÃO») passa a «Av. Aliados - Hosp. S. João».

    Os nomes que já vêm com minúsculas ficam como estão (só se arrumam os espaços)."""
    nome = " ".join(nome.split())
    if not nome or nome.upper() != nome or not any(c.isalpha() for c in nome):
        return nome

    # Espaço depois de um ponto colado à palavra seguinte («AV.ALIADOS»), menos nas abreviaturas «S.TA», «S.RA»
    def espaco(m: re.Match) -> str:
        antes, depois = m.group(1), m.group(2)
        if len(antes) == 1 and depois.upper() in _SUFIXOS:
            return m.group(0)
        return f"{antes}. {depois}"

    nome = re.sub(r"([A-Za-zÀ-ÿ]+)\.([A-Za-zÀ-ÿ]+)", espaco, nome)
    nome = re.sub(r"([A-Za-zÀ-ÿ]+)\.([A-Za-zÀ-ÿ]+)", espaco, nome)
    nome = re.sub(r"\)(?=[A-Za-zÀ-ÿ0-9])", ") ", nome)

    def palavra(p: str, primeira: bool) -> str:
        nucleo = p.strip("()")
        if not nucleo:
            return p
        if nucleo in _SIGLAS or re.fullmatch(r"(?:[A-Z]\.)+", nucleo) or any(c.isdigit() for c in nucleo):
            return p
        if "'" in nucleo:  # D'ESTE → d'Este
            a, b = nucleo.split("'", 1)
            novo = (a.lower() if not primeira else a.capitalize()) + "'" + b.capitalize()
            return p.replace(nucleo, novo)
        if "-" in nucleo:
            novo = "-".join(palavra(x, True) for x in nucleo.split("-"))
            return p.replace(nucleo, novo)
        baixo = nucleo.lower()
        if not primeira and baixo in _MENORES and not p.startswith("("):
            return p.replace(nucleo, baixo)
        partes = baixo.split(".")
        novo = ".".join([partes[0].capitalize()] + partes[1:])
        return p.replace(nucleo, novo)

    palavras = nome.split(" ")
    return " ".join(palavra(p, k == 0) for k, p in enumerate(palavras))


def ler_viagens(
    z: zipfile.ZipFile,
    linha_da_viagem: dict[str, str],
    ativas: set[str],
    indice: Callable[[str], int | None],
) -> tuple[dict[str, set[int]], list[list]]:
    """Uma passagem por stop_times.txt.

    Devolve as paragens de cada linha (em qualquer viagem do plano) e os percursos do dia de referência:
    [linha, viagens nesse dia, [paragens pela ordem], [minutos desde a primeira paragem]], ordenados por linha e
    pelo número de viagens."""
    if "stop_times.txt" not in z.namelist():
        raise GtfsInvalido("o GTFS não tem stop_times.txt")
    leitor = csv.reader(io.TextIOWrapper(z.open("stop_times.txt"), encoding="utf-8-sig", newline=""))
    cab = next(leitor)
    try:
        c_viagem, c_paragem, c_seq = cab.index("trip_id"), cab.index("stop_id"), cab.index("stop_sequence")
    except ValueError as e:
        raise GtfsInvalido("stop_times.txt sem as colunas esperadas") from e
    c_partida = cab.index("departure_time") if "departure_time" in cab else -1
    c_chegada = cab.index("arrival_time") if "arrival_time" in cab else -1

    paragens_linha: dict[str, set[int]] = defaultdict(set)
    horario: dict[str, array] = {}
    cache_viagem, cache_linha, cache_ativa = None, None, False
    cache_paragem: dict[str, int] = {}
    for r in leitor:
        v = r[c_viagem]
        if v != cache_viagem:
            cache_viagem = v
            cache_linha = linha_da_viagem.get(v)
            if cache_linha is None:
                raise GtfsInvalido(f"horário de uma viagem que não existe: {v}")
            cache_ativa = v in ativas
        sid = r[c_paragem]
        i = cache_paragem.get(sid)
        if i is None:
            i = indice(sid)
            if i is None:
                raise GtfsInvalido(f"horário com uma paragem que não existe: {sid}")
            cache_paragem[sid] = i
        paragens_linha[cache_linha].add(i)
        if cache_ativa:
            hora = (r[c_partida] if c_partida >= 0 else "") or (r[c_chegada] if c_chegada >= 0 else "")
            if not hora:
                continue  # paragens sem hora marcada (interpoladas): ficam no traçado, não no tempo
            a = horario.get(v)
            if a is None:
                a = horario[v] = array("l")
            a.extend((int(float(r[c_seq])), i, segundos(hora)))

    grupos: dict[tuple, dict] = {}
    for v, a in horario.items():
        trios = sorted(zip(a[0::3], a[1::3], a[2::3]))
        if len(trios) < 2:
            continue
        paragens = tuple(p for _, p, _ in trios)
        t0 = trios[0][2]
        chave = (linha_da_viagem[v], paragens)
        g = grupos.get(chave)
        if g is None:
            g = grupos[chave] = {"viagens": 0, "melhor": None, "minutos": None}
        g["viagens"] += 1
        distancia = abs((t0 % 86400) - MEIO_DIA)
        if g["melhor"] is None or distancia < g["melhor"]:
            minutos, ultimo = [], 0
            for _, _, t in trios:
                m = max(ultimo, round((t - t0) / 60))
                minutos.append(m)
                ultimo = m
            g["melhor"], g["minutos"] = distancia, minutos
    percursos = [[linha, g["viagens"], list(paragens), g["minutos"]] for (linha, paragens), g in grupos.items()]
    percursos.sort(key=lambda p: (p[0], -p[1], p[2]))
    return paragens_linha, percursos
