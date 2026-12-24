"""Os tribunais judiciais: processos entrados, findos e pendentes desde 1990, quanto demoram em cada comarca e quem lá trabalha.

INE, com dados da Direção-Geral da Política de Justiça. Valores tal como publicados. Em 2014, a reforma do mapa judiciário mudou os processos de
tribunal: nesse ano, os entrados e os findos incluem essas transferências, e não se comparam com os outros.

Os indicadores leem-se um a um, uma vez por semana no máximo. Saída: data/temas/tribunais.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from .ine_dados import INE, numero

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "tribunais.json"
MOVIMENTO, TRIBUNAIS, PESSOAL = "0000853", "0000843", "0000844"
DURACAO_CIVEL, DURACAO_LABORAL, DURACAO_COMARCA, RESOLUCAO_COMARCA = "0007348", "0007349", "0009062", "0010206"
TIPOS = {"Cíveis": "civeis", "Penais": "penais", "Tutelares": "tutelares", "Laborais": "laborais", "Laborais Penais": "laboraisPenais", "Militares": "militares"}
FLUXOS = {"Entrados": "entrados", "Findos": "findos", "Pendentes em 31 de dezembro": "pendentes"}
ACOES = {"Declarativas": "declarativas", "Executivas": "executivas"}
LABORAIS = {"Acidentes de trabalho": "acidentes", "Contrato individual de trabalho": "contrato"}
QUEM = {"Magistradas/os judiciais": "juizes", "Magistradas/os do Ministério Público": "mp", "Funcionárias/os de justiça": "oficiais", "Oficiais de justiça": "oficiais"}
NA_COMARCA = ["civeis", "penais", "tutelares", "laborais"]


def inteiro(v: float | None) -> int | None:
    return None if v is None else int(round(v))


def listas(dados: dict[str, list[dict]], anos: list[int], dim: str, nomes: dict[str, str]) -> dict[str, list]:
    out = {c: [None] * len(anos) for c in nomes.values()}
    for a, linhas in dados.items():
        for r in linhas:
            if (c := nomes.get(r[dim])) and int(a) in anos:
                out[c][anos.index(int(a))] = inteiro(numero(r))
    return out


def movimento(dados: dict[str, list[dict]], anos: list[int]) -> dict:
    out: dict = {t: {f: [None] * len(anos) for f in FLUXOS.values()} for t in TIPOS.values()}
    for a, linhas in dados.items():
        for r in linhas:
            t, f = TIPOS.get(r["dim_3_t"]), FLUXOS.get(r["dim_4_t"])
            if t and f:
                out[t][f][anos.index(int(a))] = inteiro(numero(r))
    return out


def pessoal(dados: dict[str, list[dict]]) -> dict:
    """Por ano: homens e mulheres, na 1.ª instância e nos tribunais superiores. «Funcionários» passaram a «oficiais» na mesma série."""
    out: dict = {}
    for a, linhas in sorted(dados.items()):
        x: dict = {}
        for r in linhas:
            q, v = QUEM.get(r["dim_5_t"]), numero(r)
            if not q or not v or r["dim_3_t"] not in ("H", "M"):
                continue
            k = q + ("Sup" if r["dim_4_t"] == "Superiores" else "")
            x.setdefault(k, [0, 0])[0 if r["dim_3_t"] == "H" else 1] += int(v)
        if x:
            out[a] = x
    return out


def por_comarca(dados: dict[str, list[dict]]) -> tuple[dict, dict]:
    nomes: dict = {}
    out: dict = {}
    for a, linhas in sorted(dados.items()):
        for r in linhas:
            t = TIPOS.get(r["dim_3_t"])
            if t not in NA_COMARCA or r["geocod"] == "1":
                continue
            nomes[r["geocod"]] = r["geodsg"]
            v = inteiro(numero(r))
            out.setdefault(a, {}).setdefault(r["geocod"], [None] * 4)[NA_COMARCA.index(t)] = v or None
    return nomes, out


def conferir(d: dict) -> None:
    n = len(d["anos"])
    if n < 36 or d["anos"][0] != 1990 or d["anos"][-1] - d["anos"][0] != n - 1:
        raise ValueError(f"anos: {d['anos']}")
    if len(d["comarcas"]) != 24 or any(len(x) != 24 for t in ("duracaoComarca", "resolucaoComarca") for x in d[t].values()):
        raise ValueError(f"{len(d['comarcas'])} comarcas (com o país)")
    if not 200_000 < d["movimento"]["civeis"]["pendentes"][-1] < 2_000_000:
        raise ValueError("processos cíveis pendentes fora do esperado")
    p = d["pessoal"][max(d["pessoal"])]
    if sum(p["juizes"]) < 1000 or sum(p["oficiais"]) < 4000:
        raise ValueError(f"pessoal: {p}")


def montar(ine) -> dict:
    m = ine.ler(MOVIMENTO)
    anos = sorted(int(a) for a in m)
    nomes, dur = por_comarca(ine.ler(DURACAO_COMARCA))
    _, res = por_comarca(ine.ler(RESOLUCAO_COMARCA))
    total = {int(a): inteiro(numero(r)) for a, linhas in ine.ler(TRIBUNAIS).items() for r in linhas if r["dim_3_t"] == "Total"}
    return {"anos": anos, "movimento": movimento(m, anos), "duracao": {**listas(ine.ler(DURACAO_CIVEL), anos, "dim_3_t", ACOES), **listas(ine.ler(DURACAO_LABORAL), anos, "dim_3_t", LABORAIS)},
            "tribunais": [total.get(a) for a in anos], "pessoal": pessoal(ine.ler(PESSOAL)), "comarcas": nomes, "naComarca": NA_COMARCA, "duracaoComarca": dur, "resolucaoComarca": res}


def recolher(forcar: bool = False, ine=None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and (datetime.now(timezone.utc) - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00"))).days < 7:
        print("Tribunais: lidos há menos de uma semana.")
        return False
    d = montar(ine or INE())
    conferir(d)
    SAIDA.write_text(json.dumps({"fonte": "INE, com dados da Direção-Geral da Política de Justiça", "url": f"https://www.ine.pt/xurl/ind/{MOVIMENTO}", "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Tribunais: {d['anos'][0]} a {d['anos'][-1]}, {len(d['comarcas']) - 1} comarcas.")
    return any(antes.get(k) != v for k, v in d.items())
