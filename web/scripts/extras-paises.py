"""Gera o que a página de cada Estado-membro mostra além dos dados: as imagens de satélite (de dia e de noite)
no mesmo enquadramento do mapa da região, a distância de Lisboa à capital, com o arco no mapa da Europa, e as
horas de luz do dia na capital ao longo do ano.

Fontes:
  - imagens: NASA Earth Observatory, Blue Marble Next Generation (dia) e Black Marble 2016 (noite), pedidas ao
    serviço GIBS da NASA (gibs.earthdata.nasa.gov), sem restrições de uso, com indicação da NASA;
  - fronteiras e capitais: Natural Earth (domínio público), como em scripts/mapas-paises.py;
  - nascer e pôr do Sol: Observatório Naval dos Estados Unidos (USNO, aa.usno.navy.mil/data/api), no dia 21 de
    cada mês (com os solstícios e quase os equinócios), em UTC.

Escreve web/public/paises/satelite/<código>-dia.webp e <código>-noite.webp e web/lib/extrasPaises.ts.
Correr uma vez (não faz parte da compilação):
    python3 -I scripts/extras-paises.py /caminho/countries-10m.json /caminho/ne_10m_populated_places_simple.geojson
"""

from __future__ import annotations

import importlib.util
import io
import json
import math
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

AQUI = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("mapas_paises", AQUI / "mapas-paises.py")
mp = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mp)  # type: ignore[union-attr]

WEB = AQUI.parent
PASTA_IMG = WEB / "public" / "paises" / "satelite"
LARGURA, ALTURA = 600, 450
FATOR = 2  # imagens com o dobro dos pontos do desenho (ecrãs de alta densidade)
GIBS = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi"
USNO = "https://aa.usno.navy.mil/api/rstt/oneday"
LISBOA = (-9.1393, 38.7223)
FUSOS = {
    "AT": "Europe/Vienna", "BE": "Europe/Brussels", "BG": "Europe/Sofia", "HR": "Europe/Zagreb", "CY": "Asia/Nicosia",
    "CZ": "Europe/Prague", "DK": "Europe/Copenhagen", "EE": "Europe/Tallinn", "FI": "Europe/Helsinki", "FR": "Europe/Paris",
    "DE": "Europe/Berlin", "EL": "Europe/Athens", "HU": "Europe/Budapest", "IE": "Europe/Dublin", "IT": "Europe/Rome",
    "LV": "Europe/Riga", "LT": "Europe/Vilnius", "LU": "Europe/Luxembourg", "MT": "Europe/Malta", "NL": "Europe/Amsterdam",
    "PL": "Europe/Warsaw", "PT": "Europe/Lisbon", "RO": "Europe/Bucharest", "SK": "Europe/Bratislava", "SI": "Europe/Ljubljana",
    "ES": "Europe/Madrid", "SE": "Europe/Stockholm",
}
RUMOS = ["norte", "nordeste", "este", "sudeste", "sul", "sudoeste", "oeste", "noroeste"]


def obter(url: str, tentativas: int = 4) -> bytes:
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Lusometro (dados oficiais)"}), timeout=120) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            if i == tentativas - 1:
                raise
            print("  nova tentativa:", str(e)[:80], file=sys.stderr)
            time.sleep(3 * (i + 1))
    raise RuntimeError("inalcançável")


def enquadramentos(fonte: str) -> dict[str, dict]:
    """O mesmo enquadramento de scripts/mapas-paises.py: centro da projeção e caixa no ecrã de cada país."""
    topo = json.loads(Path(fonte).read_text(encoding="utf-8"))
    todos = mp.arcos(topo)
    paises: dict[str, dict] = {}
    for g in topo["objects"]["countries"]["geometries"]:
        nome_en = g.get("properties", {}).get("name", "")
        chave = g.get("id") or nome_en
        if any(c in nome_en.lower() for c in mp.CHIPRE_TAMBEM):
            chave = "196"
        alvo = paises.setdefault(chave, {"aneis": []})
        alvo["aneis"] += [p[0] for p in mp.poligonos(g, todos)]
    saida = {}
    for codnum, cod in mp.UE.items():
        aneis = paises[codnum]["aneis"]
        exteriores = [r for r in aneis if -32 <= mp.centro_caixa(r)[0] <= 45 and 27 <= mp.centro_caixa(r)[1] <= 72]
        maior = max(exteriores, key=mp.area)
        xs = [p[0] for p in maior]
        ys = [p[1] for p in maior]
        caixa = (min(xs) - 3, min(ys) - 3, max(xs) + 3, max(ys) + 3)

        def perto(r, c):
            x, y = mp.centro_caixa(r)
            return c[0] <= x <= c[2] and c[1] <= y <= c[3]

        principal = [r for r in exteriores if perto(r, caixa)]
        for _ in range(3):
            xs = [p[0] for r in principal for p in r]
            ys = [p[1] for r in principal for p in r]
            caixa = (min(xs) - 3, min(ys) - 3, max(xs) + 3, max(ys) + 3)
            principal = [r for r in exteriores if perto(r, caixa)]
        lon0 = (min(xs) + max(xs)) / 2
        lat0 = (min(ys) + max(ys)) / 2
        proj = mp.laea(lon0, lat0)
        pp = [[proj(p) for p in r] for r in principal]
        px = [p[0] for r in pp for p in r]
        py = [p[1] for r in pp for p in r]
        w, h = max(px) - min(px), max(py) - min(py)
        folga = 0.22 if max(w, h) > 0.12 else 0.45 if max(w, h) > 0.03 else 1.2
        w2, h2 = w * (1 + 2 * folga), h * (1 + 2 * folga)
        if w2 < 0.05:
            h2, w2 = h2 * 0.05 / w2, 0.05
        if w2 / h2 < LARGURA / ALTURA:
            w2 = h2 * LARGURA / ALTURA
        else:
            h2 = w2 * ALTURA / LARGURA
        mx, my = (max(px) + min(px)) / 2, (max(py) + min(py)) / 2
        saida[cod] = {"lon0": lon0, "lat0": lat0, "x0": mx - w2 / 2, "y0": my - h2 / 2, "escala": LARGURA / w2}
    return saida


def inversa(x, y_ecra, lon0, lat0):
    """LAEA esférica inversa (com o y do ecrã, que cresce para sul), em graus; vetorizada."""
    f0 = math.radians(lat0)
    yn = -y_ecra
    rho = np.hypot(x, yn)
    c = 2 * np.arcsin(np.clip(rho / 2, -1, 1))
    with np.errstate(invalid="ignore", divide="ignore"):
        lat = np.arcsin(np.cos(c) * math.sin(f0) + np.where(rho > 0, yn * np.sin(c) * math.cos(f0) / rho, 0))
        lon = math.radians(lon0) + np.arctan2(x * np.sin(c), rho * math.cos(f0) * np.cos(c) - yn * math.sin(f0) * np.sin(c))
    return np.degrees(lon), np.degrees(lat)


def imagem(cod: str, e: dict, camada: str) -> Image.Image:
    W, H = LARGURA * FATOR, ALTURA * FATOR
    sx, sy = np.meshgrid((np.arange(W) + 0.5) / FATOR, (np.arange(H) + 0.5) / FATOR)
    lon, lat = inversa(sx / e["escala"] + e["x0"], sy / e["escala"] + e["y0"], e["lon0"], e["lat0"])
    lo0, lo1 = float(np.nanmin(lon)) - 0.05, float(np.nanmax(lon)) + 0.05
    la0, la1 = float(np.nanmin(lat)) - 0.05, float(np.nanmax(lat)) + 0.05
    # Resolução do pedido: até cerca de 500 m (a das imagens), sem passar de 4096 pontos por lado
    graus = 0.0045
    pw = min(4096, max(256, int((lo1 - lo0) / graus)))
    ph = min(4096, max(256, int((la1 - la0) / graus)))
    q = {"SERVICE": "WMS", "REQUEST": "GetMap", "VERSION": "1.3.0", "LAYERS": camada, "STYLES": "", "CRS": "EPSG:4326",
         "BBOX": f"{la0},{lo0},{la1},{lo1}", "WIDTH": pw, "HEIGHT": ph, "FORMAT": "image/jpeg"}
    bruto = obter(f"{GIBS}?{urllib.parse.urlencode(q)}")
    fonte = np.array(Image.open(io.BytesIO(bruto)).convert("RGB"))
    mapx = ((lon - lo0) / (lo1 - lo0) * pw - 0.5).astype(np.float32)
    mapy = ((la1 - lat) / (la1 - la0) * ph - 0.5).astype(np.float32)
    saida = cv2.remap(fonte, mapx, mapy, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    return Image.fromarray(saida)


def distancia(a, b) -> float:
    l1, f1, l2, f2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((f2 - f1) / 2) ** 2 + math.cos(f1) * math.cos(f2) * math.sin((l2 - l1) / 2) ** 2
    return 2 * 6371.0 * math.asin(math.sqrt(h))


def rumo(a, b) -> str:
    l1, f1, l2, f2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    y = math.sin(l2 - l1) * math.cos(f2)
    x = math.cos(f1) * math.sin(f2) - math.sin(f1) * math.cos(f2) * math.cos(l2 - l1)
    g = (math.degrees(math.atan2(y, x)) + 360) % 360
    return RUMOS[int((g + 22.5) // 45) % 8]


def circulo_maximo(a, b, n=48):
    """Pontos do arco de círculo máximo de a para b (lon, lat)."""
    l1, f1, l2, f2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    d = 2 * math.asin(math.sqrt(math.sin((f2 - f1) / 2) ** 2 + math.cos(f1) * math.cos(f2) * math.sin((l2 - l1) / 2) ** 2))
    pts = []
    for i in range(n + 1):
        t = i / n
        A = math.sin((1 - t) * d) / math.sin(d)
        B = math.sin(t * d) / math.sin(d)
        x = A * math.cos(f1) * math.cos(l1) + B * math.cos(f2) * math.cos(l2)
        y = A * math.cos(f1) * math.sin(l1) + B * math.cos(f2) * math.sin(l2)
        z = A * math.sin(f1) + B * math.sin(f2)
        pts.append((math.degrees(math.atan2(y, x)), math.degrees(math.atan2(z, math.hypot(x, y)))))
    return pts


def transformacao_europa(fonte: str):
    """O desenho de lib/mapaEuropa.ts (LAEA em 10° E, 52° N): escala e deslocamento ajustados pelas caixas dos países."""
    import re
    texto = (WEB / "lib" / "mapaEuropa.ts").read_text(encoding="utf-8")
    caixas_ecra = {}
    for m in re.finditer(r'\{ id: "(\d{3})", nome: [^,]+, o: [\d.]+, d: "([^"]+)" \}', texto):
        # Caminhos relativos: reconstruir os pontos de cada parte e ficar com a maior (sem as ilhas)
        partes, x, y = [], 0.0, 0.0
        for cmd, corpo in re.findall(r"([MLlzZ])([^MLlzZ]*)", m.group(2)):
            vs = [float(v) for v in re.findall(r"-?\d*\.?\d+", corpo)]
            if cmd == "M":
                x, y = vs[0], vs[1]
                partes.append([(x, y)])
                vs = vs[2:]
                cmd = "l"
            for i in range(0, len(vs) - 1, 2):
                if cmd == "l":
                    x += vs[i]
                    y += vs[i + 1]
                else:
                    x, y = vs[i], vs[i + 1]
                partes[-1].append((x, y))
        partes = [q for q in partes if len(q) > 2]
        if partes:
            q = max(partes, key=mp.area)
            caixas_ecra[m.group(1)] = (min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q))
    topo = json.loads(Path(fonte).read_text(encoding="utf-8"))
    todos = mp.arcos(topo)
    proj = mp.laea(10, 52)
    xs_g, xs_e, ys_g, ys_e = [], [], [], []
    for g in topo["objects"]["countries"]["geometries"]:
        cod = g.get("id")
        if cod not in caixas_ecra or cod not in ("620", "246", "616", "250", "642", "724", "276", "380", "752"):
            continue
        aneis = [p[0] for p in mp.poligonos(g, todos)]
        maior = max(aneis, key=mp.area)
        q = [proj(p) for p in maior]
        cg = (min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q))
        ce = caixas_ecra[cod]
        xs_g += [cg[0], cg[2]]
        xs_e += [ce[0], ce[2]]
        ys_g += [cg[1], cg[3]]
        ys_e += [ce[1], ce[3]]
    ax, bx = np.polyfit(xs_g, xs_e, 1)
    ay, by = np.polyfit(ys_g, ys_e, 1)
    a = (ax + ay) / 2
    return lambda p: (a * proj(p)[0] + bx, a * proj(p)[1] + by)


def luz(lon: float, lat: float, ano: int) -> list[dict]:
    """Nascer e pôr do Sol (UTC) no dia 21 de cada mês, do USNO; duração do dia em minutos."""
    meses = []
    for mes in range(1, 13):
        q = {"date": f"{ano}-{mes:02d}-21", "coords": f"{lat:.4f},{lon:.4f}", "tz": "0", "dst": "false", "id": "Lusometr"}
        d = json.loads(obter(f"{USNO}?{urllib.parse.urlencode(q)}"))["properties"]["data"]
        sol = {x["phen"]: x["time"] for x in d["sundata"]}
        mins = lambda t: int(t[:2]) * 60 + int(t[3:5])  # noqa: E731
        nasce, poe = mins(sol["Rise"]), mins(sol["Set"])
        dur = poe - nasce if poe > nasce else poe + 1440 - nasce
        meses.append({"nasce": sol["Rise"], "poe": sol["Set"], "minutos": dur})
        time.sleep(0.4)
    return meses


def main(fonte: str, fonte_capitais: str) -> None:
    lugares = json.loads(Path(fonte_capitais).read_text(encoding="utf-8"))["features"]
    capitais = {}
    for f in lugares:
        p = f["properties"]
        if p.get("featurecla") == "Admin-0 capital":
            capitais.setdefault(p["adm0_a3"], (p["longitude"], p["latitude"]))
    capitais["NLD"] = next(((f["properties"]["longitude"], f["properties"]["latitude"]) for f in lugares
                            if f["properties"].get("adm0_a3") == "NLD" and f["properties"]["name"] == "Amsterdam"), capitais["NLD"])

    so_texto = "--so-texto" in sys.argv
    enq = enquadramentos(fonte)
    PASTA_IMG.mkdir(parents=True, exist_ok=True)
    if not so_texto:
        for cod, e in sorted(enq.items()):
            for camada, nome, qualidade in (("BlueMarble_NextGeneration", "dia", 72), ("VIIRS_Black_Marble", "noite", 74)):
                im = imagem(cod, e, camada)
                destino = PASTA_IMG / f"{cod}-{nome}.webp"
                im.save(destino, "WEBP", quality=qualidade, method=6)
                print(cod, nome, f"{destino.stat().st_size / 1024:.0f} KB", file=sys.stderr)

    europa = transformacao_europa(fonte)
    lisboa_ecra = [round(v, 1) for v in europa(LISBOA)]
    ano = 2027
    luz_lisboa = luz(*LISBOA, ano)
    extras = {}
    for cod in sorted(mp.UE.values()):
        cap = capitais[mp.ISO3[cod]]
        arco = circulo_maximo(LISBOA, cap)
        ecra = [europa(p) for p in arco]
        extras[cod] = {
            "fuso": FUSOS[cod],
            "capital": [round(cap[0], 4), round(cap[1], 4)],
            "km": round(distancia(LISBOA, cap)),
            "rumo": rumo(LISBOA, cap),
            "europa": [round(v, 1) for v in europa(cap)],
            "arco": "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in ecra),
            "luz": luz_lisboa if cod == "PT" else luz(cap[0], cap[1], ano),
        }
        print(cod, extras[cod]["km"], "km", extras[cod]["rumo"], file=sys.stderr)

    destino = WEB / "lib" / "extrasPaises.ts"
    corpo = ",\n".join(f"  {k}: {json.dumps(v, ensure_ascii=False)}" for k, v in sorted(extras.items()))
    destino.write_text(
        "/**\n * O que a página de cada Estado-membro mostra além dos dados: o fuso horário da capital, a distância de\n"
        " * Lisboa em linha reta (círculo máximo) com o arco no desenho de lib/mapaEuropa.ts, e o nascer e o pôr do Sol\n"
        f" * na capital no dia 21 de cada mês de {ano}, em UTC (Observatório Naval dos Estados Unidos, USNO). Capitais:\n"
        " * Natural Earth. As imagens de satélite estão em public/paises/satelite (NASA). Gerado por\n"
        " * scripts/extras-paises.py (não se recalcula na compilação).\n */\n"
        'import "server-only";\n\n'
        "export interface LuzMes { nasce: string; poe: string; minutos: number }\n"
        "export interface ExtrasPais { fuso: string; capital: [number, number]; km: number; rumo: string; europa: [number, number]; arco: string; luz: LuzMes[] }\n\n"
        f"export const LISBOA_EUROPA = {json.dumps(lisboa_ecra)} as const;\n"
        f"export const ANO_LUZ = {ano};\n\n"
        "/** Por código do Eurostat (a Grécia é EL). */\n"
        f"export const EXTRAS_PAISES: Record<string, ExtrasPais> = {{\n{corpo},\n}};\n",
        encoding="utf-8",
    )
    print("extrasPaises.ts", f"{destino.stat().st_size / 1024:.0f} KB", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
