"""A pesca (página /mar): o pescado descarregado em cada porto desde 1969, por espécie desde 2002, em toneladas e em euros; os pescadores, os
barcos, a aquicultura e as zonas do mundo onde a frota portuguesa pesca.

INE, com dados da Direção-Geral de Recursos Naturais, Segurança e Serviços Marítimos e das direções regionais da pesca; zonas de pesca: Eurostat.
Lê-se de duas em duas semanas: os dados mudam uma vez por ano, em maio. Saída: data/temas/pesca.json.
"""

from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

from .ine_dados import INE, numero
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "pesca.json"
# Toneladas e euros: os indicadores com as regiões de 2024 e, se faltarem, os mesmos com as de 2013
DESEMBARQUES = (("0013028", "0013029"), ("0001073", "0001074"))
PESCADORES, BARCOS, AQUICULTURA = "0001067", "0001068", "0001474"
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
# Zona → (conjunto do Eurostat, códigos da zona)
ZONAS = {
    "continente": ("fish_ca_atl27", ["27_9"]), "acores": ("fish_ca_atl27", ["27_10"]), "biscaia": ("fish_ca_atl27", ["27_8"]), "norte": ("fish_ca_atl27", ["27_1", "27_2"]), "gronelandia": ("fish_ca_atl27", ["27_12", "27_14"]),
    "terra-nova": ("fish_ca_atl21", ["21"]), "africa": ("fish_ca_atl34", ["34"]), "atlantico-sudoeste": ("fish_ca_atl41", ["41"]), "atlantico-sudeste": ("fish_ca_atl47", ["47"]), "indico": ("fish_ca_ind51", ["51"]),
}


def _n(r: dict) -> int:
    return int(round(numero(r) or 0))


def desembarques(t: dict[str, list[dict]], e: dict[str, list[dict]]) -> dict:
    """Totais por região desde o início; por espécie, só nos anos em que o INE publica o país por espécie; por porto, os anos com portos."""
    anos = sorted(int(a) for a in t)
    regioes = {"1": "continente", "2": "acores", "3": "madeira"}
    totais = {v: {"t": [0] * len(anos), "e": [0] * len(anos)} for v in regioes.values()}
    especies: dict[str, dict] = {}
    portos: dict[str, dict] = {}
    por_porto: dict[str, dict[str, list[int]]] = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    anos_e = [a for a in anos if any(r["geocod"] == "PT" and r["dim_3"] not in ("T",) and _n(r) for r in t[str(a)])]
    for i, a in enumerate(anos):
        for medida, dados in (("t", t), ("e", e)):
            for r in dados[str(a)]:
                g, c, v = r["geocod"], r["dim_3"], _n(r)
                if not v:
                    continue
                if g in regioes and c == "T":
                    totais[regioes[g]][medida][i] = v
                elif g == "PT" and len(c) > 1 and a in anos_e:
                    s = especies.setdefault(c, {"c": c, "n": r["dim_3_t"].strip(), "t": [0] * len(anos_e), "e": [0] * len(anos_e)})
                    s[medida][anos_e.index(a)] = v
                elif g[0].isalpha() and g != "PT":
                    g = r["geodsg"].strip()  # o código muda com a versão das regiões; o nome não
                    p = portos.setdefault(g, {"n": g, "t": [0] * len(anos), "e": [0] * len(anos)})
                    if c == "T":
                        p[medida][i] = v
                    elif len(c) > 1 and a == anos[-1]:
                        por_porto[g][c][0 if medida == "t" else 1] = v
    primeiro = min(i for i in range(len(anos)) if sum(1 for p in portos.values() if p["t"][i]) >= 15)
    for g, p in portos.items():
        p["t"], p["e"] = p["t"][primeiro:], p["e"][primeiro:]
        p["esp"] = [[c, *v] for c, v in sorted(por_porto[g].items(), key=lambda x: -x[1][0])[:14]]
    return {"anos": anos, "regioes": totais, "anosEspecies": anos_e, "especies": sorted(especies.values(), key=lambda s: -s["t"][-1]), "anosPortos": anos[primeiro:], "portos": sorted(portos.values(), key=lambda p: -p["t"][-1])}


def gente(p: dict[str, list[dict]], b: dict[str, list[dict]], q: dict[str, list[dict]]) -> dict:
    """Os pescadores por idades, os barcos e o que a aquicultura produz, no país inteiro."""
    ap = sorted(int(a) for a in p)
    idades: dict[str, list[int]] = {}
    for i, a in enumerate(ap):
        for r in p[str(a)]:
            if r["geocod"] == "PT" and r["dim_3_t"].strip() == "Total":
                idades.setdefault(r["dim_4_t"].strip(), [0] * len(ap))[i] = _n(r)
    ab = sorted(int(a) for a in b)
    aq = sorted(int(a) for a in q)
    esp: dict[str, list[int]] = {}
    for i, a in enumerate(aq):
        for r in q[str(a)]:
            if r["geocod"] == "PT" and r["dim_3_t"].strip() == "Total" and r["dim_4_t"].strip() == "Total":
                esp.setdefault(r["dim_5_t"].strip(), [0] * len(aq))[i] = _n(r)
    return {
        "pescadores": {"anos": ap, "idades": idades},
        "barcos": {"anos": ab, "n": [next((_n(r) for r in b[str(a)] if r["geocod"] == "PT"), 0) for a in ab]},
        "aquicultura": {"anos": aq, "especies": {k: v for k, v in sorted(esp.items(), key=lambda x: -x[1][-1]) if max(v) >= 50}},
    }


def valores(d: dict) -> tuple[dict[tuple[str, str, str], float], dict[str, int]]:
    """(espécie, zona, ano) → toneladas; e quantos valores confidenciais tem cada ano."""
    s, r, t = (sorted(d["dimension"][k]["category"]["index"], key=d["dimension"][k]["category"]["index"].get) for k in ("species", "fishreg", "time"))
    chave = lambda k: (s[k // len(t) // len(r)], r[(k // len(t)) % len(r)], t[k % len(t)])  # noqa: E731
    segredo: dict[str, int] = defaultdict(int)
    for k, v in (d.get("status") or {}).items():
        if "c" in v.lower():
            segredo[t[int(k) % len(t)]] += 1
    return {chave(int(k)): v for k, v in d["value"].items()}, segredo


def por_zona(o: dict[tuple[str, str, str], float]) -> dict[str, dict[str, float]]:
    """Zona → ano → toneladas de todas as espécies. O Eurostat às vezes só publica as divisões e às vezes só a zona: vale o maior dos dois."""
    filhos: dict[str, set[str]] = defaultdict(set)
    for _, r, _ in o:
        while "_" in r:
            filhos[r.rsplit("_", 1)[0]].add(r)
            r = r.rsplit("_", 1)[0]

    def v(s: str, r: str, t: str) -> float:
        return max(o.get((s, r, t), 0), sum(v(s, f, t) for f in filhos[r]))

    especies = {s for s, _, _ in o if not (s.startswith("F") and s[1:].isdigit())}  # os códigos F01, F02… são somas de grupos
    anos = sorted({t for _, _, t in o})
    return {r: {t: sum(v(s, r, t) for s in especies) for t in anos} for r in {r for _, r, _ in o} | set(filhos)}


def ler_desembarques(ine) -> tuple[dict, dict]:
    for i, (t, e) in enumerate(DESEMBARQUES):
        try:
            return ine.ler(t), ine.ler(e)
        except (OSError, ValueError):
            if i == len(DESEMBARQUES) - 1:
                raise
    raise AssertionError


def zonas(http: Cliente) -> dict:
    lidas, segredo = {}, defaultdict(int)
    for c in sorted({c for c, _ in ZONAS.values()}):
        o, s = valores(json.loads(http.obter(API + c, params={"format": "JSON", "geo": "PT"}, tamanho_maximo=40_000_000).texto))
        lidas[c] = por_zona(o)
        for a, n in s.items():
            segredo[a] += n
    anos = sorted({a for z in lidas.values() for v in z.values() for a in v})
    # Nos anos mais recentes muitos valores são confidenciais: param-se no último ano que se pode somar
    bons = [a for a in anos if segredo[a] < 200]
    return {"anos": [int(a) for a in bons], "t": {k: [int(round(sum(lidas[c].get(r, {}).get(a, 0) for r in rs))) for a in bons] for k, (c, rs) in ZONAS.items()}}


def conferir(d: dict) -> None:
    soma = sum(r["t"][-1] for r in d["regioes"].values())
    por_especie = sum(s["t"][-1] for s in d["especies"])
    if d["anos"][0] != 1969 or d["anos"][-1] < 2025 or not 60_000 < soma < 400_000 or len(d["portos"]) < 25 or len(d["especies"]) < 60:
        raise ValueError(f"pesca: {d['anos'][0]} a {d['anos'][-1]}, {soma} toneladas, {len(d['portos'])} portos, {len(d['especies'])} espécies")
    if abs(por_especie - soma) > soma * 0.02:
        raise ValueError(f"pesca: as espécies somam {por_especie} toneladas e as regiões {soma}")
    if d["zonas"]["anos"][-1] < 2022 or d["zonas"]["t"]["continente"][-1] < 50_000:
        raise ValueError(f"pesca: zonas até {d['zonas']['anos'][-1]}")


def recolher(forcar: bool = False, ine=None, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and (datetime.now(timezone.utc) - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00"))).days < 14:
        print("Pesca: lida há menos de duas semanas.")
        return False
    ine = ine or INE()
    d = {**desembarques(*ler_desembarques(ine)), **gente(ine.ler(PESCADORES), ine.ler(BARCOS), ine.ler(AQUICULTURA)), "zonas": zonas(http or Cliente(tempo_limite=180))}
    conferir(d)
    SAIDA.write_text(json.dumps({"fonte": "INE, com dados da DGRM e das direções regionais da pesca; Eurostat", "url": f"https://www.ine.pt/xurl/ind/{DESEMBARQUES[0][0]}", "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Pesca: {d['anos'][0]} a {d['anos'][-1]}, {len(d['especies'])} espécies em {len(d['portos'])} portos.")
    return any(antes.get(k) != v for k, v in d.items())
