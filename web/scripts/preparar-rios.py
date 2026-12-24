"""Os rios de Portugal continental (página /rios): a rede com o sentido da água, os nomes, as altitudes, as bacias, as lagoas e o estado das águas.
Corre-se à mão: a rede não muda. O que muda (a água guardada nas albufeiras) vem do boletim semanal, em pipeline/pipeline/albufeiras.py.

    python3 web/scripts/preparar-rios.py --pasta /tmp/terreno      (precisa de rasterio, shapely, pyproj e numpy)

Fontes (Agência Portuguesa do Ambiente, serviços abertos do SNIAmb):
- Rede hidrográfica codificada: cada troço traz o número do troço seguinte e a ordem de Strahler (SNIAmb/RdHidrografica_GeoCodificada)
- Classificação decimal dos rios, com os nomes e a área da bacia (Atlas/Atlas_Agua, camada 6) e as bacias (camada 8)
- Massas de água do 3.º ciclo dos planos de gestão das regiões hidrográficas, com o estado global (PGRH/3_PGRH_3_Status_Objectives)
- Lagoas e lagos de águas públicas; albufeiras (PGRH/1_PGRH_3_RBD_WB_PA, camada 3)
Altitudes e concelhos: ver terreno.py.

Sai: data/rios/{rede,rios,aguas}.json.
"""
from __future__ import annotations

import argparse
import json
import math
import re
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import rasterio
import shapely
from pyproj import Transformer
from shapely.geometry import LineString, Point, shape
from shapely.ops import unary_union

from terreno import CONTINENTE, DADOS, Terreno, caminho, gravar, slug

APA = "https://sniambgeoogc.apambiente.pt/getogc/rest/services/"


def camada(pasta: Path, nome: str, servico: str, n: int, campos="*", passo=200, extra: dict | None = None) -> list[dict]:
    """Todas as entidades de uma camada, às páginas."""
    f = pasta / f"rios-{nome}.json"
    if not f.exists():
        u = f"{APA}{servico}/MapServer/{n}/query"
        ids = json.load(urllib.request.urlopen(f"{u}?{urllib.parse.urlencode({'where': '1=1', 'returnIdsOnly': 'true', 'f': 'json'})}", timeout=120))["objectIds"]
        saida: list[dict] = []
        for i in range(0, len(ids), passo):
            q = {"objectIds": ",".join(map(str, sorted(ids)[i:i + passo])), "outFields": campos, "outSR": 3763, "f": "geojson", **(extra or {})}
            for t in range(4):
                try:
                    saida += json.load(urllib.request.urlopen(u, data=urllib.parse.urlencode(q).encode(), timeout=240))["features"]
                    break
                except (OSError, KeyError, ValueError):
                    if t == 3:
                        raise
                    time.sleep(4 * (t + 1))
        f.write_text(json.dumps(saida), encoding="utf-8")
    return json.loads(f.read_text(encoding="utf-8"))


def fechar_rede(pasta: Path, bruta: list[dict]) -> list[dict]:
    """Os troços de ligação (canais curtos com uma ordem mais baixa) que esta camada salta: pedem-se um a um, até a água chegar ao mar."""
    f = pasta / "rios-rede-ligacoes.json"
    if not f.exists():
        ha, juntos = {x["properties"]["hydroid"] for x in bruta}, []
        falta = {x["properties"]["nextdownid"] for x in bruta} - ha - {None}
        for _ in range(200):
            if not falta:
                break
            q = {"where": f"hydroid in ({','.join(map(str, falta))})", "outFields": "objectid,hydroid,nextdownid,streamorder_order", "outSR": 3763, "f": "geojson"}
            novos = json.load(urllib.request.urlopen(f"{APA}SNIAmb/RdHidrografica_GeoCodificada/MapServer/0/query", data=urllib.parse.urlencode(q).encode(), timeout=240))["features"]
            juntos += novos
            ha |= {x["properties"]["hydroid"] for x in novos}
            falta = {x["properties"]["nextdownid"] for x in novos} - ha - {None}
        f.write_text(json.dumps(juntos), encoding="utf-8")
    return bruta + json.loads(f.read_text(encoding="utf-8"))


def limpar(n: str | None) -> str | None:
    """«Rio Cávado (HMWB - Jusante B. Salamonde)» → «Rio Cávado»."""
    if not n:
        return None
    n = re.sub(r"\s*[\(\[].*$", "", n).strip()
    n = re.split(r"\s+ou\s+", n)[0].strip()
    n = re.sub(r"\bRib(?:\.|ª|eira)\s+", "Ribeira ", n)
    n = n.replace("Sto.", "Santo").replace("Sta.", "Santa").replace("S. ", "São ")
    return n if re.match(r"(Rio|Ribeir[ao]|Ribeirinh|Vala|Regato|Barranco|Corgo|Esteiro)\b", n) else None


def alturas(t: Terreno, xy: np.ndarray) -> np.ndarray:
    """A altitude mais baixa à volta de cada ponto (60 metros): a do leito e não a da margem."""
    lon, lat = Transformer.from_crs(CONTINENTE, "EPSG:4326", always_xy=True).transform(xy[:, 0], xy[:, 1])
    z = np.full(len(xy), np.nan)
    for n in sorted({(int(math.floor(a)), int(math.floor(b))) for a, b in zip(lat, lon)}):
        f = t.mosaicos[30].get(f"N{n[0]}W{-n[1]:03d}") or t.mosaicos[90].get(f"N{n[0]}W{-n[1]:03d}")
        k = np.where((np.floor(lat) == n[0]) & (np.floor(lon) == n[1]))[0]
        if not f:
            z[k] = 0
            continue
        with rasterio.open(f) as s:
            a = s.read(1)
            linhas, cols = rasterio.transform.rowcol(s.transform, lon[k], lat[k])
        linhas, cols = np.clip(linhas, 2, a.shape[0] - 3), np.clip(cols, 2, a.shape[1] - 3)
        z[k] = np.min([a[linhas + i, cols + j] for i in (-2, -1, 0, 1, 2) for j in (-2, -1, 0, 1, 2)], axis=0)
    return np.maximum(np.nan_to_num(z, nan=0), 0)


def perfil(km: np.ndarray, z: np.ndarray, n=140) -> list[int]:
    """As alturas a distâncias iguais, da nascente (ou da fronteira) à foz."""
    return [int(round(v)) for v in np.interp(np.linspace(0, km[-1], n), km, z)]


def main(pasta: Path) -> None:
    t = Terreno(pasta)
    conc = t.concelhos()
    terra = unary_union([g.buffer(5) for _, _, g in conc])
    shapely.prepare(terra)

    # 1. A rede: troços ligados, juntos até à confluência seguinte
    bruta = camada(pasta, "rede", "SNIAmb/RdHidrografica_GeoCodificada", 2, "objectid,hydroid,nextdownid,streamorder_order", 1000, {"geometryPrecision": "0", "maxAllowableOffset": "60"})
    bruta = fechar_rede(pasta, bruta)
    troco = {}
    for x in bruta:
        g, p = shape(x["geometry"]), x["properties"]
        c = list(g.coords) if g.geom_type == "LineString" else [q for l in g.geoms for q in l.coords]
        troco[p["hydroid"]] = {"c": c, "s": p["nextdownid"], "o": int(p["streamorder_order"])}
    for k, v in troco.items():
        v["s"] = v["s"] if v["s"] in troco else None
        v["pt"] = terra.distance(Point(v["c"][len(v["c"]) // 2])) < 400
    # Os troços que já trazem água de Espanha: têm outro por cima, do lado de lá
    de_fora = {v["s"] for v in troco.values() if not v["pt"] and v["s"] and troco[v["s"]]["pt"]}
    # Fora de Portugal ficam só os rios grandes, para se ver de onde vem a água
    troco = {k: v for k, v in troco.items() if v["pt"] or v["o"] >= 5}
    de_cima = defaultdict(list)
    for k, v in troco.items():
        v["s"] = v["s"] if v["s"] in troco else None
        if v["s"]:
            de_cima[v["s"]].append(k)
    for k in sorted(troco, key=lambda k: troco[k]["o"], reverse=True):
        j = k
        while (j := troco[j]["s"]) and troco[j]["o"] < troco[k]["o"]:
            troco[j]["o"] = troco[k]["o"]
    rios, fim = [], {}
    for k in troco:
        if len(de_cima[k]) == 1 and troco[de_cima[k][0]]["o"] == troco[k]["o"]:
            continue  # continua o de cima
        c, j = list(troco[k]["c"]), k
        while troco[j]["s"] and len(de_cima[troco[j]["s"]]) == 1 and troco[troco[j]["s"]]["o"] == troco[k]["o"]:
            j = troco[j]["s"]
            c += troco[j]["c"][1:]
        fim[k] = j
        rios.append({"k": k, "e": k in de_fora, "c": c, "s": troco[j]["s"], "o": troco[k]["o"]})
    ind = {r["k"]: i for i, r in enumerate(rios)}
    for r in rios:
        r["s"] = ind[r["s"]] if r["s"] is not None else -1
        r["g"] = LineString(r["c"])
        r["km"] = r["g"].length / 1000
        r["pt"] = terra.distance(r["g"].interpolate(0.5, normalized=True)) < 400
    cima = defaultdict(list)
    for i, r in enumerate(rios):
        if r["s"] >= 0:
            cima[r["s"]].append(i)

    def ordem_da_agua():
        grau = {i: len(cima[i]) for i in range(len(rios))}
        fila = [i for i, g in grau.items() if not g]
        while fila:
            i = fila.pop()
            yield i
            s = rios[i]["s"]
            if s >= 0:
                grau[s] -= 1
                if not grau[s]:
                    fila.append(s)

    seq = list(ordem_da_agua())
    assert len(seq) == len(rios)
    for i in seq:
        rios[i]["acima"] = rios[i]["km"] + max((rios[j]["acima"] for j in cima[i]), default=0)
        rios[i]["tudo"] = rios[i]["km"] + sum(rios[j]["tudo"] for j in cima[i])
    for i in reversed(seq):
        rios[i]["foz"] = rios[i]["km"] + (rios[rios[i]["s"]]["foz"] if rios[i]["s"] >= 0 else 0)

    # 2. Os nomes: os das massas de água (a mesma rede) e, onde faltam, os da classificação decimal (desenhada mais por alto)
    pre, est = "geoapapgbh.geoapapgbhdata.", "geoapapgbh.geoapapgbhdata.WISE_SurfaceWaterBody."
    massas = camada(pasta, "estado", "PGRH/3_PGRH_3_Status_Objectives", 22)
    dec = camada(pasta, "decimal", "Atlas/Atlas_Agua", 6, "objectid,designacao,tipo,length,abackm2", 300)
    w = [(shape(x["geometry"]), limpar(x["properties"][pre + "WISE_SurfaceWaterBodyLine_PT.nametext"])) for x in massas]
    d = [(shape(x["geometry"]), limpar(x["properties"]["designacao"])) for x in dec if x["properties"]["tipo"] in ("Principal", "Afluente")]
    aw, ad = shapely.STRtree([g for g, _ in w]), shapely.STRtree([g for g, _ in d])
    for r in rios:
        pts = [r["g"].interpolate(q, normalized=True) for q in (0.15, 0.5, 0.85)]
        r["n"] = None
        for arv, l, raio in ((aw, w, 70), (ad, d, 650)):
            m = [(sum(l[j][0].distance(p) for p in pts) / 3 / (1.6 if r["o"] >= 6 and l[j][1] and l[j][1].startswith("Rio") else 1), l[j][1]) for j in arv.query(r["g"].buffer(raio)) if l[j][1]]
            m = [x for x in m if x[0] < raio]
            if m:
                r["n"] = min(m)[1]
                break
    # Junto a uma foz, o nome apanhado pode ser o do afluente: a rede que está para cima não cabe na bacia dele
    area = defaultdict(float)
    for x in dec:
        q = x["properties"]
        if q["tipo"] in ("Principal", "Afluente") and limpar(q["designacao"]):
            area[limpar(q["designacao"])] = max(area[limpar(q["designacao"])], q["abackm2"] or 0)
    for r in rios:
        if r["n"] and area.get(r["n"]) and r["tudo"] > 0.6 * area[r["n"]] + 15:
            r["n"] = None
    # Entre dois troços com o mesmo nome, o rio é o mesmo: numa albufeira falta o nome, e junto a uma foz apanha-se o do afluente
    for n in sorted({r["n"] for r in rios if r["n"]}, key=lambda n: -max(r["acima"] for r in rios if r["n"] == n)):
        for i in [i for i, r in enumerate(rios) if r["n"] == n]:
            meio, j = [], rios[i]["s"]
            while j >= 0 and rios[j]["n"] != n and len(meio) < (60 if n.startswith("Rio ") else 5):
                meio.append(j)
                j = rios[j]["s"]
            if j >= 0 and rios[j]["n"] == n:
                for q in meio:
                    rios[q]["n"] = n
    # E um troço sem nome depois de um rio com nome continua a ser esse rio, até à confluência com um maior
    for i in seq:
        r = rios[i]
        if not r["n"] and cima[i]:
            j = max(cima[i], key=lambda q: (rios[q]["o"], rios[q]["acima"]))
            r["n"] = rios[j]["n"] if r["o"] >= 4 or r["s"] < 0 else None

    # 3. As altitudes, sempre a descer
    for r in rios:
        r["l"] = list(r["g"].simplify(110 if r["o"] < 6 else 70).coords)
    z = alturas(t, np.array([p for r in rios for p in r["l"]]))
    n = 0
    for r in rios:
        r["z"] = z[n:n + len(r["l"])]
        n += len(r["l"])
    for i in seq:
        r = rios[i]
        topo = min((rios[j]["z"][-1] for j in cima[i]), default=1e9)
        r["z"] = np.minimum(np.minimum.accumulate(r["z"]), topo)

    # 4. As bacias
    bac = defaultdict(list)
    for x in camada(pasta, "bacias", "Atlas/Atlas_Agua", 8, passo=5):
        bac[x["properties"]["nome"].replace(" e Ribeiras Costeiras", "").replace("Ancora", "Âncora")].append((shape(x["geometry"]).buffer(0), x["properties"]["areakm2"]))
    bacias = {k: {"g": unary_union([g for g, _ in v]), "km2": sum(a for _, a in v)} for k, v in bac.items()}
    for v in bacias.values():
        shapely.prepare(v["g"])
    voto: dict[int, Counter] = defaultdict(Counter)
    for i in reversed(seq):
        r = rios[i]
        r["a"] = rios[r["s"]]["a"] if r["s"] >= 0 else i  # a árvore: o troço da foz
        if r["pt"]:
            p = r["g"].interpolate(0.5, normalized=True)
            voto[r["a"]][next((k for k, v in bacias.items() if v["g"].contains(p)), "")] += r["km"]
    for r in rios:
        r["b"] = next((k for k, _ in voto[r["a"]].most_common() if k), None)
    print(len(rios), "troços,", sum(len(r["l"]) for r in rios), "pontos; com nome:", round(sum(r["km"] for r in rios if r["n"]) / sum(r["km"] for r in rios), 2))

    # 5. Os concelhos por onde cada troço passa, pela ordem da água
    arv = shapely.STRtree([g for _, _, g in conc])
    for r in rios:
        r["cc"] = []
        for q in np.arange(0, r["g"].length + 1, 400):
            p = r["g"].interpolate(q)
            k = arv.query(p, predicate="within")
            if len(k) and (not r["cc"] or r["cc"][-1] != int(k[0])):
                r["cc"].append(int(k[0]))

    # 6. Os rios maiores, da nascente à foz
    feitos, lista = set(), []
    for i in reversed(seq):
        r = rios[i]
        if not r["n"] or i in feitos or r["s"] >= 0 and rios[r["s"]]["n"] == r["n"]:
            continue
        linha, j = [i], i
        while cima[j]:
            # Para cima do último troço com o nome, só se segue uma linha de água sem nome
            mesmo = [q for q in cima[j] if rios[q]["n"] == r["n"]] or [q for q in cima[j] if not rios[q]["n"]]
            if not mesmo:
                break
            j = max(mesmo, key=lambda q: rios[q]["acima"])
            linha.append(j)
        feitos |= {q for q in linha if rios[q]["n"] == r["n"]}
        linha = linha[::-1]
        pts, zz = [], []
        for q in linha:
            pts += rios[q]["l"][1:] if pts else rios[q]["l"]
            zz += list(rios[q]["z"][1:] if zz else rios[q]["z"])
        km = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.array(pts), axis=0).T))]) / 1000
        perto = (shapely.distance(terra, shapely.points(pts)) < 400) | ((np.array(zz) <= 1) & (shapely.distance(terra, shapely.points(pts)) < 9000))
        # Onde entra em Portugal, ou na fronteira (uma volta de poucos quilómetros por fora não conta)
        ini = len(perto) - 1
        for q in range(len(perto) - 1, -1, -1):
            if perto[q]:
                ini = q
            elif km[ini] - km[q] > 5:
                break
        dentro = float(km[-1] - km[ini])
        if dentro < 34 or not perto.any():
            continue
        cc = []
        for q in linha:
            for c in rios[q]["cc"]:
                if c not in cc:
                    cc.append(c)
        lista.append({"n": r["n"], "b": r["b"], "km": round(dentro), "z": int(round(zz[ini])), "zf": int(round(zz[-1])), "fora": bool(ini > 3 or rios[linha[0]]["e"] or any(not rios[q]["pt"] for q in cima[linha[0]])), "para": rios[r["s"]]["n"] if r["s"] >= 0 else None, "area": round(area.get(r["n"], 0)) or None,
                      "cc": [conc[c][0] for c in cc], "troco": i, "perfil": perfil(km[ini:] - km[ini], np.array(zz[ini:]))})
    lista.sort(key=lambda x: -x["km"])
    escrever(rios, conc, bacias, lista, massas, pasta, terra)


def polilinha(v: list[int]) -> str:
    """Inteiros em texto, à maneira das polilinhas: cada um em zigue-zague, cinco bits por letra (lib/rios.ts lê-os)."""
    s = ""
    for n in v:
        n = ~(n << 1) if n < 0 else n << 1
        while n >= 0x20:
            s += chr((0x20 | (n & 0x1F)) + 63)
            n >>= 5
        s += chr(n + 63)
    return s.replace("\\", "!")  # a barra ocupava o dobro em JSON; o ! não aparece de outra maneira


def pontos(l, z=None, passo=50) -> str:
    """As coordenadas em passos de 50 metros, cada ponto pela diferença para o anterior; e a altitude, se houver."""
    v, a = [], (0, 0, 0)
    for i, (x, y) in enumerate(l):
        b = (round(x / passo), round(-y / passo), round(float(z[i])) if z is not None else 0)
        if i and b[:2] == a[:2]:
            continue
        v += [b[0] - a[0], b[1] - a[1]] + ([b[2] - a[2]] if z is not None else [])
        a = b
    return polilinha(v)


def escrever(rios, conc, bacias, lista, massas, pasta, terra) -> None:
    hoje = datetime.now(timezone.utc).date().isoformat()
    nomes = [n for n, _ in Counter(r["n"] for r in rios if r["n"]).most_common()]
    ordem = sorted((k for k in bacias), key=lambda k: -bacias[k]["km2"])
    gravar(DADOS / "rios" / "rede.json", {
        "nomes": nomes, "bacias": ordem, "concelhos": [c for c, _, _ in conc],
        # Cada troço: o seguinte (-1 é o mar), a ordem, o nome, a bacia, se é de Portugal, os concelhos por onde passa e a linha
        "t": [[r["s"], r["o"], nomes.index(r["n"]) if r["n"] else -1, ordem.index(r["b"]) if r["b"] else -1, int(bool(r["pt"])), r["cc"], pontos(r["l"], r["z"])] for r in rios],
    })
    lista = [x for x in lista if x["b"]]
    km = defaultdict(float)
    for r in rios:
        if r["pt"]:
            km[r["b"]] += r["km"]
    # A área inteira das bacias que também são espanholas: a da classificação decimal, na foz
    inteira = {"Tejo": 80149, "Douro": 98370, "Guadiana": 66889, "Minho": 16655, "Lima": 2370}
    gravar(DADOS / "rios" / "rios.json", {
        "atualizado": hoje, "km": round(sum(km.values())), "rios": lista,
        "bacias": [{"n": k, "km2": round(bacias[k]["km2"]), "total": inteira.get(k), "km": round(km[k]), "d": caminho(bacias[k]["g"], 400, 1, 3e6), "caixa": [round(v / 1000, 1) for v in (bacias[k]["g"].bounds[0], -bacias[k]["g"].bounds[3], bacias[k]["g"].bounds[2], -bacias[k]["g"].bounds[1])]} for k in ordem],
        "contorno": caminho(terra, 500, 1, 4e6),
    })

    juntos: dict[str, dict] = {}
    for x in camada(pasta, "lagos", "PGRH/1_PGRH_3_RBD_WB_PA", 3, passo=20):
        n = re.sub(r"\s*\(.*$", "", x["properties"]["nametext"]).strip()
        n = {"Albufeira de Monte Fidalgo": "Albufeira de Cedillo", "Albufeira Marechal Carmona - Idanha": "Albufeira da Idanha", "Albufeira de Marateca - Santa Águeda": "Albufeira da Marateca", "Albufeira Vilar - Tabuaço": "Albufeira do Vilar",
             "Albufeira Trigo de Morais - Vale do Gaio": "Albufeira do Vale do Gaio", "Albufeira de Pedrogão": "Albufeira de Pedrógão", "Albufeira Monte da Rocha": "Albufeira do Monte da Rocha"}.get(n, n)
        g = shape(x["geometry"]).buffer(0)
        juntos[n] = {"g": juntos[n]["g"].union(g) if n in juntos else g, "t": "albufeira"}
    for x in camada(pasta, "lagoas", "SNIAmb/Lagoas_Lagos_AguasPublicas", 0, passo=10):
        n = {"Lagoa Óbidos": "Lagoa de Óbidos", "Poça Vau": "Poça do Vau", "Lagoa (Mira)": "Lagoa de Mira"}.get(x["properties"]["nome"], x["properties"]["nome"])
        juntos[n] = {"g": shape(x["geometry"]).buffer(0), "t": "lagoa"}
    for n, a in juntos.items():
        a["b"] = next((k for k in ordem if bacias[k]["g"].buffer(3000).contains(a["g"].centroid)), None)
    aguas = [{"id": slug(n), "n": n, "t": a["t"], "b": a["b"], "km2": round(a["g"].area / 1e6, 2), "x": round(a["g"].centroid.x / 1000, 1), "y": round(-a["g"].centroid.y / 1000, 1), "d": caminho(a["g"], 110 if a["g"].area > 4e6 else 30, 2, 1e5 if a["g"].area > 4e6 else 0),
              "caixa": [round(v / 1000, 2) for v in (a["g"].bounds[0], -a["g"].bounds[3], a["g"].bounds[2], -a["g"].bounds[1])]} for n, a in juntos.items() if a["t"] == "lagoa" or a["g"].area > 3e6]
    pre = "geoapapgbh.geoapapgbhdata.WISE_SurfaceWaterBody."
    est = []
    for x in massas:
        p, g = x["properties"], shape(x["geometry"])
        l = [q for h in (g.geoms if g.geom_type != "LineString" else [g]) for q in h.simplify(250).coords] if g.geom_type == "LineString" or len(g.geoms) == 1 else None
        partes = [list(h.simplify(250).coords) for h in (g.geoms if g.geom_type != "LineString" else [g])] if l is None else [l]
        m = g.interpolate(0.5, normalized=True)
        b = min(range(len(ordem)), key=lambda i: bacias[ordem[i]]["g"].distance(m))
        ec = p[pre + "swecologicalstatusorpotentvalue"]
        est.append([int(ec) if str(ec) in "12345" else 0, b, round(g.length / 1000, 1), re.sub(r"\s*\(.*$", "", p["geoapapgbh.geoapapgbhdata.WISE_SurfaceWaterBodyLine_PT.nametext"]).strip(), [pontos(q) for q in partes]])
    gravar(DADOS / "rios" / "aguas.json", sorted(aguas, key=lambda a: -a["km2"]))
    gravar(DADOS / "rios" / "estado.json", {"anos": "2014 a 2019", "massas": est})
    print(Counter(e[0] for e in est), len(aguas), [(a["n"], a["km2"]) for a in sorted(aguas, key=lambda a: -a["km2"])[:12]])


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--pasta", type=Path, required=True)
    main(p.parse_args().pasta)
