"""Os dados da página /historia: os imóveis classificados, o rendimento por habitante desde 1530, as etapas do território e o contorno do mundo.
Corre sozinho no GitHub no primeiro domingo de cada mês (.github/workflows/mapas.yml), por causa dos imóveis que se vão classificando.

    python3 web/scripts/preparar-historia.py --pasta /tmp/historia --terreno /tmp/fontes      (precisa de shapely, numpy, rasterio, pyproj e openpyxl)

Fontes:
- Imóveis classificados (Património Cultural, I.P., no Sistema Nacional de Informação Territorial da Direção-Geral do Território)
- Maddison Project Database 2023 (Universidade de Groningen, CC BY 4.0): PIB por habitante em dólares internacionais de 2011
- Voyages: The Trans-Atlantic Slave Trade Database, estimativas (slavevoyages.org)
- Rios: data/rios (Agência Portuguesa do Ambiente); concelhos: CAOP 2025, ver terreno.py; terras: Natural Earth 1:110 milhões (domínio público)

Sai: data/historia/{monumentos,historia,mundo}.json.
"""
from __future__ import annotations

import argparse
import json
import re
import urllib.parse
from collections import Counter
from pathlib import Path

import numpy as np
import openpyxl
import shapely
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree

from terreno import DADOS, Terreno, baixar, bonito, caminho, gravar

WFS = "https://servicos.dgterritorio.pt/SDISNITWFSSRUP_IC_PT1/WFService.aspx?service=WFS&version=2.0.0&request=GetFeature&typeNames="
CAMADAS = {"loc.xml": "gmgml:Imóveis_Classificados_Localizados", "zp.xml": "gmgml:Imóveis_Classificados_com_Zona_de_Proteção"}
MADDISON = "https://dataverse.nl/api/access/datafile/421302"
ATLAS = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json"
VIAGENS = "https://legacy.slavevoyages.org/assessment/estimates"
# Pela ordem em que se experimentam: o tipo e as palavras que o denunciam no nome
TIPOS = [("pre", r"\bANTAS?\b|DÓLMEN|DOLMEN|DÓLMENES|MAMOA|MENIR|MENHIR|CROMELEQUE|\bORCAS?\b|GRAVURA|ABRIGO|PINTURAS? RUPESTRE|MEGAL|RUPESTRE|TUMULUS|THOLOS|CALCOL|NEOL|PALEOL"), ("castro", r"\bCASTROS?\b|CIT[ÂA]NIA|POVOADO|CIVIDADE|CRASTO|PROTO-?HIST|IDADE DO (?:BRONZE|FERRO)"),
         ("romano", r"\bROMAN[OA]S?\b(?! PONT)|\bVILLA\b|MILIÁRI|TERMAS|LUSITANO-ROM"), ("pelourinho", r"PELOURINHO|PICOTA"), ("mosteiro", r"MOSTEIRO|CONVENTO|CARTUXA|COLÉGIO D"), ("igreja", r"IGREJA|CAPELA|ERMIDA|\bSÉ\b|SANTUÁRIO|MATRIZ|BASÍLICA|MISERICÓRDIA|CRUZEIRO|SINAGOGA|PASSOS|ALMINHAS|CALVÁRIO|VIA[- ]SACRA|ORATÓRIO"),
         ("castelo", r"CASTELO|\bTORRE\b|\bTORRES\b(?! VEDRAS| NOVAS)|MURALHA|\bFORTES?\b|FORTALEZA|FORTIFICA|ATALAIA|BATERIA|REDUTO|BALUARTE|CASTELEJO|\bCERCA\b|PRAÇA[- ]FORTE"), ("agua", r"\bPONTES?\b|AQUEDUTO|CHAFARIZ|\bFONTES?\b|FONTANÁRIO|BARRAGEM|MOINHO|AZENHA|FAROL"), ("casa", r"PALÁCIO|\bPAÇOS?\b|SOLAR|QUINTA|\bCASAS?\b|PALACETE|EDIFÍCIO|PRÉDIO|JARDIM|CHALET|VIVENDA")]
CLASSES = {"MN": "n", "IIP": "i", "MIP": "i", "SIP": "i", "CIP": "i", "ZEP ": "i", "VC": "m", "MIM": "m", "SIM": "m", "CIM": "m"}
PAISES = ["PRT", "GBR", "ESP", "FRA", "ITA", "NLD", "BRA"]


def titulo(s: str) -> str:
    """Do nome em maiúsculas para o nome como se escreve, com as palavras pequenas em minúsculas."""
    s = bonito(s) if sum(c.isupper() for c in s) > sum(c.islower() for c in s) else s
    s = re.sub(r"(?<=[\w,)] )(Por|Que|O|A|Os|As|Ou|Em|No|Na|Nos|Nas|Com|Sem|Ao|Aos|À|Às|Também|Conhecid[oa]s?|Denominad[oa]s?|Designad[oa]s?|Envolvente|Envolve|Junto|Entre|Sobre|Seu|Sua|Respectiv[oa]s?|Respetiv[oa]s?|Meio|Urbano|Área|Incluindo|Compreendendo|Onde|Antig[oa]|Tod[oa]s?|Seus|Suas|Pel[oa]s?|Num[a]?|Para)\b", lambda m: m[0].lower(), s)
    return s[0].upper() + s[1:]


def monumentos(pasta: Path, conc: list) -> list:
    arv, vistos = STRtree([c[2] for c in conc]), {}
    for f, camada in CAMADAS.items():
        s = baixar(WFS + urllib.parse.quote(camada, safe=":"), pasta / f).read_text(encoding="utf-8")
        for x in s.split("<gml:featureMember>")[1:]:
            v = {k: (m[1].strip() if (m := re.search(rf"<gmgml:{k}>([^<]*)", x)) else "") for k in ("DESIGNACAO", "CLASSIFICACAO", "MUNICIPIOS", "SERV_DATA", "ESTADO")}
            c = [tuple(map(float, p.split()[:2])) for p in re.findall(r"<gml:pos>([^<]+)", x)]
            for l in re.findall(r"<gml:posList[^>]*>([^<]+)", x):
                n = list(map(float, l.split())); c += list(zip(n[::2], n[1::2]))
            if not c or not v["DESIGNACAO"] or v["CLASSIFICACAO"] not in CLASSES or v["DESIGNACAO"].startswith("ZEP"):
                continue
            a = np.array(c); X, Y = (a.min(axis=0) + a.max(axis=0)) / 2
            i = arv.query_nearest(Point(X, Y), max_distance=4000)
            if not len(i):
                continue
            nome = re.sub(r"\s+", " ", v["DESIGNACAO"].replace("&quot;", '"').replace("&amp;", "e")).strip(' "')
            chave = (re.sub(r"\W", "", nome.lower())[:40], conc[i[0]][0])
            if chave in vistos:
                continue
            # Manda a primeira palavra («Casa da Torre» é uma casa); se não disser nada, o resto do nome
            tipo = next((t for t, r in TIPOS if re.match(rf"(?:{r})", nome.upper())), None) or next((t for t, r in TIPOS if re.search(r, nome.upper())), "outro")
            vistos[chave] = [titulo(nome), round(X / 1000, 1), round(-Y / 1000, 1), conc[i[0]][0], tipo, CLASSES[v["CLASSIFICACAO"]], int(v["SERV_DATA"][:4]) if v["SERV_DATA"][:4].isdigit() else None]
    return sorted(vistos.values(), key=lambda m: ("nim".index(m[5]), m[0]))


def riqueza(pasta: Path) -> dict:
    ws = openpyxl.load_workbook(baixar(MADDISON, pasta / "mpd.xlsx"), read_only=True)["Full data"]
    d: dict[str, dict[int, int]] = {p: {} for p in PAISES}
    for r in ws.iter_rows(values_only=True):
        if r[0] in d and isinstance(r[3], (int, float)) and r[3] >= 1500 and r[4]:
            d[r[0]][int(r[3])] = round(r[4])
    return {p: [[a, v[a]] for a in sorted(v)] for p, v in d.items()}


def trafico(pasta: Path) -> list:
    t = re.sub(r"[\s|]+", "|", re.sub(r"<[^>]+>", "|", baixar(VIAGENS, pasta / "sv.html").read_text(encoding="utf-8", errors="replace")))
    n = lambda s: int(s.replace(",", ""))  # noqa: E731
    l = [[int(m[1]), n(m[3]), n(m[4])] for m in re.finditer(r"\|(\d{4})-(\d{4})\|[\d,]+\|([\d,]+)(?:\|[\d,]+){5}\|([\d,]+)", t)]
    assert len(l) == 15 and sum(x[1] for x in l) > 5_700_000, l
    return l


def etapas(conc: list, pais) -> list:
    """O continente partido pelos rios que foram fronteira: cada pedaço é uma região que entrou de uma vez no reino, com a forma dos concelhos de hoje."""
    por = {c[0]: c[2] for c in conc}
    norte, centro, alto, baixo, alg, coa = [], [], [], [], [], []
    d = lambda c: int(c[:2])  # noqa: E731
    peninsula = {"1502", "1503", "1504", "1506", "1507", "1508", "1510", "1511", "1512"}
    for c, g in por.items():
        y = g.representative_point().y
        if c in {"0902", "0904", "0911"}:  # Almeida, Figueira de Castelo Rodrigo e Sabugal: as terras de Riba-Côa
            coa.append(g)
        elif d(c) == 8:
            alg.append(g)
        elif d(c) in (1, 3, 4, 9, 13, 16, 17, 18) or d(c) == 6 and y > 45000:
            norte.append(g)
        elif d(c) in (5, 6, 10, 11) or c in peninsula or d(c) == 14 and y > -58000:
            centro.append(g)
        elif d(c) in (7, 12, 14, 15):
            alto.append(g)
        else:
            baixo.append(g)
    return [caminho(unary_union(l).buffer(30), 500, 1, 3e5) for l in (norte, centro, alto, baixo, alg, coa)]


def mundo(pasta: Path) -> list:
    topo = json.loads(baixar(ATLAS, pasta / "land-110m.json").read_text(encoding="utf-8"))
    e, t = topo["transform"]["scale"], topo["transform"]["translate"]
    arcos = [np.cumsum(np.array(a), axis=0) * e + t for a in topo["arcs"]]
    out = []
    for g in topo["objects"]["land"]["geometries"]:
        for pol in [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]:
            a = np.concatenate([arcos[i] if i >= 0 else arcos[~i][::-1] for i in pol[0]])
            if len(a) < 5 or a[:, 1].max() < -60:
                continue
            l = LineString(a).simplify(0.25)
            out.append([round(float(v), 1) for p in l.coords[:-1] for v in p])
    return out


def main(pasta: Path, terreno: Path) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    conc = [c for c in Terreno(terreno, altitudes=False).concelhos() if int(c[0][:2]) <= 18]
    pais = unary_union([c[2] for c in conc]).buffer(0)
    m = monumentos(pasta, conc)
    print(len(m), Counter(x[4] for x in m), Counter(x[5] for x in m)); print([x[0] for x in m if x[4] == "outro"][:60])
    gravar(DADOS / "historia" / "monumentos.json", m)
    r = riqueza(pasta)
    print({k: (len(v), v[0], v[-1]) for k, v in r.items()})
    gravar(DADOS / "historia" / "historia.json", {"riqueza": r, "trafico": trafico(pasta), "etapas": etapas(conc, pais), "contorno": caminho(pais, 420, 1, 4e5)})
    gravar(DADOS / "historia" / "mundo.json", mundo(pasta))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--pasta", type=Path, required=True)
    p.add_argument("--terreno", type=Path, required=True)
    a = p.parse_args()
    main(a.pasta, a.terreno)
