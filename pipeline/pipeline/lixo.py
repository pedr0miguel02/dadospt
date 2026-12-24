"""O lixo que fazemos (página /lixo): o que cada concelho recolhe, os materiais da recolha seletiva e para onde vai; o destino do lixo do país desde
1995, as embalagens recicladas e os outros países.

INE, estatísticas dos resíduos urbanos (0012765, 0012769, 0012770, 0012771), e Eurostat (env_wasmun e env_waspac). Uma vez por mês.
Saída: data/temas/lixo.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .ine_dados import INE, municipio, numero
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "lixo.json"
POR_PESSOA, RECOLHA, DESTINO, MATERIAL = "0012765", "0012769", "0012770", "0012771"
EUROSTAT = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
UE = ["BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU", "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE"]
# Os materiais do INE juntos nos contentores que as pessoas conhecem
CONTENTORES = {"papel": ("Papel e cartão",), "vidro": ("Vidro",), "embalagens": ("Embalagens de plástico, metal e/ou compósitas", "Plástico", "Metal", "Embalagens de cartão para alimentos líquidos"), "bio": ("Biodegradáveis",),
               "outros": ("Volumosos", "Madeira", "Equipamentos elétricos e eletrónicos", "Têxteis", "Óleos alimentares usados", "Pilhas", "Outros n.e.")}
DESTINOS = ("DSP_L_OTH", "DSP_I_RCV_E", "RCY_M", "RCY_C_D")
EMBALAGENS = ("W1501", "W150101", "W150107", "W150102", "W15010402", "W15010401", "W150103")


def territorio(r: dict) -> str | None:
    return "PT" if r["geocod"] == "PT" else municipio(r)


def por_territorio(dados: dict[str, list[dict]], ano: str) -> dict[str, dict[str, float]]:
    out: dict[str, dict[str, float]] = {}
    for r in dados[ano]:
        t, v = territorio(r), numero(r)
        if t and v is not None:
            out.setdefault(t, {})[str(r.get("dim_3_t") or "T").strip()] = v
    return out


def concelhos(pessoa: dict, recolha: dict, destino: dict, material: dict) -> dict:
    anos = sorted(set(recolha) & set(material) & set(destino) & set(pessoa))
    u = anos[-1]
    kg, rec, des, mat = por_territorio(pessoa, u), por_territorio(recolha, u), por_territorio(destino, u), por_territorio(material, u)
    nomes = sorted({n for x in des.values() for n in x if n != "Total"})
    out = {}
    for t in rec:
        if t not in kg:
            continue
        m = mat.get(t, {})
        out[t] = {"kg": round(kg[t]["T"]), "t": rec[t]["Total"], "i": rec[t].get("Recolha indiferenciada", 0), "s": rec[t].get("Recolha selectiva", rec[t].get("Recolha seletiva", 0)),
                  "m": [round(sum(m.get(n, 0) for n in ns), 1) for ns in CONTENTORES.values()], "d": [des.get(t, {}).get(n, 0) for n in nomes]}
    return {"ano": int(u), "contentores": list(CONTENTORES), "destinos": nomes, "concelhos": out}


def ler_eurostat(http: Cliente, quadro: str, **f) -> tuple[dict[tuple, float], dict[str, list[str]]]:
    q = "&".join(f"{k}={x}" for k, v in f.items() for x in (v if isinstance(v, (list, tuple)) else [v]))
    d = json.loads(http.obter(f"{EUROSTAT}/{quadro}?{q}&lang=en", tamanho_maximo=20_000_000).texto)
    ordem = {i: [k for k, _ in sorted(d["dimension"][i]["category"]["index"].items(), key=lambda x: x[1])] for i in d["id"]}
    out = {}
    for p, v in d["value"].items():
        p, chave = int(p), []
        for i, n in zip(reversed(d["id"]), reversed(d["size"])):
            chave.append(ordem[i][p % n])
            p //= n
        out[tuple(reversed(chave))] = v
    return out, ordem


def europa(http: Cliente) -> dict:
    v, o = ler_eurostat(http, "env_wasmun", geo="PT", unit="THS_T", wst_oper=[*DESTINOS, "GEN"])
    ix = {k: i for i, k in enumerate(("freq", "wst_oper", "unit", "geo", "time"))}
    um = lambda op, a: next((x for k, x in v.items() if k[ix["wst_oper"]] == op and k[ix["time"]] == a), None)
    anos = [a for a in o["time"] if all(um(k, a) is not None for k in DESTINOS)]
    p, op = ler_eurostat(http, "env_wasmun", unit="KG_HAB", geo=[*UE, "EU27_2020"], wst_oper=[*DESTINOS, "GEN"], sinceTimePeriod="2015")
    paises: dict[str, dict] = {}
    for g in op["geo"]:
        for a in reversed(op["time"]):
            x = {k[ix["wst_oper"]]: y for k, y in p.items() if k[ix["geo"]] == g and k[ix["time"]] == a}
            if "GEN" in x and all(k in x for k in DESTINOS):
                paises[g] = {"a": int(a), "kg": x["GEN"], "d": [x[k] for k in DESTINOS]}
                break
    e, oe = ler_eurostat(http, "env_waspac", geo=["PT", "EU27_2020"], unit="PC", wst_oper="RCY", waste=list(EMBALAGENS))
    ie = {k: i for i, k in enumerate(oe)}
    taxa = lambda w, g, a: next((y for k, y in e.items() if k[ie["waste"]] == w and k[ie["geo"]] == g and k[ie["time"]] == a), None)
    ae = [a for a in oe["time"] if taxa("W1501", "PT", a) is not None]
    return {"anos": [int(a) for a in anos], "destino": [[um(k, a) for k in DESTINOS] for a in anos], "paises": paises,
            "embalagens": {"anos": [int(a) for a in ae], "pt": {w: [taxa(w, "PT", a) for a in ae] for w in EMBALAGENS}, "ue": {w: [taxa(w, "EU27_2020", a) for a in ae] for w in EMBALAGENS}}}


def conferir(d: dict) -> None:
    c = d["concelhos"]
    if "PT" not in c or len(c) < 300:
        raise ValueError(f"lixo: só {len(c)} concelhos")
    pt = c["PT"]
    if not (350 < pt["kg"] < 700 and abs(pt["i"] + pt["s"] - pt["t"]) < pt["t"] * 0.01 and abs(sum(pt["m"]) - pt["s"]) < pt["s"] * 0.25):
        raise ValueError(f"lixo: as contas do país não batem certo: {pt}")
    if len(d["anos"]) < 25 or any(len(x) != 4 for x in d["destino"]) or len(d["paises"]) < 25 or "PT" not in d["paises"]:
        raise ValueError("lixo: faltam anos ou países no Eurostat")


def recolher(forcar: bool = False, ine=None, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00")) < timedelta(days=28):
        return False
    ine = ine or INE()
    d = {**concelhos(*(ine.ler(c) for c in (POR_PESSOA, RECOLHA, DESTINO, MATERIAL))), **europa(http or Cliente(tempo_limite=120))}
    conferir(d)
    SAIDA.write_text(json.dumps({"fonte": "INE, estatísticas dos resíduos urbanos; Eurostat", "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Lixo: {d['concelhos']['PT']['kg']} kg por pessoa em {d['ano']}, {len(d['concelhos']) - 1} concelhos; destino até {d['anos'][-1]}.")
    return {k: v for k, v in antes.items() if k not in ("atualizado", "fonte")} != d


if __name__ == "__main__":
    import sys
    from .ine_dados import Pasta
    recolher(forcar=True, ine=Pasta(sys.argv[1]) if len(sys.argv) > 1 else None)
