"""Períodos de referência normalizados.

Todo o projeto usa um único formato por frequência:

    diaria      2026-09-30
    semanal     2026-09-28  (o dia a que se referem os valores, ex.: preços "em vigor à segunda-feira")
    mensal      2026-09
    trimestral  2026-Q3
    semestral   2026-S2
    anual       2026
    letivo      2026        (ano letivo 2025/2026: conta pelo ano em que acaba)

As fontes usam formatos diferentes (códigos do INE, datas do BPstat, "2026M09"...).
`normalizar()` converte-os; se não reconhecer o formato, levanta um erro em vez
de adivinhar.
"""

from __future__ import annotations

import re
from calendar import monthrange
from datetime import date

FREQUENCIAS = ("diaria", "semanal", "mensal", "trimestral", "semestral", "anual", "letivo")

_PADRAO = {
    "diaria": re.compile(r"^(\d{4})-(\d{2})-(\d{2})$"),
    "semanal": re.compile(r"^(\d{4})-(\d{2})-(\d{2})$"),
    "mensal": re.compile(r"^(\d{4})-(\d{2})$"),
    "trimestral": re.compile(r"^(\d{4})-Q([1-4])$"),
    "semestral": re.compile(r"^(\d{4})-S([12])$"),
    "anual": re.compile(r"^(\d{4})$"),
    "letivo": re.compile(r"^(\d{4})$"),
}

_MESES_PT = {
    "janeiro": 1, "fevereiro": 2, "março": 3, "marco": 3, "abril": 4, "maio": 5,
    "junho": 6, "julho": 7, "agosto": 8, "setembro": 9, "outubro": 10,
    "novembro": 11, "dezembro": 12,
}


class PeriodoInvalido(ValueError):
    """O texto não corresponde a nenhum formato de período conhecido."""


def _verificar_frequencia(freq: str) -> None:
    if freq not in FREQUENCIAS:
        raise ValueError(f"frequência desconhecida: {freq!r}")


def valido(periodo: str, freq: str) -> bool:
    _verificar_frequencia(freq)
    m = _PADRAO[freq].match(periodo)
    if not m:
        return False
    if freq == "mensal":
        return 1 <= int(m.group(2)) <= 12
    if freq in ("diaria", "semanal"):
        try:
            date.fromisoformat(periodo)
        except ValueError:
            return False
    return True


def _partes(periodo: str, freq: str) -> tuple[int, int, int]:
    if not valido(periodo, freq):
        raise PeriodoInvalido(f"{periodo!r} não é um período {freq} válido")
    m = _PADRAO[freq].match(periodo)
    assert m
    grupos = [int(g) for g in m.groups()]
    return (grupos + [0, 0])[:3]  # type: ignore[return-value]


def chave(periodo: str, freq: str) -> tuple[int, int, int]:
    """Chave de ordenação cronológica."""
    return _partes(periodo, freq)


def fim(periodo: str, freq: str) -> date:
    """Último dia do período (numa série semanal, o dia a que os valores se referem)."""
    ano, a, b = _partes(periodo, freq)
    if freq in ("diaria", "semanal"):
        return date(ano, a, b)
    if freq == "mensal":
        return date(ano, a, monthrange(ano, a)[1])
    if freq == "trimestral":
        mes = a * 3
        return date(ano, mes, monthrange(ano, mes)[1])
    if freq == "semestral":
        return date(ano, 6, 30) if a == 1 else date(ano, 12, 31)
    if freq == "letivo":
        return date(ano, 8, 31)  # o ano letivo 2025/2026 acaba no verão de 2026
    return date(ano, 12, 31)


def de_data(d: date, freq: str) -> str:
    """Período que contém a data `d`."""
    _verificar_frequencia(freq)
    if freq == "diaria":
        return d.isoformat()
    if freq == "semanal":
        return date.fromordinal(d.toordinal() - d.weekday()).isoformat()  # a segunda-feira dessa semana
    if freq == "mensal":
        return f"{d.year}-{d.month:02d}"
    if freq == "trimestral":
        return f"{d.year}-Q{(d.month - 1) // 3 + 1}"
    if freq == "semestral":
        return f"{d.year}-S{1 if d.month <= 6 else 2}"
    if freq == "letivo":
        return str(d.year + 1 if d.month >= 9 else d.year)
    return str(d.year)


def seguinte(periodo: str, freq: str) -> str:
    """Período imediatamente a seguir."""
    ano, a, b = _partes(periodo, freq)
    if freq == "diaria":
        return date.fromordinal(date(ano, a, b).toordinal() + 1).isoformat()
    if freq == "semanal":
        return date.fromordinal(date(ano, a, b).toordinal() + 7).isoformat()
    if freq == "mensal":
        return f"{ano + 1}-01" if a == 12 else f"{ano}-{a + 1:02d}"
    if freq == "trimestral":
        return f"{ano + 1}-Q1" if a == 4 else f"{ano}-Q{a + 1}"
    if freq == "semestral":
        return f"{ano + 1}-S1" if a == 2 else f"{ano}-S2"
    return str(ano + 1)


def lacunas(periodos: list[str], freq: str) -> list[str]:
    """Períodos em falta entre o primeiro e o último da lista.

    Séries diárias e semanais não são verificadas: fins de semana e feriados não têm valor.
    """
    if freq in ("diaria", "semanal") or len(periodos) < 2:
        return []
    presentes = set(periodos)
    ordenados = sorted(presentes, key=lambda p: chave(p, freq))
    em_falta: list[str] = []
    atual = ordenados[0]
    ultimo = ordenados[-1]
    while atual != ultimo:
        atual = seguinte(atual, freq)
        if atual not in presentes:
            em_falta.append(atual)
    return em_falta


# --- Conversão a partir dos formatos das fontes -----------------------------

_RE_ANO = re.compile(r"^(\d{4})$")
_RE_MES = re.compile(r"^(\d{4})[-]?M?(\d{1,2})$")
_RE_TRIM = re.compile(r"^(\d{4})[-]?[QT]([1-4])$")
_RE_SEM = re.compile(r"^(\d{4})[-]?[SH]([12])$")
_RE_DATA = re.compile(r"^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$")
# Semana ISO do Eurostat ("2026-W40"): numa série semanal, fica a segunda-feira dessa semana
_RE_SEMANA_ISO = re.compile(r"^(\d{4})-?W(\d{2})$")
# Códigos de tempo do INE (ex.: "S7A2023" = ano 2023). Os prefixos para mês e
# trimestre são uma HIPÓTESE a confirmar na Fase 0 com respostas reais.
_RE_INE_ANO = re.compile(r"^S7A(\d{4})$")
_RE_INE_MES = re.compile(r"^S3A(\d{4})(\d{2})$")
_RE_INE_TRIM = re.compile(r"^S5A(\d{4})([1-4])$")
# Rótulos em português, como os que o INE usa ("Setembro de 2026",
# "3.º Trimestre de 2026", "1.º Semestre de 2026").
_RE_PT_MES = re.compile(r"^([A-Za-zçÇ]+)\s+de\s+(\d{4})$", re.IGNORECASE)
_RE_PT_TRIM = re.compile(r"^([1-4])\s*\.?\s*[ºo°]?\s*trimestre\s+de\s+(\d{4})$", re.IGNORECASE)
# Anos letivos, como a DGEEC os publica no INE: "2024 / 2025" → 2025.
_RE_LETIVO = re.compile(r"^(\d{4})\s*/\s*(\d{2}|\d{4})$")
_RE_PT_SEM = re.compile(r"^([12])\s*\.?\s*[ºo°]?\s*semestre\s+de\s+(\d{4})$", re.IGNORECASE)


def normalizar(texto: str, freq: str) -> str:
    """Converte o período como vem da fonte para o formato do projeto."""
    _verificar_frequencia(freq)
    t = str(texto).strip()

    m = _RE_DATA.match(t)
    if m:
        d = date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        return de_data(d, freq)

    if freq == "semanal" and (m := _RE_SEMANA_ISO.match(t)):
        try:
            return date.fromisocalendar(int(m.group(1)), int(m.group(2)), 1).isoformat()
        except ValueError as e:
            raise PeriodoInvalido(f"semana inválida: {texto!r}") from e

    if freq == "letivo":
        if m := _RE_LETIVO.match(t):
            ano = int(m.group(1))
            fim_ano = int(m.group(2)) if len(m.group(2)) == 4 else ano + 1
            if fim_ano != ano + 1:
                raise PeriodoInvalido(f"ano letivo estranho: {texto!r}")
            return str(fim_ano)
        if _RE_ANO.match(t):
            return t
        raise PeriodoInvalido(f"{texto!r} não é um ano letivo (esperado \"2024 / 2025\")")

    candidatos: list[tuple[str, str]] = []  # (frequência detetada, período)
    if m := _RE_INE_ANO.match(t):
        candidatos.append(("anual", m.group(1)))
    elif m := _RE_INE_MES.match(t):
        candidatos.append(("mensal", f"{m.group(1)}-{int(m.group(2)):02d}"))
    elif m := _RE_INE_TRIM.match(t):
        candidatos.append(("trimestral", f"{m.group(1)}-Q{m.group(2)}"))
    elif m := _RE_ANO.match(t):
        candidatos.append(("anual", m.group(1)))
    elif m := _RE_TRIM.match(t):
        candidatos.append(("trimestral", f"{m.group(1)}-Q{m.group(2)}"))
    elif m := _RE_SEM.match(t):
        candidatos.append(("semestral", f"{m.group(1)}-S{m.group(2)}"))
    elif m := _RE_MES.match(t):
        candidatos.append(("mensal", f"{m.group(1)}-{int(m.group(2)):02d}"))
    elif m := _RE_PT_TRIM.match(t):
        candidatos.append(("trimestral", f"{m.group(2)}-Q{m.group(1)}"))
    elif m := _RE_PT_SEM.match(t):
        candidatos.append(("semestral", f"{m.group(2)}-S{m.group(1)}"))
    elif m := _RE_PT_MES.match(t):
        mes = _MESES_PT.get(m.group(1).lower())
        if mes:
            candidatos.append(("mensal", f"{m.group(2)}-{mes:02d}"))

    for freq_detetada, periodo in candidatos:
        if freq_detetada == freq and valido(periodo, freq):
            return periodo
        if freq_detetada != freq:
            raise PeriodoInvalido(
                f"{texto!r} parece {freq_detetada}, mas a série está definida como {freq}"
            )
    raise PeriodoInvalido(f"formato de período não reconhecido: {texto!r}")
