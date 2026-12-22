"""Emissões das instalações portuguesas no Comércio Europeu de Licenças de Emissão (Comissão Europeia, Registo da União).

O ficheiro de cada abril traz as emissões verificadas de cada instalação e companhia aérea desde 2008. As coordenadas são do
inventário da APA (instalações abrangidas pelo CELE); às que lá não estão juntam-se à mão, abaixo.
Saída: data/temas/emissoes.json.
"""

from __future__ import annotations

import io
import json
import re
import struct
import unicodedata
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import httpx

from .folhas import Livro
from .rede import USER_AGENT

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "emissoes.json"
PAGINA = "https://climate.ec.europa.eu/eu-action/eu-emissions-trading-system-eu-ets/union-registry_en"
CELE = "https://sniambgeoviewer.apambiente.pt/Geodocs/shpzips/vw_cele20141225.zip"
SETORES = {
    "energia": ("Eletricidade e calor", {1, 20}), "refinacao": ("Refinação de petróleo", {2, 21}), "cimento": ("Cimento e cal", {6, 29, 30}), "ceramica": ("Cerâmica", {8, 32}), "vidro": ("Vidro", {7, 31, 33}),
    "papel": ("Pasta e papel", {9, 35, 36}), "metal": ("Aço e metais", {3, 4, 5, 22, 23, 24, 25, 26, 27, 28}), "quimica": ("Química e outros", {34, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 99}),
    "aviacao": ("Aviação", {10}), "maritimo": ("Transporte marítimo", {50}),
}


def chave(t: str) -> set[str]:
    t = unicodedata.normalize("NFD", t.lower())
    t = re.sub(r"[^a-z0-9 ]", " ", "".join(c for c in t if not unicodedata.combining(c)))
    fora = {"s", "a", "sa", "lda", "de", "da", "do", "e", "das", "dos", "central", "fabrica", "industria", "industrias", "portugal", "companhia", "centro", "producao", "termoeletrica", "termoelectrica", "cogeracao", "unipessoal", "sociedade", "empresa", "ceramica", "ceramicas"}
    return {p for p in t.split() if len(p) > 2 and p not in fora}


def coordenadas(b: bytes) -> list[tuple[set[str], str, float, float]]:
    """O shapefile de pontos da APA, lido sem bibliotecas: (palavras do nome, localidade, latitude, longitude)."""
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        shp = z.read(next(n for n in z.namelist() if n.endswith(".shp")))
        dbf = z.read(next(n for n in z.namelist() if n.endswith(".dbf")))
    n, cab, reg = struct.unpack("<IHH", dbf[4:12])
    campos, p = [], 32
    while dbf[p] != 0x0D:
        campos.append((dbf[p:p + 11].split(b"\0")[0].decode(), dbf[p + 16])); p += 32
    pontos, p = [], 100
    while p < len(shp):
        tam = struct.unpack(">I", shp[p + 4:p + 8])[0] * 2
        pontos.append(struct.unpack("<dd", shp[p + 12:p + 28]) if struct.unpack("<I", shp[p + 8:p + 12])[0] == 1 else None)
        p += 8 + tam
    out = []
    for i in range(n):
        q, d = cab + i * reg + 1, {}
        for nome, larg in campos:
            d[nome] = dbf[q:q + larg].decode("utf-8", "ignore").strip(); q += larg
        if pontos[i]:
            out.append((chave(d["nome_estab"]) | chave(d["localidade"]), d["localidade"].title(), pontos[i][1], pontos[i][0]))
    return out


# As que o nome não chega para encontrar no inventário da APA, pela licença ou pelo nome: (localidade, latitude, longitude), ao nível da localidade
A_MAO = {
    261: ("Pego", 39.466, -8.112), 263: ("Lares", 40.121, -8.773), 58: ("Carregado", 39.017, -8.954), 174: ("Souselas", 40.292, -8.408), 173: ("Alhandra", 38.93, -9.01), 102: ("Outão", 38.495, -8.938),
    103: ("Maceira", 39.683, -8.897), 79: ("Alcanede", 39.46, -8.835), 76: ("Funchal", 32.643, -16.945), 172: ("Loulé", 37.17, -8.05), 68: ("Lagoa, São Miguel", 37.79, -25.55), 277: ("Setúbal", 38.487, -8.823), 23: ("Setúbal", 38.488, -8.82),
    10: ("Caniçal", 32.737, -16.737), 291: ("Figueira da Foz", 40.066, -8.862), 52: ("Marinha Grande", 39.752, -8.934), 49: ("Marinha Grande", 39.748, -8.93), 67: ("Praia da Vitória", 38.73, -27.075), 99: ("Avintes", 41.105, -8.56),
    142: ("Seixal", 38.63, -9.08), 43: ("Viana do Castelo", 41.69, -8.78), 177: ("Amadora", 38.756, -9.218), 196: ("Sines", 37.964, -8.8),
}


POR_NOME = {
    "Microlime": ("Fátima", 39.62, -8.65), "Verallia": ("Figueira da Foz", 40.13, -8.83), "Estarreja": ("Estarreja", 40.77, -8.57), "Celbi": ("Figueira da Foz", 40.05, -8.87), "CACIA": ("Cacia", 40.69, -8.58), "Cacia": ("Cacia", 40.69, -8.58),
    "do Pico": ("São Roque do Pico", 38.53, -28.32), "Santa Bárbara": ("Horta", 38.55, -28.66), "CIRES": ("Estarreja", 40.775, -8.575), "BIOTEK": ("Vila Velha de Ródão", 39.65, -7.67), "Rodão": ("Vila Velha de Ródão", 39.65, -7.67), "Calcidrata": ("Alcanede", 39.42, -8.82),
    "Revigrés": ("Águeda", 40.55, -8.5), "RAR-": ("Porto", 41.17, -8.64), "Argex": ("Oliveira do Bairro", 40.5, -8.6), "Gyptec": ("Figueira da Foz", 40.07, -8.85), "GYPFOR": ("Sines", 37.95, -8.8), "Autoeuropa": ("Palmela", 38.58, -8.92), "Roca SA": ("Leiria", 39.75, -8.8),
    "Parque das Nações": ("Lisboa", 38.77, -9.095), "Leca": ("Ansião", 39.92, -8.35), "Recer": ("Oliveira do Bairro", 40.51, -8.49), "CINCA": ("Santa Maria da Feira", 40.99, -8.53), "UMBELINO": ("Pombal", 39.84, -8.71), "BONDALTI": ("Estarreja", 40.77, -8.57),
    "Cervejas e Bebidas": ("Vialonga", 38.88, -9.07), "Ria Stone": ("Ílhavo", 40.6, -8.67),
}


def recolher(forcar: bool = False) -> bool:
    h = {"User-Agent": USER_AGENT}
    pagina = httpx.get(PAGINA, timeout=60, headers=h, follow_redirects=True).raise_for_status().text
    fs = {m[2]: m[1] for m in re.finditer(r'href="([^"]*verified_emissions_(20\d\d)_en[^"]*\.xlsx)"', pagina)}
    ano = max(fs)
    url = "https://climate.ec.europa.eu" + fs[ano] if fs[ano].startswith("/") else fs[ano]
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antes.get("url") == url:
        print("Emissões: sem ficheiro novo.")
        return False
    livro = Livro(httpx.get(url, timeout=300, headers=h, follow_redirects=True).raise_for_status().content)
    mapa = coordenadas(httpx.get(CELE, timeout=120, headers=h, follow_redirects=True).raise_for_status().content)
    cab, cols, inst = None, {}, []
    for r in livro.linhas("data"):
        if cab is None:
            if r and r[0] == "REGISTRY_CODE":
                cab = r
                cols = {int(c[-4:]): i for i, c in enumerate(r) if isinstance(c, str) and c.startswith("VERIFIED_EMISSIONS_")}
            continue
        if not r or r[0] != "PT":
            continue
        r += [None] * (len(cab) - len(r))
        ident = int(float(re.sub(r"\D", "", str(r[3]).split(".")[0]) or 0))
        ativ = int(float(r[5] or 0))
        licenca = int(float(r[4])) if re.fullmatch(r"\d+(\.0)?", str(r[4] or "")) else 0
        num = lambda x: round(float(x)) if isinstance(x, (int, float)) or (isinstance(x, str) and re.fullmatch(r"\d+(\.\d+)?", x)) else None  # noqa: E731
        serie = [num(r[cols[a]]) for a in sorted(cols)]
        if not any(serie):
            continue
        setor = next((k for k, (_, cods) in SETORES.items() if ativ in cods), "quimica")
        titular = re.sub(r"^\d+\s*-\s*", "", str(r[1]).strip())
        nome = titular if setor in ("aviacao", "maritimo") else re.sub(r"^\d+\s*-\s*", "", str(r[2]).strip())
        inst.append({"id": int(float(r[2])) if setor == "aviacao" and str(r[2]).replace(".", "").isdigit() else ident, "n": nome, "t": titular, "s": setor, "v": serie, "lic": licenca})
    anos = sorted(cols)
    # Coordenadas: à mão ou pelo nome mais parecido no inventário da APA
    for i in inst:
        if i["s"] in ("aviacao", "maritimo"):
            continue
        perto = A_MAO.get(i["lic"]) or next((v for k, v in POR_NOME.items() if k in i["n"]), None)
        if perto:
            i["l"], i["lat"], i["lon"] = perto
            continue
        k = chave(i["n"] + " " + i["t"])
        melhor = max(mapa, key=lambda m: len(k & m[0]) / max(len(k | m[0]), 1))
        q = len(k & melhor[0])
        if q >= 2 and q / max(min(len(k), len(melhor[0])), 1) >= 0.5:
            i["l"], i["lat"], i["lon"] = melhor[1], round(melhor[2], 4), round(melhor[3], 4)
    for i in inst:
        del i["lic"]
    if len(inst) < 150:
        raise ValueError(f"só {len(inst)} instalações")
    inst.sort(key=lambda i: -((i["v"][-1] or 0) * 1e6 + sum(x or 0 for x in i["v"])))
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps({"anos": anos, "setores": {k: v[0] for k, v in SETORES.items()}, "instalacoes": inst, "fonte": "Comissão Europeia, Registo da União; Agência Portuguesa do Ambiente (localização)", "pagina": PAGINA, "url": url,
                                 "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    ult = [i for i in inst if i["v"][-1]]
    com = sum(i["v"][-1] for i in ult if "lat" in i)
    fixas = sum(i["v"][-1] for i in ult if i["s"] not in ("aviacao", "maritimo"))
    print(f"Emissões de {anos[-1]}: {len(ult)} de {len(inst)} com emissões, {sum(i['v'][-1] for i in ult) / 1e6:.2f} Mt; {com / fixas:.0%} das instalações fixas com localização.")
    return True
