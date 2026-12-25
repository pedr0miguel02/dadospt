"""O que Portugal vende e compra ao mundo (página /comercio-com-o-mundo): todos os bens, por produto, por país e por concelho.

Eurostat, Comext (ds-045409): exportações e importações de Portugal em euros, por ano desde 1988, por capítulo e posição da nomenclatura
combinada e por país. INE (0012347 e 0012346): as mesmas trocas por concelho da sede de quem exporta ou importa, por capítulo.
Os capítulos juntam‑se em famílias com nome corrente; a soma das famílias dá sempre o total publicado. Só bens: os serviços não entram.
Saída: data/temas/comercio-mundo.json.
"""

from __future__ import annotations

import json
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .ine_dados import INE, municipio, numero
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "comercio-mundo.json"
COMEXT = "https://ec.europa.eu/eurostat/api/comext/dissemination/statistics/1.0/data/ds-045409"
EXPORTA, IMPORTA = "0012347", "0012346"
INICIO = 1988
SENTIDO = {"exp": "2", "imp": "1"}
# Posições separadas do seu capítulo, porque o capítulo mistura coisas que se procuram à parte
POSICOES = ["2709", "2710", "2711", "2716", "8703", "8708"]

# id: (nome, setor, códigos). Um capítulo (dois algarismos) vale sem as posições que estão noutra família.
FAMILIAS: dict[str, tuple[str, str, list[str]]] = {
    "carros": ("Carros", "veiculos", ["8703"]), "pecas-auto": ("Peças de automóvel", "veiculos", ["8708"]), "outros-veiculos": ("Camiões, motas e bicicletas", "veiculos", ["87"]),
    "avioes": ("Aviões e peças", "veiculos", ["88"]), "barcos": ("Barcos", "veiculos", ["89"]), "comboios": ("Comboios", "veiculos", ["86"]),
    "maquinas": ("Máquinas e computadores", "maquinas", ["84"]), "eletricos": ("Aparelhos elétricos e telemóveis", "maquinas", ["85"]), "instrumentos": ("Instrumentos médicos e de medida", "maquinas", ["90", "91"]),
    "combustiveis": ("Gasóleo, gasolina e outros combustíveis", "energia", ["2710"]), "petroleo": ("Petróleo em bruto", "energia", ["2709"]), "gas": ("Gás natural", "energia", ["2711"]), "eletricidade": ("Eletricidade", "energia", ["2716"]), "carvao": ("Carvão e betume", "energia", ["27"]),
    "medicamentos": ("Medicamentos", "quimica", ["30"]), "quimicos": ("Produtos químicos", "quimica", ["28", "29", "35", "36", "37", "38"]), "plasticos": ("Plásticos", "quimica", ["39"]), "pneus": ("Pneus e borracha", "quimica", ["40"]),
    "adubos": ("Adubos", "quimica", ["31"]), "tintas": ("Tintas", "quimica", ["32"]), "higiene": ("Perfumes, cosméticos e detergentes", "quimica", ["33", "34"]),
    "papel": ("Papel e cartão", "floresta", ["48"]), "pasta": ("Pasta de papel", "floresta", ["47"]), "livros": ("Livros e impressos", "floresta", ["49"]), "cortica": ("Cortiça", "floresta", ["45"]), "madeira": ("Madeira", "floresta", ["44", "46"]), "moveis": ("Móveis, colchões e candeeiros", "floresta", ["94"]),
    "roupa": ("Roupa", "moda", ["61", "62"]), "calcado": ("Calçado", "moda", ["64"]), "texteis-lar": ("Têxteis para a casa", "moda", ["63"]), "tecidos": ("Fios e tecidos", "moda", [f"{n}" for n in range(50, 61)]), "peles": ("Couro, malas e carteiras", "moda", ["41", "42", "43"]), "chapeus": ("Chapéus e guarda‑chuvas", "moda", ["65", "66", "67"]), "joias": ("Joias, ouro e prata", "moda", ["71"]),
    "ferro": ("Ferro e aço", "metais", ["72", "73"]), "aluminio": ("Alumínio", "metais", ["76"]), "outros-metais": ("Cobre e outros metais", "metais", ["74", "75", "78", "79", "80", "81"]), "ferramentas": ("Ferramentas e ferragens", "metais", ["82", "83"]), "minerios": ("Minérios", "metais", ["26"]),
    "ceramica": ("Louça, azulejos e cerâmica", "metais", ["69"]), "vidro": ("Vidro", "metais", ["70"]), "pedra": ("Pedra, cimento e sal", "metais", ["25", "68"]),
    "peixe": ("Peixe e marisco", "comida", ["03"]), "carne": ("Carne", "comida", ["02"]), "conservas": ("Conservas de peixe e de carne", "comida", ["16"]), "fruta": ("Fruta", "comida", ["08"]), "legumes": ("Legumes e batatas", "comida", ["07"]), "preparados-legumes": ("Sumos, tomate e conservas de legumes", "comida", ["20"]),
    "azeite": ("Azeite e óleos", "comida", ["15"]), "bebidas": ("Vinho e outras bebidas", "comida", ["22"]), "leite": ("Leite, queijo e ovos", "comida", ["04"]), "cereais": ("Cereais e farinhas", "comida", ["10", "11"]), "bolachas": ("Pão, massas e bolachas", "comida", ["19"]),
    "cafe": ("Café, chocolate e açúcar", "comida", ["09", "17", "18"]), "preparados": ("Molhos, sopas e outros preparados", "comida", ["21"]), "racoes": ("Rações e sementes", "comida", ["12", "23"]), "animais": ("Animais e plantas vivas", "comida", ["01", "05", "06", "13", "14"]), "tabaco": ("Tabaco", "comida", ["24"]),
    "brinquedos": ("Brinquedos, jogos e artigos de desporto", "outros", ["95"]), "arte": ("Arte e antiguidades", "outros", ["97"]), "instrumentos-musica": ("Instrumentos musicais", "outros", ["92"]), "armas": ("Armas e munições", "outros", ["93"]), "diversos": ("Canetas, botões, fraldas e outros artigos", "outros", ["96"]),
    "outros": ("Outros bens", "outros", ["98", "99"]),
}
CAPITULOS = sorted({c for _, _, l in FAMILIAS.values() for c in l if len(c) == 2})
DE = {c: k for k, (_, _, l) in FAMILIAS.items() for c in l}
# O que não é um país: abastecimentos a navios e aviões, e trocas sem país indicado
SEM_PAIS = {"QQ": "bordo", "QR": "bordo", "QS": "bordo"} | {c: "outros" for c in ("QP", "QU", "QV", "QW", "QX", "QY", "QZ", "XA", "XB", "XC", "XL", "XO", "XP", "XR", "XZ")}
ISO = {"XS": "RS", "XM": "ME", "EL": "GR", "UK": "GB"}


def linhas(d: dict):
    """As linhas de uma resposta JSON‑stat: (dicionário das dimensões, valor)."""
    ids, size = d["id"], d["size"]
    cats = [sorted(ix, key=ix.get) for ix in (d["dimension"][k]["category"]["index"] for k in ids)]
    for k, v in d["value"].items():
        i, chave = int(k), []
        for s, c in zip(reversed(size), reversed(cats)):
            chave.append(c[i % s])
            i //= s
        yield dict(zip(ids, reversed(chave))), float(v)


def pedir(http: Cliente, **q) -> dict:
    d = json.loads(http.obter(COMEXT, params=[(k, x) for k, v in ({"freq": "A", "reporter": "PT", "indicators": "VALUE_IN_EUROS"} | q).items() for x in (v if isinstance(v, list) else [v])], tamanho_maximo=60_000_000).texto)
    if "value" not in d:
        raise ValueError(f"Comext: {str(d)[:200]}")
    return d


def por_familia(valores: dict[str, float], total: float) -> dict[str, float]:
    """Junta capítulos e posições em famílias. O que o total tem a mais (valores confidenciais sem capítulo) vai para «Outros bens»."""
    saida: dict[str, float] = {}
    for c, v in valores.items():
        k = DE[c]
        saida[k] = saida.get(k, 0) + v
        if len(c) == 4:  # a posição sai do capítulo a que pertence
            q = DE.get(c[:2], "outros")
            saida[q] = saida.get(q, 0) - v
    falta = total - sum(saida.values())
    saida["outros"] = saida.get("outros", 0) + falta
    return {k: v for k, v in saida.items() if abs(v) >= 0.5}


def comext(http: Cliente) -> dict:
    t = {(x["partner"], int(x["time"]), x["flow"]): v for x, v in linhas(pedir(http, product="TOTAL", flow=["1", "2"]))}
    anos = sorted(a for (p, a, f) in t if p == "WORLD" and f == "2" and t[p, a, f] > 1e9)
    if anos[0] != INICIO or anos != list(range(INICIO, anos[-1] + 1)):
        raise ValueError(f"Comext: anos {anos[:2]}…{anos[-1:]}")
    # O ano em curso só tem alguns meses: fica de fora até estar completo
    agora = datetime.now(timezone.utc)
    if anos[-1] == agora.year or (anos[-1] == agora.year - 1 and t["WORLD", anos[-1], "2"] < 0.7 * t["WORLD", anos[-1] - 1, "2"]):
        anos.pop()
    u, codigos = anos[-1], CAPITULOS + POSICOES
    p: dict[tuple, dict[str, float]] = {}
    for i in range(0, len(codigos), 35):
        for x, v in linhas(pedir(http, partner="WORLD", product=codigos[i:i + 35], flow=["1", "2"])):
            p.setdefault((int(x["time"]), x["flow"]), {})[x["product"]] = v
        time.sleep(0.5)
    fam = {s: {a: por_familia(p[a, f], t["WORLD", a, f]) for a in anos} for s, f in SENTIDO.items()}
    paises: dict[str, dict] = {}
    for (c, a, f), v in t.items():
        if len(c) != 2 or a not in anos:
            continue
        k = SEM_PAIS.get(c, ISO.get(c, c))
        d = paises.setdefault(k, {"exp": [0.0] * len(anos), "imp": [0.0] * len(anos)})
        d["exp" if f == "2" else "imp"][a - INICIO] += v
    # Quem compra e vende cada família, no último ano
    pp: dict[tuple, dict[str, float]] = {}
    for i in range(0, len(codigos), 20):
        for x, v in linhas(pedir(http, product=codigos[i:i + 20], flow=["1", "2"], time=str(u))):
            if len(x["partner"]) == 2:
                pp.setdefault((x["partner"], x["flow"]), {})[x["product"]] = v
        time.sleep(0.5)
    matriz: dict[str, dict[str, dict[str, float]]] = {"exp": {}, "imp": {}}
    for (c, f), v in pp.items():
        k, s = SEM_PAIS.get(c, ISO.get(c, c)), "exp" if f == "2" else "imp"
        for g, x in por_familia(v, t.get((c, u, f), 0.0)).items():
            q = matriz[s].setdefault(g, {})
            q[k] = q.get(k, 0) + x
    return {"anos": anos, "familias": fam, "paises": paises, "matriz": matriz, "total": {s: [t["WORLD", a, f] for a in anos] for s, f in SENTIDO.items()}}


def concelhos(ine, ano: int) -> dict[str, dict]:
    """Por concelho: o total exportado e importado e os capítulos exportados que o INE publica (os confidenciais faltam)."""
    saida: dict[str, dict] = {}
    for s, codigo in (("exp", EXPORTA), ("imp", IMPORTA)):
        d = ine.ler(codigo, ano)
        for linha in next(iter(d.values())):
            m, v = municipio(linha), numero(linha)
            if not m or not v or linha.get("dim_3", "T") != "T":
                continue
            c, g = str(linha.get("dim_4")), saida.setdefault(m, {"exp": 0, "imp": 0, "fam": {}})
            if c == "T":
                g[s] = round(v)
            elif s == "exp" and c in DE:
                k = DE[c] if c not in ("27", "87") else {"27": "energia", "87": "automoveis"}[c]
                g["fam"][k] = g["fam"].get(k, 0) + round(v)
    return saida


def arrumar(c: dict, cc: dict[str, dict], ano_cc: int) -> dict:
    m = lambda v: round(v / 1e6, 3 if abs(v) < 1e7 else 1)  # noqa: E731  em milhões de euros
    topo = lambda d: [[k, m(v)] for k, v in sorted(d.items(), key=lambda x: -x[1])[:12] if v >= 1000]  # noqa: E731
    return {
        "anos": c["anos"], "total": {s: [m(v) for v in l] for s, l in c["total"].items()},
        "familias": [{"id": k, "nome": n, "setor": st, **{s: [m(c["familias"][s][a].get(k, 0)) for a in c["anos"]] for s in SENTIDO}, "paraOnde": topo(c["matriz"]["exp"].get(k, {})), "deOnde": topo(c["matriz"]["imp"].get(k, {}))} for k, (n, st, _) in FAMILIAS.items()],
        "paises": {k: {s: [m(v) for v in d[s]] for s in SENTIDO} | {f"top{s.capitalize()}": [x for x, _ in sorted(((f, q.get(k, 0)) for f, q in c["matriz"][s].items()), key=lambda y: -y[1])[:5] if c["matriz"][s][x].get(k, 0) > 0] for s in SENTIDO} for k, d in sorted(c["paises"].items()) if d["exp"][-1] + d["imp"][-1] >= 1000},
        "anoConcelhos": ano_cc, "concelhos": {k: {"exp": m(v["exp"]), "imp": m(v["imp"]), "fam": [[f, m(x)] for f, x in sorted(v["fam"].items(), key=lambda y: -y[1])[:10]]} for k, v in sorted(cc.items())},
    }


def conferir(d: dict) -> None:
    for s in SENTIDO:
        for i, a in enumerate(d["anos"]):
            soma = sum(f[s][i] for f in d["familias"])
            if abs(soma - d["total"][s][i]) > max(8, 0.001 * d["total"][s][i]):
                raise ValueError(f"Comércio: em {a} as famílias somam {soma:.0f} e o total é {d['total'][s][i]:.0f} ({s})")
            outros = next(f for f in d["familias"] if f["id"] == "outros")[s][i]
            if a > 2000 and outros > 0.06 * d["total"][s][i]:
                raise ValueError(f"Comércio: «Outros bens» leva {outros:.0f} milhões em {a} ({s})")
        if abs(sum(p[s][-1] for p in d["paises"].values()) - d["total"][s][-1]) > 60:
            raise ValueError("Comércio: os países não dão o total")
    if len(d["concelhos"]) < 300 or not 0.5 < sum(c["exp"] for c in d["concelhos"].values()) / d["total"]["exp"][d["anos"].index(d["anoConcelhos"])] < 1.1:
        raise ValueError(f"Comércio: {len(d['concelhos'])} concelhos")


def recolher(forcar: bool = False, http: Cliente | None = None, ine=None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.strptime(antes["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=10):
        return False
    http = http or Cliente(tempo_limite=120)
    c = comext(http)
    ano, cc = c["anos"][-1], {}
    try:
        cc = concelhos(ine or INE(), ano)
    except ValueError:
        if not antes:
            raise
    if len(cc) < 300:  # o INE ainda não publicou o ano por concelho: fica o que havia
        cc, ano = None, antes["anoConcelhos"]
    d = arrumar(c, cc or {}, ano)
    if cc is None:
        d["concelhos"] = antes["concelhos"]
    conferir(d)
    SAIDA.write_text(json.dumps({"fonte": "Eurostat, Comext, e INE", "atualizado": agora.strftime("%Y-%m-%dT%H:%MZ"), **d}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
