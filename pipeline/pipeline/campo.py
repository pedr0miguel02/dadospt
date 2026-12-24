"""Do campo à mesa (página /do-campo-a-mesa): que parte do que se come é produzida cá, as calorias de um dia, que região produz o quê, o vinho de cada
concelho e o que se vende e se compra lá fora.

INE: balanços de aprovisionamento (0000163 e seguintes), balança alimentar (0009122), produção vegetal (0013082), vinho (0012835) e azeite (0013162).
Eurostat, comércio internacional (ds-045409). O grau de autoaprovisionamento é a produção a dividir pela utilização interna: acima de 100 sobra para
vender, abaixo falta. Nos balanços de campanha (de julho a junho, por exemplo), o ano é o do fim da campanha.
Saída: data/temas/campo.json.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .ine_dados import INE, municipio, numero
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "campo.json"
# chave: (indicador do autoaprovisionamento, espécie, indicador do consumo por pessoa, espécie); sem espécie, o indicador só tem uma
MESA = {
    "pao": ("0000182", "Trigo", "0000181", "Trigo"), "batata": ("0000196", None, None, None), "feijao": ("0000193", "Feijão seco", None, None), "acucar": ("0000199", None, None, None),
    "vaca": ("0000212", "Carne de bovinos", "0000211", "Carne de bovinos"), "porco": ("0000212", "Carne de suínos", "0000211", "Carne de suínos"), "frango": ("0000212", "Carne de animais de capoeira", "0000211", "Carne de animais de capoeira"), "ovos": ("0000218", None, "0000217", None),
    "leite": ("0000215", "Leite", "0000214", "Leite"), "queijo": ("0000215", "Queijo", "0000214", "Queijo"), "maca": ("0000164", "Maçã", "0000163", "Maçã"), "pera": ("0000164", "Pêra", "0000163", "Pêra"),
    "laranja": ("0000164", "Laranja", "0000163", "Laranja"), "uva": ("0000164", "Uva de mesa", "0000163", "Uva de mesa"), "azeite": ("0000173", "Azeite", "0000172", "Azeite"), "vinho": ("0000179", None, "0000178", None),
}
CALORIAS, CULTURAS, VINHO, AZEITE = "0009122", "0013082", "0012835", "0013162"
GRUPOS = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"]
CULTIVA = {"10106": "Milho", "10107": "Arroz", "103": "Batata", "10401": "Tomate para indústria", "11001": "Pera", "11002": "Maçã", "11004": "Cereja", "11102": "Framboesa", "11104": "Mirtilo", "11201": "Kiwi", "11203": "Banana", "11202": "Ananás", "11204": "Abacate", "11301": "Laranja", "11401": "Amêndoa",
           "11402": "Castanha", "11501": "Uva para vinho", "11602": "Azeitona para azeite"}
REGIOES = {"11": "Norte", "19": "Centro", "1D": "Oeste e Vale do Tejo", "1A": "Grande Lisboa", "1B": "Península de Setúbal", "1C": "Alentejo", "15": "Algarve", "20": "Açores", "30": "Madeira"}
COMEXT = "https://ec.europa.eu/eurostat/api/comext/dissemination/statistics/1.0/data/ds-045409"
PRODUTOS = {"2204": "Vinho", "45": "Cortiça", "1509": "Azeite", "08": "Fruta e frutos secos", "03": "Peixe e marisco", "1604": "Conservas de peixe", "2002": "Tomate transformado", "02": "Carne", "07": "Hortícolas", "0406": "Queijo", "2203": "Cerveja"}


def ano_de(p: str) -> int:
    """«2024 / 2025» → 2025; «2025» → 2025."""
    return int(re.findall(r"\d{4}", p)[-1])


def serie(d: dict[str, list[dict]], especie: str | None) -> dict[int, float]:
    out = {}
    for p, l in d.items():
        x = [r for r in l if r["geocod"] == "PT" and (especie is None or str(r.get("dim_3_t") or "").strip() == especie)]
        # Quando o total e uma das partes têm o mesmo nome (o queijo), o total é o do código mais curto
        x = sorted((r for r in x if numero(r) is not None), key=lambda r: len(str(r.get("dim_3") or "")))
        if x:
            out[ano_de(p)] = numero(x[0])
    return dict(sorted(out.items()))


def mesa(ler) -> dict:
    out = {}
    for k, (g, eg, c, ec) in MESA.items():
        a, b = serie(ler(g), eg), serie(ler(c), ec) if c else {}
        anos = list(range(max(min(a), 1990), max(a) + 1))
        out[k] = {"de": anos[0], "g": [a.get(x) for x in anos], "c": [b.get(x) for x in anos] if b else None}
    return out


def calorias(d: dict[str, list[dict]]) -> dict:
    anos = sorted(d)
    v = {a: {r["dim_3"]: numero(r) for r in d[a] if r["geocod"] == "PT"} for a in anos}
    return {"anos": [int(a) for a in anos], "grupos": [[v[a].get(g) for a in anos] for g in GRUPOS], "total": [v[a].get("T") for a in anos]}


def culturas(d: dict[str, list[dict]]) -> dict:
    u = max(d)
    v = {(r["geocod"], r["dim_3"]): numero(r) for r in d[u]}
    return {"ano": int(u), "regioes": list(REGIOES.values()), "lista": [{"n": n, "t": v.get(("PT", c)), "r": [v.get((g, c)) or 0 for g in REGIOES]} for c, n in CULTIVA.items() if v.get(("PT", c)) and any(v.get((g, c)) for g in REGIOES)]}


def vinho(d: dict[str, list[dict]]) -> dict:
    anos = sorted(d)
    con: dict[str, list[int]] = {}
    for i, a in enumerate(anos):
        for r in d[a]:
            m = municipio(r)
            if m and r["dim_3_t"].strip() == "Total":
                con.setdefault(m, [0] * len(anos))[i] = int(numero(r) or 0)
    pt = {r["dim_3_t"].strip(): numero(r) or 0 for r in d[anos[-1]] if r["geocod"] == "PT"}
    lic = sum(v for k, v in pt.items() if k.startswith("Vinho licoroso com"))
    tinto = sum(v for k, v in pt.items() if k.startswith("Vinho tinto e rosado"))
    branco = sum(v for k, v in pt.items() if k.startswith("Vinho branco"))
    return {"anos": [int(a) for a in anos], "concelhos": {c: v for c, v in sorted(con.items()) if any(v)}, "pais": [int(next(numero(r) or 0 for r in d[a] if r["geocod"] == "PT" and r["dim_3_t"].strip() == "Total")) for a in anos], "tipos": {"tinto": int(tinto), "branco": int(branco), "licoroso": int(lic)}}


def azeite(d: dict[str, list[dict]]) -> dict:
    anos = sorted(d)
    pt = [next((numero(r) for r in d[a] if r["geocod"] in ("PT", "1") and r["dim_3_t"].strip() == "Total"), None) for a in anos]
    return {"anos": [int(a) for a in anos], "pais": pt, "regioes": {r["geodsg"].strip(): numero(r) or 0 for r in d[anos[-1]] if r["dim_3_t"].strip() == "Total" and len(r["geocod"]) == 3}}


def comercio(http: Cliente) -> dict:
    def pedir(**f) -> tuple[dict[tuple, float], dict[str, list[str]]]:
        q = "&".join(f"{k}={x}" for k, v in f.items() for x in (v if isinstance(v, list) else [v]))
        d = json.loads(http.obter(f"{COMEXT}?format=JSON&freq=A&reporter=PT&indicators=VALUE_IN_EUROS&{q}", tamanho_maximo=20_000_000).texto)
        ordem = {i: [k for k, _ in sorted(d["dimension"][i]["category"]["index"].items(), key=lambda x: x[1])] for i in d["id"]}
        out = {}
        for p, v in d["value"].items():
            p, c = int(p), []
            for i, n in zip(reversed(d["id"]), reversed(d["size"])):
                c.append(ordem[i][p % n])
                p //= n
            x = dict(zip(reversed(d["id"]), c))
            out[(x["product"], x["flow"], x["partner"], x["time"])] = v
        return out, ordem
    codigos = list(PRODUTOS)
    v, o = pedir(product=codigos, partner="WORLD", flow=["1", "2"], sinceTimePeriod="2010")
    hoje = datetime.now(timezone.utc).year
    anos = [a for a in o["time"] if int(a) < hoje and all((c, "2", "WORLD", a) in v for c in codigos)]
    u = anos[-1]
    destinos = {}
    for c in codigos:
        p, _ = pedir(product=c, flow="2", time=u)
        l = sorted(((x, k[2]) for k, x in p.items() if len(k[2]) == 2 and k[2].isalpha() and k[2] not in ("EU", "QP", "QR", "QS", "QV", "QW", "QX", "QY", "QZ")), reverse=True)
        destinos[c] = [[g, int(x)] for x, g in l[:6]]
    return {"anos": [int(a) for a in anos], "produtos": [{"c": c, "n": n, "v": [int(v[(c, "2", "WORLD", a)]) for a in anos], "i": [int(v.get((c, "1", "WORLD", a), 0)) for a in anos], "d": destinos[c]} for c, n in PRODUTOS.items()]}


def conferir(d: dict) -> None:
    faltam = [k for k, x in d["mesa"].items() if x["g"][-1] is None or len(x["g"]) < 25]
    if faltam:
        raise ValueError(f"campo: séries curtas ou sem o último ano: {faltam}")
    if not 3000 < d["calorias"]["total"][-1] < 5000 or abs(sum(g[-1] or 0 for g in d["calorias"]["grupos"]) - d["calorias"]["total"][-1]) > 15:
        raise ValueError("campo: os grupos de alimentos não somam as calorias do dia")
    for c in d["culturas"]["lista"]:
        if abs(sum(c["r"]) - c["t"]) > c["t"] * 0.02 + 5:
            raise ValueError(f"campo: {c['n']}: as regiões somam {sum(c['r'])} e o país {c['t']}")
    w = d["vinho"]
    if len(w["concelhos"]) < 200 or abs(sum(v[-1] for v in w["concelhos"].values()) / w["pais"][-1] - 1) > 0.02 or abs(sum(w["tipos"].values()) / w["pais"][-1] - 1) > 0.02:
        raise ValueError(f"campo: o vinho não bate certo: {w['pais'][-1]}, {w['tipos']}")
    if len(d["comercio"]["anos"]) < 10 or any(not p["d"] for p in d["comercio"]["produtos"]):
        raise ValueError("campo: falta comércio externo")


def recolher(forcar: bool = False, ine=None, http: Cliente | None = None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and agora - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00")) < timedelta(days=28):
        return False
    ine = ine or INE()
    guardados: dict[str, dict] = {}
    ler = lambda c: guardados[c] if c in guardados else guardados.setdefault(c, ine.ler(c))
    d = {"mesa": mesa(ler), "calorias": calorias(ler(CALORIAS)), "culturas": culturas(ler(CULTURAS)), "vinho": vinho(ler(VINHO)), "azeite": azeite(ler(AZEITE)), "comercio": comercio(http or Cliente(tempo_limite=120))}
    conferir(d)
    SAIDA.write_text(json.dumps({"fonte": "INE; Eurostat", "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), **d}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Do campo à mesa: trigo {d['mesa']['pao']['g'][-1]} %, azeite {d['mesa']['azeite']['g'][-1]} %, vinho {d['vinho']['pais'][-1]} hl em {d['vinho']['anos'][-1]}; comércio até {d['comercio']['anos'][-1]}.")
    return {k: v for k, v in antes.items() if k not in ("atualizado", "fonte")} != d


if __name__ == "__main__":
    import sys
    from .ine_dados import Pasta
    recolher(forcar=True, ine=Pasta(sys.argv[1]) if len(sys.argv) > 1 else None)
