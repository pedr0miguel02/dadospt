"""Os ensaios clínicos com medicamentos pedidos e autorizados em Portugal, desde 2006 (Infarmed).

O Infarmed publica três folhas de Excel: de 2005 a 2022 (Diretiva), 2023 e 2024, e do ano anterior ao trimestre mais recente (Regulamento
europeu). As duas primeiras não mudam; a última lê-se uma vez por semana. Os nomes das ligações mudam de trimestre para trimestre, e por isso
procuram-se na página.

Do primeiro ficheiro não se usa 2005, que só tem o segundo semestre.

Saída: data/temas/ensaios-clinicos.json.
"""

from __future__ import annotations

import html
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import xlrd

from .rede import Cliente

PAGINA = "https://www.infarmed.pt/web/infarmed/entidades/medicamentos-uso-humano/ensaios-clinicos/estatisticas-indicadores"
SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "ensaios-clinicos.json"
FASES = ["Fase I", "Fase II", "Fase III", "Fase IV"]
TIPOS = {"químic": 0, "quimic": 0, "biológic": 1, "medicamento de terapia": 2}


def ligacoes(pagina: str) -> list[str]:
    """As folhas «Evolução anual …», da mais recente para a mais antiga, como estão na página."""
    l: list[str] = []
    for u, t in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', pagina, re.S):
        u = html.unescape(u)
        if "/documents/" in u and html.unescape(re.sub(r"<[^>]+>|\s+", " ", t)).strip().lower().startswith("evolução anual") and u not in l:
            l.append(u)
    if len(l) < 3:
        raise ValueError(f"só se encontraram {len(l)} folhas na página do Infarmed")
    return l


def coluna(c: object) -> tuple[int, int] | None:
    """O ano de uma coluna e o último trimestre que inclui (4 = ano inteiro)."""
    t = str(int(c)) if isinstance(c, float) else str(c)
    if m := re.fullmatch(r"\s*(20\d\d)\s*\*?\s*", t):
        return int(m[1]), 4
    if m := re.fullmatch(r"\s*∑\s*(?:(\d)T)?\s*(20\d\d)\s*", t):
        return int(m[2]), int(m[1] or 1)
    return None


def linhas(bruto: bytes) -> list[list]:
    folha = xlrd.open_workbook(file_contents=bruto).sheet_by_index(0)
    return [folha.row_values(r) for r in range(folha.nrows)]


def quadros(folha: list[list]) -> dict[str, dict[str, dict[int, float]]]:
    """Título de cada quadro → linha → ano → valor. Um quadro começa na linha que tem os anos."""
    out: dict[str, dict[str, dict[int, float]]] = {}
    atual, colunas = None, {}
    for l in folha:
        titulo = re.sub(r"\s+", " ", str(l[0])).strip()
        anos = {i: c for i, x in enumerate(l[1:], 1) if (c := coluna(x))}
        if anos and titulo:
            # Um dos quadros tem, ao lado, outro com percentagens dos mesmos anos: ficam só as primeiras colunas
            vistos: set[int] = set()
            colunas = {i: a for i, (a, _) in anos.items() if not (a in vistos or vistos.add(a))}
            atual = out.setdefault(titulo, {})
        elif not titulo or titulo.lower().startswith("nota"):
            atual = None
        elif atual is not None:
            v = {a: float(l[i]) for i, a in colunas.items() if isinstance(l[i], float)}
            if v:
                atual.setdefault(titulo.lstrip("* ").strip(), {}).update(v)
    return out


def achar(q: dict, comeco: str, linha: str) -> dict[str, dict[int, float]]:
    """O quadro cujo título começa assim e que tem uma linha começada por `linha`."""
    for t, d in q.items():
        if t.lower().startswith(comeco.lower()) and any(k.lower().startswith(linha.lower()) for k in d):
            return d
    raise ValueError(f"falta o quadro «{comeco}» com «{linha}»: {list(q)}")


def valor(d: dict[str, dict[int, float]], comeco: str) -> dict[int, float]:
    return next((v for k, v in d.items() if k.lower().startswith(comeco.lower())), {})


def juntar(folhas: list[list[list]]) -> dict:
    """Junta as três folhas (da mais recente para a mais antiga)."""
    nova, media, velha = (quadros(f) for f in folhas[:3])
    cabecas = [c for l in folhas[0] for x in l[1:] if (c := coluna(x))]
    fim, trimestre = max(cabecas, key=lambda c: (c[0], -c[1]))
    anos = list(range(2006, fim + 1))
    a = {str(x): {} for x in anos}

    def por(d: dict[int, float], campo: str, i: int | None = None, tamanho: int = 0) -> None:
        for ano, v in d.items():
            if str(ano) in a:
                if i is None:
                    a[str(ano)].setdefault(campo, round(v))
                else:
                    l = a[str(ano)].setdefault(campo, [0] * tamanho)
                    l[i] += round(v)

    vistos: set[tuple[str, int]] = set()

    def so_novos(d: dict[int, float], campo: str) -> dict[int, float]:
        """O mesmo ano pode vir em duas folhas: vale a mais recente."""
        return {k: v for k, v in d.items() if (campo, k) not in vistos}

    for q in (nova, media, velha):
        antiga = q is velha
        f = achar(q, "Fases de Desenvolvimento", "Fase I")
        lidos: set[tuple[str, int]] = set()
        for i, n in enumerate(FASES):
            v = so_novos(next(v for k, v in f.items() if k.lower() == n.lower()), "fases")
            por(v, "fases", i, 4)
            lidos |= {("fases", k) for k in v}
        por(so_novos(valor(f, "Total"), "fases"), "submetidos")
        p = achar(q, "Tipo de Promotor", "Indústria")
        for i, n in enumerate(("Indústria", "Académico")):
            v = so_novos(valor(p, n), "promotor")
            por(v, "promotor", i, 2)
            lidos |= {("promotor", k) for k in v}
        for n, v in achar(q, "Tipo de Medicamento", "Quími" if not antiga else "Quimica").items():
            k = n.lower()
            i = 3 if "&" in k else next((x for c, x in TIPOS.items() if k.startswith(c)), None)
            if i is not None:
                v = so_novos(v, "tipo")
                por(v, "tipo", i, 4)
                lidos |= {("tipo", x) for x in v}
        vistos |= lidos
    # Autorizados: o quadro de 2012 em diante da folha mais recente, e antes disso o da antiga
    por(valor(achar(nova, "Pedido de AEC", "Nº de EC autorizados"), "Nº de EC autorizados"), "autorizados")
    pedidos = achar(velha, "Pedido de Autorização de E", "Nº de submetidos")
    por(valor(pedidos, "Nº de autorizados"), "autorizados")
    # Tempo médio até à decisão: no regime antigo, em dias de calendário; no novo, da submissão à autorização
    por(valor(pedidos, "Tempo Médio de Decisão (Dias de calendário"), "dias")
    for q in (nova, media):
        t = achar(q, "Tempo médio total de autor", "Tempo médio total (dias) d")
        for n, v in t.items():
            por(v, "dias" if "multinacion" in n.lower() else "diasPortugal")
        for i, n in enumerate(("Nº de EC mononacionais", "Nº de EC multinacionais")):
            v = so_novos(valor(achar(q, "Classificação de acordo com os EM", n), n), "paises")
            por(v, "paises", i, 2)
        vistos |= {("paises", k) for k in v}
    atc = {k.split(" (")[0].strip(): {str(x): round(v) for x, v in d.items() if x >= 2006} for k, d in achar(velha, "Classificação ATC", "Antineoplásicos").items() if not k.lower().startswith(("restantes", "total"))}
    areas = {re.sub(r"\s*\[.*", "", k).strip(): {str(x): round(v) for x, v in d.items()} for k, d in achar(nova, "Área terapêutica", "Neoplasias").items()}
    return {"anos": anos, "trimestre": trimestre, "porAno": a, "atc": atc, "areas": areas}


def conferir(d: dict) -> None:
    for ano, x in d["porAno"].items():
        for campo in ("fases", "promotor", "tipo"):
            if abs(sum(x[campo]) - x["submetidos"]) > 1:
                raise ValueError(f"{ano}: {campo} somam {sum(x[campo])}, os pedidos são {x['submetidos']}")
        if not 50 < x["submetidos"] < 1000 or not x.get("autorizados") or (int(ano) > 2006 and not 10 < x.get("dias", 0) < 300):
            raise ValueError(f"{ano}: {x}")
    if len(d["atc"]) < 12 or len(d["areas"]) < 15:
        raise ValueError(f"{len(d['atc'])} grupos e {len(d['areas'])} áreas")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    if SAIDA.exists() and not forcar:
        antes = json.loads(SAIDA.read_text(encoding="utf-8"))
        if agora - datetime.strptime(antes["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=7):
            return False
    http = http or Cliente(tempo_limite=60)
    d = juntar([linhas(http.obter(u, tamanho_maximo=20_000_000).conteudo) for u in ligacoes(http.obter(PAGINA, tamanho_maximo=5_000_000).texto)[:3]])
    conferir(d)
    SAIDA.write_text(json.dumps({"fonte": "Infarmed, Estatísticas de avaliação de ensaios clínicos", "url": PAGINA, "atualizado": agora.strftime("%Y-%m-%dT%H:%MZ"), **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
