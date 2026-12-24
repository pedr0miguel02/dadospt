"""O desporto federado: praticantes por modalidade, sexo e distrito desde 2004, e os clubes, treinadores e árbitros de cada modalidade.

INE, com dados do Instituto Português do Desporto e Juventude. Valores tal como publicados. Uma pessoa inscrita em duas federações conta duas vezes.
Lê-se de duas em duas semanas: os dados mudam uma vez por ano. Saída: data/temas/desporto.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from .ine_dados import INE, numero

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "desporto.json"
PRATICANTES, DISTRITOS, CLUBES, TREINADORES, ARBITROS = "0001122", "0001134", "0011300", "0014367", "0014369"


def _int(r: dict) -> int | None:
    v = numero(r)
    return None if v is None else int(round(v))


def por_sexo(dados: dict[str, list[dict]], chave: str) -> tuple[list[int], dict[str, list]]:
    """Os anos e, por modalidade ou distrito, [homens, mulheres] em cada um (None quando o INE não tem)."""
    anos = sorted(int(a) for a in dados)
    out: dict[str, list] = {}
    for i, a in enumerate(anos):
        x: dict[str, dict[str, int | None]] = {}
        for r in dados[str(a)]:
            x.setdefault(r[chave], {})[r["dim_3_t"]] = _int(r)
        for k, v in x.items():
            out.setdefault(k, [None] * len(anos))[i] = None if v.get("H") is None or v.get("M") is None else [v["H"], v["M"]]
    return anos, out


def montar(ine) -> dict:
    anos, prat = por_sexo(ine.ler(PRATICANTES), "dim_4_t")
    anos_d, dist = por_sexo(ine.ler(DISTRITOS), "geocod")
    c = ine.ler(CLUBES)
    anos_c = sorted(int(a) for a in c)
    clubes: dict[str, list] = {}
    for i, a in enumerate(anos_c):
        for r in c[str(a)]:
            clubes.setdefault(r["dim_3_t"], [None] * len(anos_c))[i] = _int(r)
    anos_t, trein = por_sexo(ine.ler(TREINADORES), "dim_4_t")
    anos_a, arb = por_sexo(ine.ler(ARBITROS), "dim_4_t")
    # Os distritos e as regiões autónomas, sem os totais nem quem vive no estrangeiro
    dist = {k: v for k, v in dist.items() if k in {"2", "3", "PT"} or (len(k) == 2 and k.isdigit())}
    return {"anos": anos, "praticantes": prat, "anosDistritos": anos_d, "distritos": dist, "anosClubes": anos_c, "clubes": clubes, "anosTreinadores": anos_t, "treinadores": trein, "anosArbitros": anos_a, "arbitros": arb}


def conferir(d: dict) -> None:
    if d["anos"][0] != 2004 or d["anos"][-1] < 2024 or len(d["praticantes"]) != 22 or len(d["distritos"]) != 21:
        raise ValueError(f"desporto: {d['anos'][0]} a {d['anos'][-1]}, {len(d['praticantes'])} modalidades, {len(d['distritos'])} distritos")
    for i, a in enumerate(d["anos"]):
        soma = sum(sum(v[i] or [0, 0]) for k, v in d["praticantes"].items() if k != "Total")
        if abs(soma - sum(d["praticantes"]["Total"][i])) > 5:
            raise ValueError(f"desporto, {a}: as modalidades somam {soma}")


def recolher(forcar: bool = False, ine=None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and (datetime.now(timezone.utc) - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00"))).days < 14:
        print("Desporto: lido há menos de duas semanas.")
        return False
    d = montar(ine or INE())
    conferir(d)
    SAIDA.write_text(json.dumps({"fonte": "INE, com dados do Instituto Português do Desporto e Juventude", "url": f"https://www.ine.pt/xurl/ind/{PRATICANTES}", "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Desporto: {d['anos'][0]} a {d['anos'][-1]}, {len(d['praticantes']) - 1} modalidades.")
    return any(antes.get(k) != v for k, v in d.items())
