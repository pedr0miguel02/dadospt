"""O cinema em Portugal: salas, sessões, espectadores e receitas desde 1950, de onde vêm os filmes, e cada região mês a mês.

Tudo do INE: as séries históricas das Estatísticas da Cultura e os quadros por região, por origem dos filmes e por mês. O INE só responde
bem a partir do GitHub Actions; lê-se uma vez por semana.

Saída: data/temas/cinema.json.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .ine_dados import INE, numero

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "cinema.json"
LONGAS = {"recintos": "0005365", "ecras": "0005366", "sessoes": "0005367", "espectadores": "0005368", "receitas": "0005369"}   # os dois últimos em milhares
ORIGEM = {"sessoes": "0010723", "espectadores": "0010724", "receitas": "0010725"}
REGIOES = {"recintos": "0013073", "ecras": "0013074", "sessoes": "0013118", "espectadores": "0013119", "receitas": "0013120", "ocupacao": "0013121", "porHabitante": "0013190"}
MENSAL = "0012252"
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]


def mes(periodo: str) -> str | None:
    """'Janeiro de 2023' → '2023-01'."""
    m = re.match(r"^(\S+) de (\d{4})$", periodo.strip().lower())
    return f"{m[2]}-{MESES.index(m[1]) + 1:02d}" if m and m[1] in MESES else None


def regiao(linha: dict) -> str | None:
    """As 26 NUTS III e o país; as regiões maiores ficam de fora."""
    g = str(linha.get("geocod") or "")
    return g if g == "PT" or len(g) == 3 else None


def quadro(dados: dict[str, list[dict]], periodos: list[str], chave) -> dict[str, list]:
    out: dict[str, list] = {}
    for i, p in enumerate(periodos):
        for x in dados.get(p) or []:
            k = chave(x)
            if k:
                out.setdefault(k, [None] * len(periodos))[i] = numero(x)
    return out


def conferir(d: dict) -> None:
    e = d["longo"]["espectadores"]
    if len(e) < 70 or sum(v is None for v in e) > 6:
        raise ValueError("faltam anos na série de espectadores")
    r = d["regioes"]
    if len(r["nomes"]) != 27:
        raise ValueError(f"regiões: {len(r['nomes'])}")
    soma = sum(v[-1] or 0 for k, v in r["espectadores"].items() if k != "PT")
    if abs(soma - r["espectadores"]["PT"][-1]) > soma * 0.01:
        raise ValueError("a soma das regiões não dá o país")
    o = d["origem"]["espectadores"]
    if abs(sum(o[k][-1] or 0 for k in d["origem"]["partes"]) - o["T"][-1]) > o["T"][-1] * 0.01:
        raise ValueError("a soma das origens não dá o total")


# As origens que, somadas, dão o total. O quadro traz também grupos e países que já estão dentro destas (Portugal na UE, o Reino Unido na Europa)
PARTES = ["US", "C3", "C2", "C1", "2", "1OP", "TOP"]


def recolher(forcar: bool = False, ine: INE | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    if SAIDA.exists() and not forcar:
        antes = json.loads(SAIDA.read_text(encoding="utf-8"))
        if agora - datetime.strptime(antes["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=7):
            return False
    ine = ine or INE()
    longas = {k: ine.ler(c) for k, c in LONGAS.items()}
    anos = sorted({a for d in longas.values() for a in d})
    longo = {"anos": [int(a) for a in anos], **{k: [numero(d[a][0]) if d.get(a) else None for a in anos] for k, d in longas.items()}}
    og = {k: ine.ler(c) for k, c in ORIGEM.items()}
    ao = sorted(og["espectadores"])
    nomes_o = {x["dim_3"]: x["dim_3_t"].strip() for l in og["espectadores"].values() for x in l}
    origem = {"anos": [int(a) for a in ao], "partes": PARTES, "nomes": nomes_o, **{k: quadro(d, ao, lambda x: x.get("dim_3")) for k, d in og.items()}}
    rg = {k: ine.ler(c) for k, c in REGIOES.items()}
    ar = sorted(rg["espectadores"])
    nomes = {k: x["geodsg"] for x in rg["espectadores"][ar[-1]] if (k := regiao(x))}
    regioes = {"anos": [int(a) for a in ar], "nomes": nomes, **{k: quadro(d, ar, regiao) for k, d in rg.items()}}
    m = {mes(p): l for p, l in ine.ler(MENSAL).items() if mes(p)}
    lm = sorted(m)
    d = {
        "fonte": "INE, Estatísticas da Cultura, com dados do Instituto do Cinema e do Audiovisual", "url": f"https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod={LONGAS['espectadores']}&contexto=bd&selTab=tab2",
        "atualizado": agora.strftime("%Y-%m-%dT%H:%MZ"), "longo": longo, "origem": origem, "regioes": regioes, "meses": {"meses": lm, "regioes": quadro(m, lm, regiao)},
    }
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
