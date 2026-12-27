"""Utentes com e sem médico de família (página /listas-de-espera), por unidade local de saúde e por mês.

Portal da Transparência do SNS. Há dois conjuntos: «Utentes Inscritos em Cuidados de Saúde Primários», que acabou em junho de 2026, e
«Inscritos em Cuidados de Saúde Primários», que o substituiu em julho de 2026 com regras novas: conta à parte quem não tem direito a médico
de família (não residentes e quem não teve contacto com o SNS nos últimos cinco anos) e separa os utentes portugueses dos estrangeiros. O
próprio portal avisa que os valores de antes e de depois não se comparam. Só Portugal continental.
Saída: data/temas/medico-familia.json.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente
from .sns import exportar

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "medico-familia.json"
ANTES, DEPOIS = "utentes-inscritos-em-cuidados-de-saude-primarios", "inscritoscuidadosdesaudeprimarios"
MUDANCA = "2026-07"
DESDE_ULS = "2024-01"  # antes havia agrupamentos de centros de saúde, que não correspondem às unidades de hoje
C_ANTES = ("utentes_inscritos_csp", "total_utentes_com_mdf_atribuido", "total_utentes_sem_mdf_atribuido", "total_utentes_sem_mdf_atribuido_por_opcao")
C_DEPOIS = ("inscritos_em_csp", "inscritos_em_csp_elegiveis_c_mdf_atribuido", "inscritos_em_csp_elegiveis_s_mdf_atribuido", "inscritos_em_csp_elegiveis_s_mdf_por_opcao", "inscritos_em_csp_nao_elegiveis_para_mdf")
NOMES = {"Póvoa Varzim / Vila Conde": "Póvoa de Varzim / Vila do Conde", "Póvoa Varzim / Vila do Conde": "Póvoa de Varzim / Vila do Conde", "Viseu Dão-Lafões": "Viseu Dão-Lafões", "Trás-os-Montes Alto Douro": "Trás-os-Montes e Alto Douro"}
REGIOES = {"LVT": "Lisboa e Vale do Tejo"}


def nome(n: str) -> str:
    """«CSP da ULS Almada / Seixal» → «Almada e Seixal»."""
    n = re.sub(r"^CSP da ULS ", "", " ".join(n.split()))
    return NOMES.get(n, n).replace(" / ", " e ")


def soma(linhas: list[dict], campos: tuple[str, ...]) -> list[int]:
    return [round(sum(r[c] or 0 for r in linhas)) for c in campos]


def montar(antes: list[dict], depois: list[dict]) -> dict:
    antes = [r for r in antes if r["periodo"] < MUDANCA]
    ma, md = sorted({r["periodo"] for r in antes}), sorted({r["periodo"] for r in depois})
    nac = {"Portuguesa": "pt", "Estrangeira": "es"}
    lugar = {nome(r["aces"]): r["localizacao_geografica"] for r in antes if r["periodo"] == ma[-1]}
    uls = []
    for n, regiao in sorted({(nome(r["uls"]), REGIOES.get(r["regiao"], r["regiao"])) for r in depois}):
        a = {r["periodo"]: r for r in antes if r["periodo"] >= DESDE_ULS and nome(r["aces"]) == n}
        uls.append({
            "n": n, "r": regiao, "lon": round(lugar[n]["lon"], 3), "lat": round(lugar[n]["lat"], 3),
            "a": [soma([a[m]], C_ANTES) if m in a else None for m in ma if m >= DESDE_ULS],
            **{k: [soma([r for r in depois if r["periodo"] == m and nome(r["uls"]) == n and r["nacionalidade"] == f], C_DEPOIS) for m in md] for f, k in nac.items()},
        })
    return {
        "antes": {"meses": ma, "v": [soma([r for r in antes if r["periodo"] == m], C_ANTES) for m in ma]}, "mesesUls": [m for m in ma if m >= DESDE_ULS],
        "depois": {"meses": md, **{k: [soma([r for r in depois if r["periodo"] == m and r["nacionalidade"] == f], C_DEPOIS) for m in md] for f, k in nac.items()}}, "uls": uls,
    }


def conferir(d: dict) -> None:
    u, dep = d["uls"], d["depois"]
    if len(u) != 39 or not dep["meses"] or dep["meses"][0] != MUDANCA:
        raise ValueError(f"médico de família: {len(u)} unidades, desde {dep['meses'][:1]}")
    for k in ("pt", "es"):
        for i, t in enumerate(dep[k]):
            if t != [sum(x[k][i][j] for x in u) for j in range(5)]:
                raise ValueError(f"médico de família: as unidades não somam o total em {dep['meses'][i]}")
            if t[0] != sum(t[1:]):
                raise ValueError(f"médico de família: as partes não somam os inscritos em {dep['meses'][i]}")
    for m, t in zip(d["antes"]["meses"], d["antes"]["v"]):
        if abs(t[0] - sum(t[1:])) > t[0] * 0.001:
            raise ValueError(f"médico de família: as partes não somam os inscritos em {m}")
    if not 100_000 < dep["pt"][-1][2] + dep["es"][-1][2] < 3_000_000:
        raise ValueError("médico de família: valores fora do esperado")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(days=1.8):
        return False
    http = http or Cliente(tempo_limite=120)
    d = montar(exportar(http, ANTES), exportar(http, DEPOIS))
    conferir(d)
    if antes and len(d["depois"]["meses"]) < len(antes["depois"]["meses"]):
        raise ValueError("médico de família: vieram menos meses do que já havia")
    SAIDA.write_text(json.dumps({"fonte": "Portal da Transparência do SNS", "url": f"https://transparencia.sns.gov.pt/explore/dataset/{DEPOIS}/", "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    t = d["depois"]
    print(f"Médico de família: {t['pt'][-1][2] + t['es'][-1][2]} utentes sem médico em {t['meses'][-1]}.")
    return {k: v for k, v in antes.items() if k not in ("lido", "fonte", "url")} != d
