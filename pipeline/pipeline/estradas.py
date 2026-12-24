"""Os acidentes na estrada (página /acidentes-na-estrada): as vítimas a 30 dias de cada ano, por hora, dia, mês, idade, veículo e via; cada
concelho; os pontos negros; o registo de cada dia; e os outros países da União Europeia.

Observatório da Autoridade Nacional de Segurança Rodoviária (ANSR) e Eurostat (sdg_11_40). Os endereços dos relatórios mudam com o mês em que são
publicados: leem-se na página da sinistralidade. O valor -2 é segredo estatístico na fonte e fica como `null`, sem se tentar deduzir. O registo
diário é o das forças de segurança (GNR e PSP), ainda sem validação da ANSR.
Saída: data/temas/estradas.json.
"""

from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "estradas.json"
PAGINA = "https://observatorioansr.pt/sinistralidade/"
DIARIO = "https://observatorioansr.pt/relatorio-diario/data.js"
EUROSTAT = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sdg_11_40"
UE = ["BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU", "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE"]
MEDIDAS = ("V", "M", "FG")
SEGREDO = -2


def limpo(v: int | None) -> int | None:
    return None if v is None or v < 0 else int(v)


def anual(d: dict) -> dict:
    anos = [str(a) for a in d["meta"]["years"]]
    pais = {a: {k: limpo(d["N"][f"PT|{a}"][k]) for k in ("A", "V", "M", "FG", "FL")} for a in anos}
    dims = {}
    for dim in d["dims"]:
        if dim["id"] == "veh":
            continue
        linhas = {a: {m: [limpo(x) for x in d["rows"][a][dim["id"]][m]] for m in MEDIDAS if m in d["rows"][a].get(dim["id"], {})} for a in anos}
        dims[dim["id"]] = {"n": dim["values"], "v": linhas}
    concelhos = {c: [[limpo(v.get(a, {}).get(m, SEGREDO)) for a in anos] for m in ("A", "V", "M")] for c, v in sorted(d["conc"].items())}
    return {"anos": [int(a) for a in anos], "pais": [[pais[a][k] for k in ("A", "V", "M", "FG", "FL")] for a in anos], "dims": dims, "concelhos": concelhos}


def pontos(d: dict) -> list[dict]:
    ix = {c: i for i, c in enumerate(d["campos"])}
    out = []
    for p in d["pontos"]:
        antes = [int(a) for a in re.findall(r"\d{4}", str(p[ix["recorrentes"]]))]
        out.append({"a": p[ix["ano"]], "v": p[ix["via"]], "t": p[ix["troco"]], "ac": p[ix["ac"]], "m": p[ix["vm"]], "g": p[ix["fg"]], "l": p[ix["fl"]], "c": p[ix["concelho"]], "r": antes,
                    "lat": round(float(p[ix["lat"]]), 5), "lon": round(float(p[ix["lon"]]), 5)})
    return out


def diario(js: str) -> dict:
    d = json.loads(js[js.index("{"): js.rindex("}") + 1])
    dias = []
    for q in sorted(d["daily"]):
        l = [v or [0, 0, 0, 0] for v in d["daily"][q].values()]
        dias.append([q, *(sum((x[i] or 0) for x in l) for i in range(4))])
    meta, r = d["acumulado"]["meta"], d["acumulado"]["rows"].values()
    return {"lido": d["lastRefresh"], "dias": dias, "ate": meta["dtFim"], "acumulado": {k: [sum(x[k][i] or 0 for x in r) for i in range(4)] for k in ("Ac", "VM", "FG", "FL")}}


def europa(cliente: Cliente) -> dict:
    u = f"{EUROSTAT}?tra_infr=TOTAL&unit=RT&" + "&".join(f"geo={g}" for g in [*UE, "EU27_2020"])
    d = json.loads(cliente.obter(u).texto)
    geo, tempo = d["dimension"]["geo"]["category"]["index"], d["dimension"]["time"]["category"]["index"]
    n = len(tempo)
    v = lambda g, t: d["value"].get(str(geo[g] * n + tempo[t]))
    return {"anos": [int(t) for t in tempo], "v": {g: [v(g, t) for t in tempo] for g in geo}}


def montar(cliente: Cliente) -> dict:
    pagina = cliente.obter(PAGINA).texto
    def achar(nome: str) -> str:
        m = re.search(r'https://observatorioansr\.pt/wp-content/uploads/\d{4}/\d{2}/' + nome + r"[^\"']*\.html", pagina)
        if not m:
            raise ValueError(f"a página da sinistralidade não tem o relatório {nome}")
        return m.group(0)
    r30 = achar("Relatorio-30d")
    t = cliente.obter(r30, tamanho_maximo=20_000_000).texto
    ano = anual(json.loads(re.search(r'<script[^>]*id="data"[^>]*>(.*?)</script>', t, re.S).group(1)))
    t = cliente.obter(achar("Relatorio-PontosNegros"), tamanho_maximo=20_000_000).texto
    negros = json.JSONDecoder().raw_decode(t[t.index("PN_DADOS = ") + 11:])[0]
    return {"fonte": "Autoridade Nacional de Segurança Rodoviária", "url": r30, **ano,
            "anosPontos": negros["anos"], "pontos": pontos(negros), "diario": diario(cliente.obter(DIARIO, tamanho_maximo=20_000_000).texto), "europa": europa(cliente)}


def conferir(d: dict) -> None:
    for i, a in enumerate(d["anos"]):
        A, V, M, FG, FL = d["pais"][i]
        if not (25_000 < A < 60_000 and V == M + FG + FL):
            raise ValueError(f"ANSR {a}: os totais não batem certo ({A}, {V}, {M}, {FG}, {FL})")
        for k, dim in d["dims"].items():
            for m, total in (("V", V), ("M", M)):
                l = dim["v"][str(a)].get(m)
                if l and None not in l and sum(l) != total:
                    raise ValueError(f"ANSR {a}: {k} soma {sum(l)} em vez de {total}")
    com = sum(1 for c in d["concelhos"].values() if c[1][-1] is not None)
    if len(d["concelhos"]) != 308 or com < 250:
        raise ValueError(f"ANSR: {len(d['concelhos'])} concelhos, {com} com vítimas")
    if len(d["pontos"]) < 100 or any(not (36.8 < p["lat"] < 42.2 and -9.6 < p["lon"] < -6.1) for p in d["pontos"]):
        raise ValueError("ANSR: pontos negros a menos ou fora do Continente")
    if len(d["diario"]["dias"]) < 300 or date.fromisoformat(d["diario"]["dias"][-1][0]) < date.fromisoformat(d["diario"]["ate"]):
        raise ValueError("ANSR: registo diário incompleto")
    if d["europa"]["v"]["PT"][-1] is None:
        raise ValueError("Eurostat: falta Portugal no último ano")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(hours=20):
        return False
    d = montar(http or Cliente(tempo_limite=120))
    conferir(d)
    if antes and len(d["anos"]) < len(antes["anos"]):
        raise ValueError("ANSR: vieram menos anos do que já havia")
    SAIDA.write_text(json.dumps({"lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Acidentes na estrada: {d['pais'][-1][2]} mortos a 30 dias em {d['anos'][-1]}; registo diário até {d['diario']['ate']}.")
    return {k: v for k, v in antes.items() if k != "lido"} != d


if __name__ == "__main__":
    recolher(forcar=True)
