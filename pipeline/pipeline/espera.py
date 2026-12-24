"""As listas de espera do SNS (página /listas-de-espera): quem está inscrito para cirurgia e quantos ainda estão dentro do prazo legal, hospital a
hospital e mês a mês; as primeiras consultas feitas dentro do prazo; e quantas cirurgias se fazem por ano.

Portal da Transparência do SNS. O prazo é o tempo máximo de resposta garantido (TMRG) da Portaria n.º 153/2017, que passou a contar em janeiro de
2018: antes disso só se guardam os totais. Por hospital, começa em janeiro de 2024, quando as unidades locais de saúde substituíram os centros
hospitalares. As consultas e as cirurgias vêm somadas desde janeiro de cada ano. Os meses mais recentes são provisórios.
Lê-se de dois em dois dias. Saída: data/temas/espera.json.
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente
from .sns import exportar

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "espera.json"
CIRURGIA, CIRURGIA_ANTES, CONSULTAS, FEITAS = "inscritos-em-lic-dentro-do-tmrg-180-dias", "inscritos-lic-dentro-tmrg", "consultas-em-tempo-real", "intervencoes-cirurgicas"
TOTAL, DENTRO = "no_de_doentes_inscritos_sigic", "no_de_doentes_inscritos_dentro_do_tmrg_sigic"
C_TOTAL, C_DENTRO = "no_primeiras_ce_realizadas_com_registo_no_cth", "no_primeiras_ce_prestadas_dentro_do_tmrg"
DESDE = "2024-01"
# O portal arredonda a longitude de algumas instituições para o grau inteiro: usa-se a da cidade onde fica a sede
LONGITUDES = {"Braga": -8.399, "Santa Maria": -9.161, "Gaia/Espinho": -8.594, "Amadora/Sintra": -9.246, "Tâmega e Sousa": -8.311, "Médio Ave": -8.477, "Oeste": -9.132, "Arco Ribeirinho": -9.059, "Cova da Beira": -7.493, "Guarda": -7.273}
IPO = {"Porto": "IPO do Porto", "Lisboa": "IPO de Lisboa", "Centro": "IPO de Coimbra"}


def curto(n: str) -> str:
    """«Unidade Local de Saúde de Vila Nova de Gaia/Espinho, EPE» → «Gaia/Espinho»."""
    n = re.sub(r",\s*(E\.?P\.?E\.?|PPP)\s*$", "", " ".join(n.split()))
    if "Oncologia" in n:
        return IPO[n.rsplit("-", 1)[1].strip()]
    n = re.sub(r"^Unidade Local de Saúde (?:d[aeo]s? )?(?:Região de )?", "", n)
    return n.replace("Vila Nova de ", "").replace("Trás-os-Montes e Alto Douro", "Trás-os-Montes")


def por_mes(linhas: list[dict], total: str, dentro: str) -> dict[str, list[int]]:
    s: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for r in linhas:
        s[r["tempo"]][0] += r[total] or 0
        s[r["tempo"]][1] += r[dentro] or 0
    return dict(sorted(s.items()))


def por_ano(linhas: list[dict], campos: tuple[str, ...]) -> list[list]:
    """[ano, último mês, somas]: os valores já vêm acumulados desde janeiro, por isso vale o mês mais recente de cada ano."""
    fim: dict[str, str] = {}
    for r in linhas:
        fim[r["tempo"][:4]] = max(fim.get(r["tempo"][:4], ""), r["tempo"])
    return [[int(a), int(m[5:]), *(sum(r[c] or 0 for r in linhas if r["tempo"] == m) for c in campos)] for a, m in sorted(fim.items())]


def hospitais(cirurgia: list[dict], consultas: list[dict]) -> list[dict]:
    ultimo = max(r["tempo"] for r in cirurgia)
    meses = sorted({r["tempo"] for r in cirurgia if r["tempo"] >= DESDE})
    out = []
    for r in (r for r in cirurgia if r["tempo"] == ultimo):
        i, n = r["instituicao"], curto(r["instituicao"])
        m = {x["tempo"]: x for x in cirurgia if x["instituicao"] == i}
        c = [x for x in consultas if x["instituicao"] == i and x["tempo"] >= DESDE]
        g = r["localizacao_geografica"] or {}
        out.append({
            "n": n, "ipo": int("Oncologia" in i), "lon": round(LONGITUDES.get(n, g.get("lon")), 3), "lat": round(g["lat"], 3),
            "t": [(m[k][TOTAL] or 0) if k in m else None for k in meses], "d": [(m[k][DENTRO] or 0) if k in m else None for k in meses],
            "c": por_ano(c, (C_TOTAL, C_DENTRO)),
        })
    return sorted(out, key=lambda h: -h["t"][-1])


def montar(cirurgia: list[dict], antes: list[dict], consultas: list[dict], feitas: list[dict]) -> dict:
    s, a = por_mes(cirurgia, TOTAL, DENTRO), por_mes(antes, TOTAL, DENTRO)
    return {
        "meses": list(s), "total": [v[0] for v in s.values()], "dentro": [v[1] for v in s.values()],
        "antes": [[k, v[0]] for k, v in a.items() if k < min(s)],
        "consultas": por_ano(consultas, (C_TOTAL, C_DENTRO)), "cirurgias": por_ano(feitas, ("no_intervencoes_cirurgicas_programadas", "no_intervencoes_cirurgicas_urgentes")),
        "mesesHospitais": sorted({r["tempo"] for r in cirurgia if r["tempo"] >= DESDE}), "hospitais": hospitais(cirurgia, consultas),
    }


def conferir(d: dict) -> None:
    h = d["hospitais"]
    if len(h) < 35 or sum(x["t"][-1] for x in h) != d["total"][-1]:
        raise ValueError(f"listas de espera: {len(h)} hospitais, que não somam o total")
    if not 100_000 < d["total"][-1] < 700_000 or any(b > a for a, b in zip(d["total"], d["dentro"])):
        raise ValueError("listas de espera: valores fora do esperado")
    if any(not (-9.6 < x["lon"] < -6 and 36.9 < x["lat"] < 42.2) or x["lon"] == round(x["lon"]) for x in h):
        raise ValueError("listas de espera: há um hospital sem lugar no mapa: " + ", ".join(x["n"] for x in h if x["lon"] == round(x["lon"])))


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(days=1.8):
        return False
    http = http or Cliente(tempo_limite=120)
    d = montar(*(exportar(http, b) for b in (CIRURGIA, CIRURGIA_ANTES, CONSULTAS, FEITAS)))
    conferir(d)
    if antes and len(d["meses"]) < len(antes["meses"]):
        raise ValueError("listas de espera: vieram menos meses do que já havia")
    SAIDA.write_text(json.dumps({"fonte": "Portal da Transparência do SNS", "url": "https://transparencia.sns.gov.pt", "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Listas de espera: {d['total'][-1]} inscritos para cirurgia em {d['meses'][-1]}.")
    return {k: v for k, v in antes.items() if k != "lido"} != {"fonte": antes.get("fonte"), "url": antes.get("url"), **d}
