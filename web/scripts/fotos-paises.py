"""Gera as fotografias de cada Estado-membro da UE (página de cada país): três lugares conhecidos de cada país,
monumentos e paisagens, com o autor e a licença de cada fotografia.

Fonte: Wikimedia Commons, pela imagem principal do artigo da Wikipédia (em inglês) de cada lugar; só entram
fotografias com licença livre (CC BY, CC BY-SA, CC0 ou domínio público), com o autor e a licença indicados no
site, como as licenças pedem. As imagens reduzem-se para o site (o que as licenças permitem).

Escreve web/public/europa/fotos/<código>-<n>.webp e web/lib/fotosPaises.ts.
Correr uma vez (não faz parte da compilação); os pedidos vão devagar, como a Wikimedia pede:
    python3 -I scripts/fotos-paises.py
"""

from __future__ import annotations

import html
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

WEB = Path(__file__).resolve().parents[1]
PASTA = WEB / "public" / "europa" / "fotos"
UA = "Lusometro/0.1 (dados publicos; lusometropt@outlook.pt)"
API = "https://en.wikipedia.org/w/api.php"
LARGURA = 1200
# Licenças livres que pedem só a indicação do autor (e, nas "SA", a mesma licença nas obras derivadas)
LICENCAS = re.compile(r"^(CC[ -]BY(-SA)?[ -]\d(\.\d)?( [A-Za-z-]+)?|CC0( 1\.0)?|Public domain|PD.*|FAL|Free Art License.*)$", re.I)

# Por país: [título do artigo na Wikipédia em inglês, nome em português, onde fica]
LUGARES: dict[str, list[tuple[str, str, str]]] = {
    "AT": [("Schönbrunn Palace", "Palácio de Schönbrunn", "Viena"), ("Hallstatt", "Hallstatt", "Alta Áustria"), ("Grossglockner", "Grossglockner", "Alpes")],
    "BE": [("Grand-Place", "Grand-Place", "Bruxelas"), ("Atomium", "Atomium", "Bruxelas"), ("Belfry of Bruges", "Campanário de Bruges", "Bruges")],
    "BG": [("Alexander Nevsky Cathedral, Sofia", "Catedral de Alexandre Nevski", "Sófia"), ("Rila Monastery", "Mosteiro de Rila", "Montes Rila"), ("Seven Rila Lakes", "Sete Lagos de Rila", "Montes Rila")],
    "CY": [("Kourion", "Kourion", "Limassol"), ("Petra tou Romiou", "Rochedo de Afrodite", "Pafos"), ("Kykkos Monastery", "Mosteiro de Kykkos", "Montes Troodos")],
    "CZ": [("Charles Bridge", "Ponte Carlos", "Praga"), ("Prague Castle", "Castelo de Praga", "Praga"), ("Český Krumlov", "Český Krumlov", "Boémia do Sul")],
    "DE": [("Brandenburg Gate", "Porta de Brandemburgo", "Berlim"), ("Neuschwanstein Castle", "Castelo de Neuschwanstein", "Baviera"), ("Cologne Cathedral", "Catedral de Colónia", "Colónia")],
    "DK": [("Nyhavn", "Nyhavn", "Copenhaga"), ("Kronborg", "Castelo de Kronborg", "Helsingør"), ("Møns Klint", "Falésias de Møns Klint", "Ilha de Møn")],
    "EE": [("Tallinn Old Town", "Cidade Velha de Taline", "Taline"), ("Alexander Nevsky Cathedral, Tallinn", "Catedral de Alexandre Nevski", "Taline"), ("Lahemaa National Park", "Parque Nacional de Lahemaa", "Norte da Estónia")],
    "EL": [("Parthenon", "Pártenon", "Atenas"), ("Meteora", "Meteora", "Tessália"), ("Navagio", "Praia de Navagio", "Zaquintos")],
    "ES": [("Sagrada Família", "Sagrada Família", "Barcelona"), ("Alhambra", "Alhambra", "Granada"), ("Plaza de España (Seville)", "Praça de Espanha", "Sevilha")],
    "FI": [("Helsinki Cathedral", "Catedral de Helsínquia", "Helsínquia"), ("Suomenlinna", "Fortaleza de Suomenlinna", "Helsínquia"), ("Koli National Park", "Parque Nacional de Koli", "Carélia do Norte")],
    "FR": [("Eiffel Tower", "Torre Eiffel", "Paris"), ("Mont-Saint-Michel", "Monte Saint-Michel", "Normandia"), ("Pont du Gard", "Ponte do Gard", "Occitânia")],
    "HR": [("Walls of Dubrovnik", "Muralhas de Dubrovnik", "Dubrovnik"), ("Plitvice Lakes National Park", "Lagos de Plitvice", "Lika"), ("Diocletian's Palace", "Palácio de Diocleciano", "Split")],
    "HU": [("Hungarian Parliament Building", "Parlamento húngaro", "Budapeste"), ("Fisherman's Bastion", "Bastião dos Pescadores", "Budapeste"), ("Lake Balaton", "Lago Balaton", "Transdanúbia")],
    "IE": [("Cliffs of Moher", "Falésias de Moher", "Clare"), ("Rock of Cashel", "Rochedo de Cashel", "Tipperary"), ("Skellig Michael", "Skellig Michael", "Kerry")],
    "IT": [("Colosseum", "Coliseu", "Roma"), ("Leaning Tower of Pisa", "Torre de Pisa", "Pisa"), ("Tre Cime di Lavaredo", "Tre Cime di Lavaredo", "Dolomitas")],
    "LT": [("Trakai Island Castle", "Castelo da Ilha de Trakai", "Trakai"), ("Vilnius Cathedral", "Catedral de Vílnius", "Vílnius"), ("Curonian Spit", "Istmo da Curlândia", "Neringa")],
    "LU": [("Vianden Castle", "Castelo de Vianden", "Vianden"), ("Adolphe Bridge", "Ponte Adolphe", "Luxemburgo"), ("Grand Ducal Palace, Luxembourg", "Palácio Grão-Ducal", "Luxemburgo")],
    "LV": [("House of the Blackheads (Riga)", "Casa dos Cabeças Pretas", "Riga"), ("Riga Cathedral", "Catedral de Riga", "Riga"), ("Gauja National Park", "Parque Nacional de Gauja", "Vidzeme")],
    "MT": [("St. John's Co-Cathedral", "Concatedral de São João", "Valeta"), ("Mdina", "Mdina", "Malta"), ("Blue Grotto (Malta)", "Gruta Azul", "Malta")],
    "NL": [("Kinderdijk", "Moinhos de Kinderdijk", "Holanda do Sul"), ("Rijksmuseum", "Rijksmuseum", "Amesterdão"), ("Keukenhof", "Keukenhof", "Lisse")],
    "PL": [("Wawel Castle", "Castelo de Wawel", "Cracóvia"), ("Malbork Castle", "Castelo de Malbork", "Malbork"), ("Morskie Oko", "Morskie Oko", "Montes Tatra")],
    "PT": [("Belém Tower", "Torre de Belém", "Lisboa"), ("Jerónimos Monastery", "Mosteiro dos Jerónimos", "Lisboa"), ("Pena Palace", "Palácio da Pena", "Sintra")],
    "RO": [("Bran Castle", "Castelo de Bran", "Brașov"), ("Peleș Castle", "Castelo de Peleș", "Sinaia"), ("Palace of the Parliament", "Palácio do Parlamento", "Bucareste")],
    "SE": [("Stockholm City Hall", "Câmara Municipal de Estocolmo", "Estocolmo"), ("Gamla stan", "Gamla stan", "Estocolmo"), ("Visby City Wall", "Muralhas de Visby", "Gotlândia")],
    "SI": [("Lake Bled", "Lago de Bled", "Alta Carníola"), ("Predjama Castle", "Castelo de Predjama", "Postojna"), ("Lake Bohinj", "Lago de Bohinj", "Alpes Julianos")],
    "SK": [("Bratislava Castle", "Castelo de Bratislava", "Bratislava"), ("Devín Castle", "Castelo de Devín", "Bratislava"), ("High Tatras", "Altos Tatras", "Norte da Eslováquia")],
}


def pedir(url: str, params: dict | None = None, binario: bool = False):
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    espera = 20
    for _ in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=90) as r:
                dados = r.read()
            return dados if binario else json.loads(dados)
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
        except json.JSONDecodeError:
            pass  # a Wikimedia responde em texto quando limita os pedidos
        print(f"  à espera {espera} s", file=sys.stderr)
        time.sleep(espera)
        espera = min(espera * 2, 240)
    raise RuntimeError(f"sem resposta: {url[:120]}")


def texto(v: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", v or ""))).strip()


def main() -> None:
    PASTA.mkdir(parents=True, exist_ok=True)
    destino_ts = WEB / "lib" / "fotosPaises.ts"
    titulos = [t for xs in LUGARES.values() for t, _, _ in xs]
    # 1. A imagem livre principal de cada artigo (até 50 títulos por pedido)
    imagem: dict[str, str] = {}
    for i in range(0, len(titulos), 50):
        r = pedir(API, {"action": "query", "format": "json", "redirects": 1, "prop": "pageprops", "ppprop": "page_image_free",
                        "titles": "|".join(titulos[i:i + 50])})
        q = r["query"]
        mapa = {x["from"]: x["to"] for x in q.get("normalized", []) + q.get("redirects", [])}
        por_titulo = {p["title"]: p.get("pageprops", {}).get("page_image_free") for p in q["pages"].values()}
        for t in titulos[i:i + 50]:
            final = mapa.get(mapa.get(t, t), mapa.get(t, t))
            if por_titulo.get(final):
                imagem[t] = por_titulo[final]
        time.sleep(6)
    # 2. Autor, licença e miniatura de cada imagem
    info: dict[str, dict] = {}
    ficheiros = sorted(set(imagem.values()))
    for i in range(0, len(ficheiros), 40):
        r = pedir(API, {"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|extmetadata|size",
                        "iiurlwidth": LARGURA, "titles": "|".join(f"File:{f}" for f in ficheiros[i:i + 40])})
        for p in r["query"]["pages"].values():
            ii = (p.get("imageinfo") or [None])[0]
            if not ii:
                continue
            nome = p["title"].split(":", 1)[1].replace(" ", "_")
            info[nome] = ii
        time.sleep(6)
    # 3. Descarregar, reduzir e guardar
    saida: dict[str, list] = {}
    for cod, lugares in LUGARES.items():
        lista = []
        for n, (t, nome, onde) in enumerate(lugares, 1):
            f = imagem.get(t)
            ii = info.get((f or "").replace(" ", "_"))
            if not ii:
                print(f"{cod} {t}: sem imagem", file=sys.stderr)
                continue
            m = ii.get("extmetadata", {})
            licenca = texto(m.get("LicenseShortName", {}).get("value", ""))
            if not LICENCAS.match(licenca):
                print(f"{cod} {t}: licença recusada ({licenca})", file=sys.stderr)
                continue
            autor = texto(m.get("Artist", {}).get("value", "")) or texto(m.get("Credit", {}).get("value", "")) or ""
            autor = re.sub(r"\s*\(talk\)|\s*\(\s*\)", "", autor)[:80]
            ficheiro = f"{cod.lower()}-{n}.webp"
            caminho = PASTA / ficheiro
            if not caminho.exists():
                bruto = pedir(ii["thumburl"], binario=True)
                im = Image.open(io.BytesIO(bruto)).convert("RGB")
                im.thumbnail((LARGURA, LARGURA))
                q = 74
                while True:
                    b = io.BytesIO()
                    im.save(b, "WEBP", quality=q, method=6)
                    if b.tell() < 230_000 or q <= 50:
                        break
                    q -= 6
                caminho.write_bytes(b.getvalue())
                time.sleep(4)
            with Image.open(caminho) as im:
                w, h = im.size
            lista.append({
                "ficheiro": ficheiro, "nome": nome, "onde": onde, "largura": w, "altura": h, "autor": autor, "licenca": licenca,
                "urlLicenca": m.get("LicenseUrl", {}).get("value", ""),
                "pagina": ii.get("descriptionurl", "").replace("en.wikipedia.org/wiki/File:", "commons.wikimedia.org/wiki/File:"),
            })
            print(cod, n, nome, licenca, autor[:40], f"{caminho.stat().st_size // 1024} KB", file=sys.stderr)
        saida[cod] = lista
    corpo = ",\n".join(f"  {k}: {json.dumps(v, ensure_ascii=False)}" for k, v in sorted(saida.items()))
    destino_ts.write_text(
        "/**\n * Três lugares de cada Estado-membro da UE (monumentos e paisagens), em fotografias do Wikimedia Commons com\n"
        " * licença livre, com o autor e a licença de cada uma. Gerado por scripts/fotos-paises.py (não se recalcula na\n"
        " * compilação); as imagens estão em public/europa/fotos.\n */\n\n"
        "export interface FotoPais { ficheiro: string; nome: string; onde: string; largura: number; altura: number; autor: string; licenca: string; urlLicenca: string; pagina: string }\n\n"
        "/** Por código do Eurostat (a Grécia é EL). */\n"
        f"export const FOTOS_PAISES: Record<string, FotoPais[]> = {{\n{corpo},\n}};\n",
        encoding="utf-8",
    )
    print("fotosPaises.ts escrito", file=sys.stderr)


if __name__ == "__main__":
    main()
