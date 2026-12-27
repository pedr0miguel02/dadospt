"""Leitura de planos de rede em GTFS (General Transit Feed Specification), comum às redes de /transportes.

Daqui saem, para cada rede:
- os dias com serviço (calendar.txt e calendar_dates.txt) e o dia de referência: a próxima quarta-feira com horários
  no plano ou, num plano que já acabou, a última quarta-feira que tem;
- as paragens por onde cada linha passa (em qualquer dia do plano) e quantas viagens tem no dia de referência;
- o horário: cada percurso (as paragens e os tempos entre elas) com as horas de partida e os dias em que se faz.

O horário é o planeado. Não há aqui atrasos nem supressões.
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


def janela(hoje: date) -> tuple[date, int]:
    """O período do horário que se guarda: do primeiro dia do mês até 17 dias depois do fim do mês.

    Começar sempre no dia 1 evita que o ficheiro mude todos os dias só porque os dias passam."""
    de = hoje.replace(day=1)
    fim = (de + timedelta(days=32)).replace(day=1) + timedelta(days=16)
    return de, (fim - de).days + 1


def mascaras_dos_servicos(z: zipfile.ZipFile, de: date, dias: int) -> tuple[dict[str, int], str | None]:
    """Para cada serviço do plano, os dias da janela em que se faz (o bit k é o dia «de + k»), e o último dia do plano.

    Depois do último dia de um plano que ainda não foi substituído, repete-se a mesma semana, com o aviso na página."""
    por_dia = servicos_por_dia(z)
    if not por_dia:
        raise GtfsInvalido("o GTFS não tem dias com serviço")
    ultimo = datetime.strptime(max(por_dia), "%Y%m%d").date()
    bits: dict[str, int] = defaultdict(int)
    for k in range(dias):
        d = de + timedelta(days=k)
        while d > ultimo:
            d -= timedelta(days=7)
        for s in por_dia.get(d.strftime("%Y%m%d"), ()):
            bits[s] |= 1 << k
    return bits, ultimo.isoformat()


def ler_paragens_das_linhas(z: zipfile.ZipFile, linha_da_viagem: dict[str, str], indice: Callable[[str], int | None]) -> tuple[dict[str, set[int]], dict[str, list[tuple[int, int, int]]]]:
    """Uma passagem por stop_times.txt: as paragens de cada linha e, por viagem, [(paragem, chegada, partida)] em segundos."""
    if "stop_times.txt" not in z.namelist():
        raise GtfsInvalido("o GTFS não tem stop_times.txt")
    leitor = csv.reader(io.TextIOWrapper(z.open("stop_times.txt"), encoding="utf-8-sig", newline=""))
    cab = next(leitor)
    try:
        c_viagem, c_paragem, c_seq = cab.index("trip_id"), cab.index("stop_id"), cab.index("stop_sequence")
        c_chegada, c_partida = cab.index("arrival_time"), cab.index("departure_time")
    except ValueError as e:
        raise GtfsInvalido("stop_times.txt sem as colunas esperadas") from e
    paragens_linha: dict[str, set[int]] = defaultdict(set)
    horario: dict[str, array] = {}
    cache_paragem: dict[str, int] = {}
    for r in leitor:
        v = r[c_viagem]
        linha = linha_da_viagem.get(v)
        if linha is None:
            raise GtfsInvalido(f"horário de uma viagem que não existe: {v}")
        sid = r[c_paragem]
        i = cache_paragem.get(sid)
        if i is None:
            i = indice(sid)
            if i is None:
                raise GtfsInvalido(f"horário com uma paragem que não existe: {sid}")
            cache_paragem[sid] = i
        paragens_linha[linha].add(i)
        cheg, part = r[c_chegada] or r[c_partida], r[c_partida] or r[c_chegada]
        if not cheg:
            continue  # paragem sem hora marcada
        a = horario.setdefault(v, array("l"))
        a.extend((int(float(r[c_seq])), i, segundos(cheg), segundos(part)))
    return paragens_linha, {v: [q[1:] for q in sorted(zip(a[0::4], a[1::4], a[2::4], a[3::4]))] for v, a in horario.items()}


def agrupar_horario(viagens: list[tuple[int, str, int, list[tuple[int, int, int]]]], com_numero: bool) -> dict:
    """As viagens [(tipo ou linha, número, dias, [(paragem, chegada, partida)])] agrupadas por percurso, para o ficheiro ficar pequeno.

    Tempos em meios minutos. Cada percurso: [tipo, [paragens], [chegada e partida de cada paragem, desde a partida da primeira],
    [partida, dias, número, partida, dias, número…]], com os dias como índice de «mascaras»."""
    mascaras: dict[int, int] = {}
    grupos: dict[tuple, list] = {}
    for tipo, numero, dias, paragens in viagens:
        if not dias or len(paragens) < 2:
            continue
        meio = lambda s: round(s / 30)
        t0 = paragens[0][2]
        tempos: list[int] = []
        antes = 0
        for k, (_, cheg, part) in enumerate(paragens[1:], 1):
            c = max(antes, meio(cheg - t0))
            p = max(c, meio(part - t0))
            tempos.append(c)
            if k < len(paragens) - 1:
                tempos.append(p)
            antes = p
        m = mascaras.setdefault(dias, len(mascaras))
        g = grupos.setdefault((tipo, tuple(p for p, _, _ in paragens), tuple(tempos)), [])
        g.append((meio(t0), m, numero))
    percursos = []
    for (tipo, seq, tempos), ps in sorted(grupos.items()):
        plano: list = []
        for t, m, n in sorted(ps):
            plano += [t, m, n] if com_numero else [t, m]
        percursos.append([tipo, list(seq), list(tempos), plano])
    return {"mascaras": [format(m, "x") for m in mascaras], "percursos": percursos}


def codificar(pontos: list[tuple[int, int]]) -> str:
    """«Encoded polyline»: as diferenças entre pontos seguidos, em letras."""
    saida, px, py = [], 0, 0
    for x, y in pontos:
        for v in (x - px, y - py):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 0x20:
                saida.append(chr((0x20 | (v & 0x1F)) + 63))
                v >>= 5
            saida.append(chr(v + 63))
        px, py = x, y
    return "".join(saida)


def simplificar(pontos: list[tuple[int, int]], tolerancia: float = 1.4) -> list[tuple[int, int]]:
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
