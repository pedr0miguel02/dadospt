"""De onde vem a eletricidade, mês a mês (Eurostat).

- Produção líquida por fonte em Portugal, em gigawatts-hora e em percentagem do total: nrg_cb_pem. Antes de 2017 a tabela só
  tem algumas fontes; começa-se no primeiro mês em que as fontes todas somam o total.
- Importações, exportações e a eletricidade que ficou para consumo no país: nrg_cb_em.
- Os 27 e o total da União nos últimos 13 meses, em percentagem do total de cada um: para comparar o mesmo mês.

Valores tal como o Eurostat os publica. Saída: data/temas/eletricidade.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from .contas_estado import _ler
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "eletricidade.json"

# As fontes que se somam sem repetições e dão o total
FONTES = ("RA100", "RA300", "RA400", "CF_R", "RA200", "RA500_5160", "G3000", "C0000", "O4000XBIO", "CF_NR_OTH", "N9000", "X9900")
TROCAS = {"IMP": "importada", "EXP": "exportada", "AIM": "consumo"}
UE = "EU27_2020"
PAISES = (UE, "BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU", "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE")


def _arredondar(v: float | None) -> float | None:
    return None if v is None else round(v, 1)


def _primeiro_completo(portugal: dict[tuple, float], meses: list[str]) -> int:
    """O índice do primeiro mês a partir do qual as fontes somam sempre o total."""
    inicio = len(meses)
    for i in range(len(meses) - 1, -1, -1):
        total = portugal.get(("TOTAL", meses[i])) or 0
        if not total or abs(sum(portugal.get((f, meses[i])) or 0 for f in FONTES) - total) > total * 0.01:
            break
        inicio = i
    return inicio


def _linhas(valores: dict[tuple, float], meses: list[str], *resto: str) -> dict[str, list]:
    linhas = {f: [_arredondar(valores.get((f, *resto, m))) for m in meses] for f in ("TOTAL", "RA000", *FONTES)}
    return {f: v for f, v in linhas.items() if any(v)}


def montar(gwh: dict[tuple, float], pc: dict[tuple, float], trocas: dict[tuple, float], paises: dict[tuple, float]) -> dict:
    todos = sorted({m for _, m in gwh if ("TOTAL", m) in gwh})
    meses = todos[_primeiro_completo(gwh, todos):]
    ultimos = sorted({m for _, _, m in paises})[-13:]
    outros = {("EU" if g == UE else g): _linhas(paises, ultimos, g) for g in PAISES}
    percentagens = _linhas(pc, meses)
    percentagens.pop("TOTAL", None)
    return {
        "meses": meses, "gwh": _linhas(gwh, meses), "pc": percentagens,
        "trocas": {n: [_arredondar(trocas.get((c, m))) for m in meses] for c, n in TROCAS.items()},
        "paises": {"meses": ultimos, "valores": {g: {f: v for f, v in x.items() if f != "TOTAL"} for g, x in outros.items() if x}},
        "fonte": "Eurostat",
        "urls": {t: f"https://ec.europa.eu/eurostat/databrowser/view/{t}/default/table?lang=en" for t in ("nrg_cb_pem", "nrg_cb_em")},
    }


def conferir(d: dict) -> None:
    if len(d["meses"]) < 100 or len(d["paises"]["valores"]) < 25:
        raise ValueError(f"tabelas incompletas: {len(d['meses'])} meses, {len(d['paises']['valores'])} países")
    renovaveis = d["pc"].get("RA000") or []
    if not renovaveis or renovaveis[-1] is None or not 0 <= renovaveis[-1] <= 100:
        raise ValueError("falta a percentagem de renováveis do último mês")


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=120)
    todas = ["TOTAL", "RA000", *FONTES]
    gwh = _ler(http, "nrg_cb_pem", siec=todas, unit="GWH", geo="PT")
    pc = _ler(http, "nrg_cb_pem", siec=todas, unit="PC", geo="PT")
    trocas = _ler(http, "nrg_cb_em", nrg_bal=list(TROCAS), siec="E7000", unit="GWH", geo="PT")
    recentes = sorted({m for _, m in gwh})[-13:]
    paises = _ler(http, "nrg_cb_pem", siec=todas, unit="PC", geo=list(PAISES), time=recentes)
    dados = montar(gwh, pc, trocas, paises)
    conferir(dados)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if {k: v for k, v in antes.items() if k != "atualizado"} == json.loads(json.dumps(dados)):
        print("Eletricidade: sem alterações.")
        return False
    dados["atualizado"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Eletricidade: {dados['meses'][0]} a {dados['meses'][-1]}, {len(dados['paises']['valores'])} países.")
    return True
