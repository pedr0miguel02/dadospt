"""Os censos de 1864 a 2021: a população de cada concelho, as idades, a instrução, o estado civil e os estrangeiros, e o tamanho das famílias no país.

São as séries longas que o INE publicou em 2025 com os dezasseis recenseamentos. Os concelhos são os que existiam em cada censo, com os
limites desse ano: os que se criaram depois (Amadora, Odivelas, Trofa, Vizela…) só começam no primeiro censo em que existem.

Ficam de fora três séries do mesmo conjunto porque os valores não batem certo: a população empregada por setor antes de 1981, a religião
(1940 e 1950 trazem os mesmos números) e o número de famílias por concelho (Lisboa teria quinze pessoas por família em 1930).

Os censos só mudam de dez em dez anos: lê-se uma vez e volta-se a verificar passados seis meses.

Saída: data/temas/censos.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .ine_dados import INE, numero

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "censos.json"
ANOS = [1864, 1878, 1890, 1900, 1911, 1920, 1930, 1940, 1950, 1960, 1970, 1981, 1991, 2001, 2011, 2021]
IDADES, IDADES_ANTIGAS, INSTRUCAO, CIVIL, TAMANHO, ESTRANGEIROS = "0014164", "0014358", "0014380", "0014360", "0014404", "0014407"
GRUPOS = ["0 - 4 anos", "5 - 9 anos", *[f"{a} - {a + 4} anos" for a in range(10, 75, 5)], "75 e mais anos"]
NIVEIS = ["Primário/Básico", "Secundário", "Superior"]
ESTADOS = {"Solteiro": 0, "Casado": 1, "Viúvo": 2, "Separado": 3, "Divorciado": 3, "Separado/Divorciado": 3}
# O distrito de Setúbal é de 1926: até 1920, estes concelhos têm o código do distrito de Lisboa. Aldeia Galega do Ribatejo é o Montijo,
# e Bouças é Matosinhos.
ANTIGOS = {
    "1119": "1501", "1120": "1502", "1121": "1507", "1122": "1503", "1123": "1504", "1124": "1511", "1125": "1505", "1126": "1506", "1127": "1509",
    "1128": "1510", "1129": "1512", "1130": "1513", "1319": "1308",
}
# **Nestas séries, os nomes de Sesimbra (1511) e de Setúbal (1512) estão trocados face aos códigos.** Os valores seguem o código, menos no
# censo de 1940, em que seguem o nome em todas menos na dos estrangeiros.
TROCADOS = {"1511": "1512", "1512": "1511"}


def lugar(linha: dict) -> str | None:
    """'PT' ou o código do concelho; os distritos e as ilhas ficam de fora."""
    g = str(linha.get("geocod") or "")
    if g == "PT":
        return g
    return ANTIGOS.get(g[1:], g[1:]) if len(g) == 5 and g.isdigit() else None


def ler(ine: INE, codigo: str, anos: list[int]):
    for a in anos:
        for l in ine.ler(codigo, a).values():
            for x in l:
                k, v = lugar(x), numero(x)
                if a == 1940 and codigo != ESTRANGEIROS:
                    k = TROCADOS.get(k or "", k)
                if k and v is not None:
                    yield a, k, x, v


def conferir(d: dict) -> None:
    t = d["lugares"]
    if len(t) < 309 or t["PT"]["p"][0] != 4187268 or t["PT"]["p"][-1] != 10343066:
        raise ValueError(f"população: {len(t)} lugares, país {t['PT']['p'][0]} e {t['PT']['p'][-1]}")
    for i, a in enumerate(d["anos"]):
        soma = sum(x["p"][i] or 0 for k, x in t.items() if k != "PT") + d["extintos"][i]
        if abs(soma - t["PT"]["p"][i]) > t["PT"]["p"][i] * 0.01:
            raise ValueError(f"{a}: os concelhos somam {soma:.0f}, o país {t['PT']['p'][i]:.0f}")
    for k, x in t.items():
        for a, (h, m) in x["i"].items():
            if len(h) != len(GRUPOS) or len(m) != len(GRUPOS):
                raise ValueError(f"idades de {k} em {a}")


def recolher(forcar: bool = False, ine: INE | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    if SAIDA.exists() and not forcar:
        antes = json.loads(SAIDA.read_text(encoding="utf-8"))
        if agora - datetime.strptime(antes["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=180):
            return False
    ine = ine or INE()
    n = len(ANOS)
    t: dict[str, dict] = {}

    def de(k: str) -> dict:
        return t.setdefault(k, {"p": [None] * n, "i": {}, "e": {}, "c": [None] * n, "x": [None] * n})

    for a, k, x, v in ler(ine, IDADES_ANTIGAS, ANOS[:2]):
        if x["dim_3_t"] == "HM" and x["dim_4_t"] == "Total":
            de(k)["p"][ANOS.index(a)] = int(v)
    grupo = {g: i for i, g in enumerate(GRUPOS)}
    for a, k, x, v in ler(ine, IDADES, ANOS[2:]):
        s, g = x["dim_3_t"], x["dim_4_t"].strip()
        if s == "HM":
            if g == "Total":
                de(k)["p"][ANOS.index(a)] = int(v)
        elif g in grupo:
            de(k)["i"].setdefault(str(a), [[0] * len(GRUPOS), [0] * len(GRUPOS)])[0 if s == "H" else 1][grupo[g]] = int(v)
    for a, k, x, v in ler(ine, INSTRUCAO, ANOS[7:]):
        if x["dim_3_t"] == "HM" and x["dim_4_t"] in NIVEIS:
            de(k)["e"].setdefault(str(a), [0, 0, 0])[NIVEIS.index(x["dim_4_t"])] = int(v)
    for a, k, x, v in ler(ine, CIVIL, ANOS):
        if x["dim_3_t"] == "HM" and x["dim_4_t"] in ESTADOS:
            i = ANOS.index(a)
            c = de(k)["c"]
            c[i] = c[i] or [0, 0, 0, 0]
            c[i][ESTADOS[x["dim_4_t"]]] += int(v)
    # No censo de 1950, em oito concelhos a soma das idades não bate certo com a do estado civil, e é ela que destoa dos censos vizinhos
    # (Machico teria sete mil mulheres com mais de 75 anos): fica o total do estado civil, e as idades desse ano ficam de fora.
    i = ANOS.index(1950)
    for k, x in t.items():
        if k != "PT" and x["p"][i] and x["c"][i] and abs(sum(x["c"][i]) - x["p"][i]) > x["p"][i] * 0.02:
            x["p"][i] = sum(x["c"][i])
            x["i"].pop("1950", None)
    # Em 1991, as idades vêm com os limites de hoje (já com Odivelas, a Trofa e Vizela) e a instrução e a nacionalidade com os de então:
    # a população desses limites, que é a do estado civil, guarda-se para as percentagens.
    i = ANOS.index(1991)
    for x in t.values():
        if x["p"][i] and x["c"][i] and abs(sum(x["c"][i]) - x["p"][i]) > x["p"][i] * 0.005:
            x["b"] = {"1991": sum(x["c"][i])}
    for a, k, x, v in ler(ine, ESTRANGEIROS, ANOS[2:]):
        if x["dim_3_t"] == "HM":
            de(k)["x"][ANOS.index(a)] = int(v)
    tamanho: list[float | None] = [None] * n
    for a, k, _, v in ler(ine, TAMANHO, ANOS[2:]):
        if k == "PT":
            tamanho[ANOS.index(a)] = v
    # Ficam os concelhos de hoje: os que têm população no último censo
    d = {
        "fonte": "INE, Recenseamentos da População, séries longas", "url": f"https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod={IDADES}&contexto=bd&selTab=tab2",
        "atualizado": agora.strftime("%Y-%m-%dT%H:%MZ"), "anos": ANOS, "grupos": GRUPOS, "tamanhoFamilia": tamanho, "lugares": {k: t[k] for k in sorted(t) if t[k]["p"][-1]},
    }
    # Quanta gente vivia nos concelhos extintos, para a soma fechar
    extintos = [k for k in t if not t[k]["p"][-1]]
    d["extintos"] = [sum(t[k]["p"][i] or 0 for k in extintos) for i in range(n)]
    d["lugares"]["PT"]["p"] = [int(v) for v in d["lugares"]["PT"]["p"]]
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
