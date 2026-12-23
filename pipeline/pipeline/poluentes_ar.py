"""O que Portugal lança para o ar, por fonte, e os compromissos europeus de redução (Eurostat, com os inventários que os países entregam à
Agência Europeia do Ambiente; Diretiva (UE) 2016/2284, anexo II, transposta pelo Decreto-Lei n.º 84/2018).

As parcelas são as do inventário (códigos NFR), somadas em treze grupos. Os incêndios florestais e a navegação e a aviação internacionais
são publicados à parte e não entram no total do país. Os compromissos medem-se com o «total para verificação do cumprimento», que o Eurostat
publica e que, em Portugal, não tem os Açores nem a Madeira.
Saída: data/temas/poluentes-ar.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "poluentes-ar.json"
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/env_air_emis"
PAGINA = "https://ec.europa.eu/eurostat/databrowser/view/env_air_emis/default/table?lang=en"
POLUENTES = ("PM2_5", "NOX", "SOX", "NH3", "NMVOC", "CO")
COM_META = ("SOX", "NOX", "NMVOC", "NH3", "PM2_5")
DESDE, BASE = 1990, 2005
UE = "AT BE BG CY CZ DE DK EE EL ES FI FR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split()
# grupo → começos dos códigos NFR; ganha o começo mais comprido
GRUPOS: dict[str, tuple[str, ...]] = {
    "casas": ("1A4B",), "carros": ("1A3B1", "1A3B4"), "camioes": ("1A3B2", "1A3B3"), "desgaste": ("1A3B5", "1A3B6", "1A3B7"),
    "transportes": ("1A3A1_1", "1A3A2_1", "1A3C", "1A3D1_2", "1A3D2", "1A3E"), "centrais": ("1A1A", "1A1C"), "refinacao": ("1A1B", "1B"),
    "fabricas": ("1A2", "2A", "2B", "2C", "2H", "2I", "2J", "2K", "2L"), "tintas": ("2D3", "2G"), "animais": ("3B", "3DA2A", "3DA3"),
    "campos": ("3D", "3F", "3I", "1A4C"), "residuos": ("5",), "outros": ("1A4A", "1A5A", "1A5B", "6A"),
}
FORA = {"navios": "1A3D1_1", "avioes": "1A3A1_2", "incendios": "11B"}
IGNORAR = {"1A3A2_2", "1A5C", "6B", "11A", "11C"}
# Diretiva (UE) 2016/2284, anexo II: redução em relação a 2005, em %, de 2020 a 2029 e a partir de 2030, pela ordem de COM_META
METAS: dict[str, tuple[int, ...]] = {
    "AT": (26, 41, 37, 69, 21, 36, 1, 12, 20, 46), "BE": (43, 66, 41, 59, 21, 35, 2, 13, 20, 39), "BG": (78, 88, 41, 58, 21, 42, 3, 12, 20, 41),
    "CZ": (45, 66, 35, 64, 18, 50, 7, 22, 17, 60), "CY": (83, 93, 44, 55, 45, 50, 10, 20, 46, 70), "DE": (21, 58, 39, 65, 13, 28, 5, 29, 26, 43), "DK": (35, 59, 56, 68, 35, 37, 24, 24, 33, 55),
    "EE": (32, 68, 18, 30, 10, 28, 1, 1, 15, 41), "EL": (74, 88, 31, 55, 54, 62, 7, 10, 35, 50), "ES": (67, 88, 41, 62, 22, 39, 3, 16, 15, 50),
    "FI": (30, 34, 35, 47, 35, 48, 20, 20, 30, 34), "FR": (55, 77, 50, 69, 43, 52, 4, 13, 27, 57), "HR": (55, 83, 31, 57, 34, 48, 1, 25, 18, 55),
    "HU": (46, 73, 34, 66, 30, 58, 10, 32, 13, 55), "IE": (65, 85, 49, 69, 25, 32, 1, 5, 18, 41), "IT": (35, 71, 40, 65, 35, 46, 5, 16, 10, 40),
    "LT": (55, 60, 48, 51, 32, 47, 10, 10, 20, 36), "LU": (34, 50, 43, 83, 29, 42, 1, 22, 15, 40), "LV": (8, 46, 32, 34, 27, 38, 1, 1, 16, 43),
    "MT": (77, 95, 42, 79, 23, 27, 4, 24, 25, 50), "NL": (28, 53, 45, 61, 8, 15, 13, 21, 37, 45), "PL": (59, 70, 30, 39, 25, 26, 1, 17, 16, 58),
    "PT": (63, 83, 36, 63, 18, 38, 7, 15, 15, 53), "RO": (77, 88, 45, 60, 25, 45, 13, 25, 28, 58), "SE": (22, 22, 36, 66, 25, 36, 15, 17, 19, 19),
    "SI": (63, 92, 39, 65, 23, 53, 1, 15, 25, 60), "SK": (57, 82, 36, 50, 18, 32, 15, 30, 36, 49),
}


def grupo(codigo: str) -> str | None:
    """O grupo de um código NFR (sem o prefixo «NFR»), ou None se não entra no total do país."""
    if codigo in IGNORAR or codigo in FORA.values() or codigo.startswith("_TOT"):
        return None
    return max(((len(c), g) for g, cs in GRUPOS.items() for c in cs if codigo.startswith(c)), default=(0, None))[1]


def valores(d: dict) -> dict[tuple[str, str, str], dict[int, float]]:
    """Do JSON-stat para {(poluente, fonte, país): {ano: toneladas}}."""
    ids, tam = d["id"], d["size"]
    nomes = {k: sorted(d["dimension"][k]["category"]["index"], key=d["dimension"][k]["category"]["index"].get) for k in ids}
    fora: dict[tuple[str, str, str], dict[int, float]] = {}
    for i, v in d["value"].items():
        i, pos = int(i), {}
        for k, n in zip(reversed(ids), reversed(tam)):
            i, r = divmod(i, n); pos[k] = nomes[k][r]
        if v is not None:
            fora.setdefault((pos["airpol"], pos["src_nfr"].removeprefix("NFR"), pos["geo"]), {})[int(pos["time"])] = v
    return fora


def pais(v: dict, anos: list[int]) -> dict:
    fora = {}
    for p in POLUENTES:
        g: dict[str, list[float]] = {k: [0.0] * len(anos) for k in GRUPOS}
        for (pol, fonte, _), serie in v.items():
            if pol != p or (q := grupo(fonte)) is None:
                continue
            for i, a in enumerate(anos):
                g[q][i] += serie.get(a, 0)
        total = [v[(p, "_TOT_NAT", "PT")].get(a) for a in anos]
        if None in total:
            raise ValueError(f"poluentes do ar: falta o total de {p}")
        for i, t in enumerate(total):
            if abs(sum(x[i] for x in g.values()) - t) > t * 0.02:
                raise ValueError(f"poluentes do ar: as fontes de {p} em {anos[i]} não somam o total do país")
        fora[p] = {"total": [round(x) for x in total], "fontes": {k: [round(x) for x in l] for k, l in g.items()},
                   "fora": {k: [round(v.get((p, c, "PT"), {}).get(a, 0)) for a in anos] for k, c in FORA.items()}}
    return fora


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    agora = agora or datetime.now(timezone.utc)
    if SAIDA.exists() and not forcar and agora - datetime.fromisoformat(json.loads(SAIDA.read_text("utf-8"))["atualizado"]) < timedelta(days=14):
        return False
    c = cliente or Cliente()
    pt = json.loads(c.obter(API, params={"format": "JSON", "lang": "en", "unit": "T", "geo": "PT", "airpol": list(POLUENTES), "sinceTimePeriod": str(DESDE)}).texto)
    ue = json.loads(c.obter(API, params={"format": "JSON", "lang": "en", "unit": "T", "geo": UE, "airpol": list(COM_META), "src_nfr": "NFR_TOT_NAT_C", "sinceTimePeriod": str(BASE)}).texto)
    v, w = valores(pt), valores(ue)
    anos = list(range(DESDE, max(max(s) for s in v.values()) + 1))
    au = list(range(BASE, max(max(s) for s in w.values()) + 1))
    paises = {p: {g: [round(x) if (x := w.get((p, "_TOT_NAT_C", g), {}).get(a)) is not None else None for a in au] for g in UE} for p in COM_META}
    if any(paises[p]["PT"][0] is None or paises[p]["PT"][-1] is None for p in COM_META):
        raise ValueError("poluentes do ar: faltam os totais de Portugal para os compromissos")
    SAIDA.write_text(json.dumps({
        "atualizado": agora.isoformat(timespec="seconds"), "publicado": pt["updated"][:10], "url": PAGINA, "anos": anos, "poluentes": pais(v, anos),
        "compromissos": {"anos": au, "paises": paises, "metas": {p: {g: list(METAS[g][i * 2:i * 2 + 2]) for g in UE} for i, p in enumerate(COM_META)}},
    }, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    return True
