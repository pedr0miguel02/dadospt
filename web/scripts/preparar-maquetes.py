"""As maquetes 3D dos edifícios da União Europeia (página /edificios-da-uniao).

Corre-se à mão, uma vez, numa pasta com os ficheiros já descarregados:

    python web/scripts/preparar-maquetes.py PASTA

Fontes (todas oficiais e de uso livre):
- Bruxelas: UrbIS 3D, folha 04000, e fotografia aérea (Paradigm, CC0): PASTA/bruxelas.gpkg e PASTA/o-{berlaymont,europa,spaak}.jpg
- Frankfurt: modelo LoD2 e fotografia aérea DOP20 (HVBG Hessen, Datenlizenz Deutschland Zero 2.0): PASTA/frankfurt/*.zip e PASTA/o-bce.jpg
- Estrasburgo: Maquette 3D 2022 (Ville et Eurométropole de Strasbourg, Licence Ouverte 2.0): PASTA/estrasburgo/2B705985.obj, .mtl e imagens
- Luxemburgo: edifícios 3D 2023 (Administration du cadastre et de la topographie, CC0): PASTA/luxemburgo.gml e PASTA/luxemburgo/*.jpg

As formas e as medidas são as dos modelos. O Louise Weiss, o Tribunal e o BEI trazem fotografias das fachadas; nos outros quatro as fachadas
são desenhadas (maquetes-ladrilhos.html) e só o telhado é fotografia aérea.

Saídas: web/public/maquetes/<edifício>.bin e as imagens, e web/lib/maquetes.json. No .bin, 14 bytes por canto: a posição (3 inteiros de
16 bits vezes a escala, em metros), a normal (3 de 8 bits e um de enchimento) e o ponto da imagem (2 de 16 bits).
Os recortes (<edifício>-recorte.webp) são tirados depois, do próprio desenhador do site (web/lib/maquete.ts), todos à mesma escala:
metros=110, el=9, a vista de web/lib/edificios.ts e sem sombra no chão, a 2 píxeis por metro.
Precisa de numpy, mapbox_earcut, pyogrio, geopandas, lxml, opencv, rectpack, Pillow e Playwright.
"""
import base64
import io
import json
import re
import sys
import zipfile
from collections import deque
from pathlib import Path

import cv2
import mapbox_earcut as ec
import numpy as np
from PIL import Image

PASTA = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
WEB = Path(__file__).resolve().parents[1]
SAIDA = WEB / "public" / "maquetes"
Image.MAX_IMAGE_PIXELS = None

# Identificadores de cada edifício nos modelos
BRUXELAS = {"berlaymont": 614679, "europa": 509019, "spaak": 507519}
FRANKFURT = {"DEHE0620000222gG": "vidro", "DEHE06200001dxCJ": "mercado"}
LUXEMBURGO = {"ACT_ca2286ea": "bei", "ACT_5ccb65e0": "tribunal", "ACT_3c7cacc7": "tribunal", "ACT_1e158525": "tribunal"}
# Metros que cada ladrilho de fachada ocupa (largura, altura)
LADRILHOS = {"lamelas": (12, 14.8), "painel": (7.2, 7.4), "madeira": (21.6, 21.6), "pedra": (9.6, 14.4), "vidrofaixa": (14.4, 14.4), "vidro": (10.8, 14.4), "mercado": (12, 12), "metal": (4, 4)}


# ---- Geometria ----
def normal(a):
    n = np.zeros(3)
    for p, q in zip(a[:-1], a[1:]):
        n += [(p[1] - q[1]) * (p[2] + q[2]), (p[2] - q[2]) * (p[0] + q[0]), (p[0] - q[0]) * (p[1] + q[1])]
    return n


def triangulos(aneis, pontos=None):
    """Um polígono plano (contorno e buracos) em triângulos; com `pontos`, também os pontos da imagem."""
    n = normal(aneis[0] - aneis[0].mean(0))
    if np.linalg.norm(n) < 1e-6:
        return None
    eixos = [i for i in range(3) if i != int(np.argmax(abs(n)))]
    v = np.vstack([r[:-1] for r in aneis])
    t = ec.triangulate_float64((v[:, eixos] - v[:, eixos].mean(0)).astype(np.float64), np.cumsum([len(r) - 1 for r in aneis]).astype(np.uint32)).reshape(-1, 3)
    return v[t] if pontos is None else (v[t], np.vstack([u[:-1] for u in pontos])[t])


def corridas(paredes):
    """A distância já andada ao longo da fachada, para o desenho continuar de uma parede para a seguinte."""
    chave = lambda p: (round(p[0] * 5), round(p[1] * 5))
    comeca, andou, antes, seguem = {}, [None] * len(paredes), [0] * len(paredes), [[] for _ in paredes]
    for i, w in enumerate(paredes):
        comeca.setdefault(chave(w["de"]), []).append(i)
    for i, w in enumerate(paredes):
        for j in comeca.get(chave(w["ate"]), []):
            if j != i and w["n"][:2] @ paredes[j]["n"][:2] > 0.75:
                seguem[i].append(j)
                antes[j] += 1
    fila = deque(i for i in range(len(paredes)) if not antes[i])
    for i in fila:
        andou[i] = 0.0
    while True:
        while fila:
            i = fila.popleft()
            for j in seguem[i]:
                if andou[j] is None:
                    andou[j] = andou[i] + paredes[i]["w"]
                    fila.append(j)
        resto = next((i for i in range(len(paredes)) if andou[i] is None), None)
        if resto is None:
            return andou
        andou[resto] = 0.0
        fila.append(resto)


def suaves(t, graus):
    """Uma normal por canto: a média das faces vizinhas que fazem com esta um ângulo pequeno."""
    n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    u, k, vizinhas, limite, r = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9), np.round(t * 20).astype(int), {}, np.cos(np.radians(graus)), np.zeros_like(t)
    for i in range(len(t)):
        for j in range(3):
            vizinhas.setdefault(tuple(k[i, j]), []).append(i)
    for i in range(len(t)):
        for j in range(3):
            s = sum(n[q] for q in vizinhas[tuple(k[i, j])] if u[q] @ u[i] > limite)
            r[i, j] = s / max(np.linalg.norm(s), 1e-9)
    return r


def grava(nome, grupos, graus=38):
    x = np.concatenate([p for p, _ in grupos.values()])
    escala, n, corpo, lista, i = np.abs(x).max() / 32000, suaves(x, graus), b"", [], 0
    for k, (p, u) in grupos.items():
        v = (u / np.array(LADRILHOS[k]) if k in LADRILHOS else u).reshape(-1, 2)
        maior = max(1.0, np.abs(v).max())
        a = np.zeros(len(p) * 3, dtype=[("p", "<i2", 3), ("n", "i1", 3), ("z", "i1"), ("u", "<i2", 2)])
        a["p"], a["n"], a["u"] = np.round(p.reshape(-1, 3) / escala), np.round(n[i : i + len(p)].reshape(-1, 3) * 127), np.round(v / maior * 32767)
        corpo += a.tobytes()
        lista.append({"imagem": k, "n": len(p) * 3, "uv": maior / 32767, "repete": k in LADRILHOS})
        i += len(p)
    (SAIDA / f"{nome}.bin").write_bytes(corpo)
    medidas = x.reshape(-1, 3).max(0) - x.reshape(-1, 3).min(0)
    print(nome, len(corpo) // 1024, "KB", medidas.round(1))
    return {"escala": escala, "grupos": lista, "medidas": [round(float(v), 1) for v in medidas]}


# ---- Os que têm fachadas desenhadas ----
def berlaymont(n, w, h, c):
    longe = np.hypot(c[0], c[1])
    return "metal" if h < 7 else "painel" if 14 < w < 24 and h > 25 and longe > 55 and n[:2] @ c[:2] > 0.8 * longe else "lamelas"


ESTILOS = {
    "berlaymont": berlaymont,
    "europa": lambda n, w, h, c: "metal" if h < 4 else "madeira" if (n[1] > 0.55 or n[0] > 0.55) and h > 25 else "pedra",
    "spaak": lambda n, w, h, c: "metal" if h < 3 else "vidrofaixa",
}


def desenhado(nome, partes, telhado=None, rumo=0.0):
    """`partes`: (estilo ou regra, polígonos). As faces deitadas levam a fotografia aérea, ou o ladrilho `telhado` alinhado pelo `rumo`
    (graus); as de pé, um ladrilho."""
    eixo = np.array([[np.cos(np.radians(rumo)), np.sin(np.radians(rumo))], [-np.sin(np.radians(rumo)), np.cos(np.radians(rumo))]])
    todos = np.vstack([r[0] for _, ps in partes for r in ps])
    a, b, grupos = todos.min(0), todos.max(0), {}
    origem, caixa = np.array([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]]), [a[0] - 4, a[1] - 4, b[0] + 4, b[1] + 4]
    juntar = lambda k, t, uv: [l.append(v) for l, v in zip(grupos.setdefault(k, ([], [])), (t - origem, uv))]
    for estilo, ps in partes:
        centro, paredes = np.vstack([r[0] for r in ps]).mean(0), []
        for r in ps:
            t = triangulos(r)
            if t is None or not len(t):
                continue
            c, n = r[0], normal(r[0] - r[0].mean(0))
            n /= np.linalg.norm(n)
            if abs(n[2]) > 0.35:
                if n[2] > 0 or c[:, 2].mean() >= a[2] + 3:
                    juntar(telhado, t, t[..., :2] @ eixo.T) if telhado else juntar("telhado", t, np.stack([(t[..., 0] - caixa[0]) / (caixa[2] - caixa[0]), (t[..., 1] - caixa[1]) / (caixa[3] - caixa[1])], -1))
                continue
            d = np.array([-n[1], n[0]]) / np.hypot(n[0], n[1])
            u = c[:, :2] @ d
            w, h = np.ptp(u), np.ptp(c[:, 2])
            paredes.append({"n": n, "t": t, "d": d, "u": u.min(), "w": w, "de": c[u.argmin(), :2], "ate": c[u.argmax(), :2], "k": estilo(n, w, h, c.mean(0) - centro) if callable(estilo) else estilo})
        for w, andou in zip(paredes, corridas(paredes)):
            juntar(w["k"], w["t"], np.stack([w["t"][..., :2] @ w["d"] - w["u"] + andou, w["t"][..., 2] - a[2]], -1))
    return grava(nome, {k: (np.concatenate(p), np.concatenate(u)) for k, (p, u) in grupos.items()})


def de_bruxelas(numero):
    import pyogrio

    d = pyogrio.read_dataframe(PASTA / "bruxelas.gpkg", layer="BuildingFaces", where=f"BUSOLID_ID='https://databrussels.be/id/buildingsolid/{numero}'")
    return [[np.array(p.exterior.coords)] + [np.array(i.coords) for i in p.interiors] for g in d.geometry for p in g.geoms]


def de_frankfurt():
    from lxml import etree

    achados = {}
    for f in sorted((PASTA / "frankfurt").glob("*.zip")):
        z = zipfile.ZipFile(f)
        for n in (n for n in z.namelist() if n.lower().endswith((".gml", ".xml"))):
            for _, el in etree.iterparse(z.open(n), events=("end",), huge_tree=True):
                if not isinstance(el.tag, str) or not el.tag.endswith("}cityObjectMember"):
                    continue
                quem = next((v for k, v in el[0].attrib.items() if k.endswith("id")), None)
                if quem in FRANKFURT:
                    achados[quem] = [[np.array(l.text.split(), float).reshape(-1, 3) for l in p.iter("{*}posList")] for p in el.iter("{*}Polygon")]
                el.clear()
    return [(estilo, [p for p in achados[i] if p]) for i, estilo in FRANKFURT.items()]


# ---- Os que têm fachadas fotografadas ----
def do_luxemburgo():
    """Os polígonos de cada edifício e, para cada contorno, a imagem e os pontos dela (no fim do ficheiro)."""
    casas, contornos, bloco, de, imagem = {}, {}, None, None, None
    with open(PASTA / "luxemburgo.gml", encoding="utf-8") as f:
        for l in f:
            if bloco is not None:
                bloco.append(l)
                if "</bldg:Building>" in l:
                    for tipo, s in re.findall(r"<bldg:(RoofSurface|WallSurface|GroundSurface)\b(.*?)</bldg:\1>", "".join(bloco), re.S):
                        for p in re.findall(r"<gml:Polygon\b.*?</gml:Polygon>", s, re.S):
                            r = [(i, np.array(v.split(), float).reshape(-1, 3)) for i, v in re.findall(r'<gml:LinearRing gml:id="([^"]+)".*?<gml:posList[^>]*>([^<]+)<', p, re.S)]
                            if r:
                                casas.setdefault(de, []).append((tipo, r))
                                contornos.update({i: None for i, _ in r})
                    bloco = None
            elif "<bldg:Building " in l:
                de = LUXEMBURGO.get(re.search(r'gml:id="([^"]{12})', l)[1])
                bloco = [l] if de else None
            elif "imageURI" in l:
                imagem = re.search(r">([^<]+)<", l)[1].split("/")[-1]
            elif "textureCoordinates" in l and (m := re.search(r'ring="#([^"]+)">([^<]+)<', l)) and m[1] in contornos:
                contornos[m[1]] = (imagem, np.array(m[2].split(), float).reshape(-1, 2))
    for nome, ps in casas.items():
        v = np.vstack([r[0][1] for _, r in ps])
        a, b, grupos = v.min(0), v.max(0), {}
        for tipo, r in ps:
            if tipo == "GroundSurface":
                continue
            foto = contornos[r[0][0]]
            ok = foto and all(contornos[i] and len(contornos[i][1]) == len(p) for i, p in r)
            t = triangulos([p for _, p in r], [contornos[i][1] if ok else np.zeros((len(p), 2)) for i, p in r])
            if t is not None and ok:
                g = grupos.setdefault(PASTA / "luxemburgo" / foto[0], ([], []))
                g[0].append((t[0] - [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]]).round(2))
                g[1].append(t[1])
        yield nome, {k: (np.concatenate(p), np.concatenate(u)) for k, (p, u) in grupos.items()}


def de_estrasburgo():
    v, vt, grupos, imagem = [], [], {}, None
    materiais = dict(re.findall(r"newmtl (\S+).*?map_Kd (\S+)", (PASTA / "estrasburgo" / "2B705985.mtl").read_text(), re.S))
    for l in open(PASTA / "estrasburgo" / "2B705985.obj"):
        p = l.split()
        if not p:
            continue
        if p[0] == "v":
            v.append([float(x) for x in p[1:4]])
        elif p[0] == "vt":
            vt.append([float(x) for x in p[1:3]])
        elif p[0] == "usemtl":
            imagem = PASTA / "estrasburgo" / materiais[p[1]]
        elif p[0] == "f":
            c = [[int(x) - 1 for x in q.split("/")[:2]] for q in p[1:]]
            for k in range(1, len(c) - 1):
                g = grupos.setdefault(imagem, ([], []))
                g[0].append([v[c[j][0]] for j in (0, k, k + 1)])
                g[1].append([vt[c[j][1]] for j in (0, k, k + 1)])
    todos = np.concatenate([np.array(p) for p, _ in grupos.values()]).reshape(-1, 3)
    a, b = todos.min(0), todos.max(0)
    return {k: (np.array(p) - [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]], np.array(u)) for k, (p, u) in grupos.items()}


def fotografado(nome, grupos, lado=2048):
    """Junta só os pedaços usados das fotografias numa única imagem quadrada."""
    import rectpack

    imagens, pedacos = {k: np.array(Image.open(k).convert("RGB")) for k in grupos}, []
    for k, (p, u) in grupos.items():
        alt, larg = imagens[k].shape[:2]
        u = np.stack([u[..., 0] * larg, (1 - u[..., 1]) * alt], -1)
        pai, visto, juntos = list(range(len(u))), {}, {}

        def raiz(i):
            while pai[i] != i:
                pai[i] = pai[pai[i]]
                i = pai[i]
            return i

        for i in range(len(u)):
            for j in range(3):
                c = tuple(np.round(u[i, j]).astype(int))
                if c in visto:
                    pai[raiz(i)] = raiz(visto[c])
                else:
                    visto[c] = i
        for i in range(len(u)):
            juntos.setdefault(raiz(i), []).append(i)
        for ix in juntos.values():
            q = u[ix].reshape(-1, 2)
            pedacos.append((k, p[ix], u[ix], q.min(0), q.max(0)))
    s = min(1, (lado * lado * 0.93 / sum(np.prod(b - a) for *_, a, b in pedacos)) ** 0.5)
    while True:
        arruma = rectpack.newPacker(rotation=False, sort_algo=rectpack.SORT_LSIDE)
        for i, (*_, a, b) in enumerate(pedacos):
            arruma.add_rect(int(np.ceil((b - a)[0] * s)) + 4, int(np.ceil((b - a)[1] * s)) + 4, i)
        arruma.add_bin(lado, lado)
        arruma.pack()
        if len(arruma.rect_list()) == len(pedacos):
            break
        s *= 0.965
    folha, cheio, ps, us = np.zeros((lado, lado, 3), np.uint8), np.zeros((lado, lado), np.uint8), [], []
    for _, x, y, w, h, i in arruma.rect_list():
        k, p, u, a, b = pedacos[i]
        x0, y0 = max(0, int(a[0]) - 6), max(0, int(a[1]) - 6)
        rec = imagens[k][y0 : int(b[1]) + 7, x0 : int(b[0]) + 7]
        if s < 0.8:
            rec = cv2.GaussianBlur(rec, (0, 0), 0.42 / s)
        t = cv2.warpAffine(rec, np.float32([[s, 0, 2 + (x0 - a[0]) * s], [0, s, 2 + (y0 - a[1]) * s]]), (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        m, q = np.zeros((h, w), np.uint8), (u - a) * s + 2
        for z in q:
            cv2.fillConvexPoly(m, np.round(z).astype(np.int32), 255)
        m = cv2.dilate(m, np.ones((5, 5), np.uint8))
        folha[y : y + h, x : x + w][m > 0] = t[m > 0]
        cheio[y : y + h, x : x + w] |= m
        ps.append(p)
        us.append((q + [x, y]) / lado)
    fundo = cv2.inpaint(cv2.resize(folha, (512, 512), interpolation=cv2.INTER_AREA), cv2.resize(255 - cheio, (512, 512), interpolation=cv2.INTER_NEAREST), 3, cv2.INPAINT_TELEA)
    folha[cheio == 0] = cv2.resize(fundo, (lado, lado))[cheio == 0]
    Image.fromarray(folha).save(SAIDA / f"{nome}.webp", quality=62, method=6)
    p, u = np.concatenate(ps), np.concatenate(us)
    u[..., 1] = 1 - u[..., 1]
    return grava(nome, {"foto": (p, u)}, 30)


def imagens():
    """Os ladrilhos das fachadas, desenhados numa página, e os telhados, da fotografia aérea."""
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        b = p.chromium.launch()
        g = b.new_page()
        g.goto((Path(__file__).parent / "maquetes-ladrilhos.html").as_uri())
        for n, px in {"lamelas": 44, "painel": 40, "madeira": 48, "pedra": 44, "vidrofaixa": 40, "vidro": 44, "mercado": 40, "metal": 24}.items():
            d = g.evaluate(f"fazer('{n}',{px})")
            Image.open(io.BytesIO(base64.b64decode(d.split(",")[1]))).convert("RGB").save(SAIDA / f"{n}.webp", quality=74, method=6)
        b.close()
    for n in ("berlaymont", "europa", "spaak", "bce"):
        im = Image.open(PASTA / f"o-{n}.jpg")
        im.resize((1400, round(1400 * im.height / im.width)), Image.LANCZOS).save(SAIDA / f"{n}-telhado.webp", quality=66, method=6)


if __name__ == "__main__":
    SAIDA.mkdir(parents=True, exist_ok=True)
    m = {n: desenhado(n, [(ESTILOS[n], de_bruxelas(i))]) for n, i in BRUXELAS.items()}
    m["bce"] = desenhado("bce", de_frankfurt())
    m["weiss"] = fotografado("weiss", de_estrasburgo())
    m.update({n: fotografado(n, g) for n, g in do_luxemburgo()})
    imagens()
    (WEB / "lib" / "maquetes.json").write_text(json.dumps({k: m[k] for k in ("berlaymont", "europa", "spaak", "bce", "weiss", "tribunal", "bei")}))
