"""Fotografias de navios com licença livre (página /navios).

O Wikidata tem um registo por navio, com o número IMO e a fotografia que está no Wikimedia Commons. Aqui juntam-se os dois com o autor e a licença de cada
fotografia, que têm de aparecer ao lado dela. Só entram licenças livres com o autor conhecido. O ficheiro de cada fotografia não é copiado: o site mostra a
miniatura que o próprio Wikimedia Commons entrega.

De mês para mês só se pergunta pelas fotografias novas. O Wikimedia pede poucos pedidos seguidos e diz quanto se deve esperar quando são demais.

Saída, no ramo «fotos-navios» do repositório (.github/workflows/fotos-navios.yml): dez ficheiros, 0.json a 9.json, pelo último algarismo do número IMO,
{ IMO: [ficheiro, largura da miniatura, autor, licença, endereço da licença] }. Uso:

    python -m pipeline.fotos_navios --saida ../fotos --anterior ../anterior [--maximo 500]
"""

from __future__ import annotations

import argparse
import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

ROBO = {"User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"}
WIKIDATA, COMMONS = "https://query.wikidata.org/sparql", "https://commons.wikimedia.org/w/api.php"
PERGUNTA = "SELECT ?imo (SAMPLE(?img) AS ?foto) WHERE { ?s wdt:P458 ?imo; wdt:P18 ?img } GROUP BY ?imo"
LIVRE = re.compile(r"cc0|cc[ -]by(-sa)?[ -]\d|public domain|pdm|no restrictions|attribution$", re.I)
"""Larguras que o Wikimedia Commons entrega já prontas."""
LARGURAS = (960, 500, 330)
PAUSA = 2.5

Foto = list[Any]


def imo_valido(v: str) -> bool:
    return bool(re.fullmatch(r"\d{7}", v)) and sum(int(d) * (7 - i) for i, d in enumerate(v[:6])) % 10 == int(v[6])


def sem_html(v: Any) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]*>", " ", str(v or "")))).replace("<", " ").replace(">", " ").strip()


def ficheiro(url: str) -> str | None:
    """«…/Special:FilePath/Ms%20queen%20anne.JPG» → «Ms queen anne.JPG»; só imagens."""
    nome = urllib.parse.unquote(url.rpartition("/Special:FilePath/")[2]).replace("_", " ").strip()
    return nome if re.search(r"\.(jpe?g|png|webp)$", nome, re.I) else None


def do_wikidata(resposta: dict[str, Any]) -> dict[str, str]:
    r: dict[str, str] = {}
    for b in resposta["results"]["bindings"]:
        imo, f = b["imo"]["value"].strip(), ficheiro(b["foto"]["value"])
        if imo_valido(imo) and f:
            r[imo] = f
    return r


def do_commons(resposta: dict[str, Any]) -> dict[str, Foto]:
    """{ ficheiro: [largura, autor, licença, endereço da licença] } das fotografias que se podem mostrar."""
    r: dict[str, Foto] = {}
    for p in resposta.get("query", {}).get("pages", []):
        i = (p.get("imageinfo") or [None])[0]
        if not i:
            continue
        m = i.get("extmetadata") or {}
        autor, licenca, onde = sem_html(m.get("Artist", {}).get("value"))[:80], sem_html(m.get("LicenseShortName", {}).get("value"))[:40], str(m.get("LicenseUrl", {}).get("value") or "")
        largura = next((x for x in LARGURAS if x < int(i.get("width") or 0)), None)
        if largura and autor and LIVRE.match(licenca):
            onde = onde.replace("http://", "https://")
            r[p["title"].removeprefix("File:")] = [largura, autor, licenca, onde if re.fullmatch(r"https://creativecommons\.org/[\w./-]+", onde) else None]
    return r


def pedir(url: str, dados: dict[str, str], aceita: str) -> dict[str, Any]:
    corpo = urllib.parse.urlencode(dados).encode()
    for vez in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, corpo, {**ROBO, "Accept": aceita}), timeout=120) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or vez == 5:
                raise
            espera = e.headers.get("Retry-After") or ""
            time.sleep(min(300, int(espera) + 1 if espera.isdigit() else 30 * (vez + 1)))
    raise RuntimeError("sem resposta")


def ler_anterior(pasta: Path) -> dict[str, Foto]:
    r: dict[str, Foto] = {}
    for i in range(10):
        f = pasta / f"{i}.json"
        if f.is_file():
            r.update(json.loads(f.read_text(encoding="utf-8")))
    return r


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--saida", type=Path, required=True)
    a.add_argument("--anterior", type=Path)
    a.add_argument("--maximo", type=int, default=0, help="só para experimentar: número máximo de fotografias novas")
    o = a.parse_args()
    navios = do_wikidata(pedir(WIKIDATA, {"query": PERGUNTA}, "application/sparql-results+json"))
    antes = ler_anterior(o.anterior) if o.anterior else {}
    if len(navios) < 8_000:
        raise SystemExit(f"o Wikidata só devolveu {len(navios)} navios")
    final = {i: antes[i] for i, f in navios.items() if i in antes and antes[i][0] == f}
    novos = {i: f for i, f in navios.items() if i not in final}
    faltam = sorted(set(novos.values()))[: o.maximo or None]
    sabidas: dict[str, Foto] = {}
    for k in range(0, len(faltam), 50):
        sabidas |= do_commons(pedir(COMMONS, {"action": "query", "format": "json", "formatversion": "2", "prop": "imageinfo", "iiprop": "size|extmetadata", "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl", "titles": "|".join(f"File:{f}" for f in faltam[k : k + 50])}, "application/json"))
        time.sleep(PAUSA)
    # O Commons escreve a primeira letra do nome do ficheiro em maiúscula
    final |= {i: [f, *sabidas[f[:1].upper() + f[1:]]] for i, f in novos.items() if f[:1].upper() + f[1:] in sabidas}
    o.saida.mkdir(parents=True, exist_ok=True)
    for d in range(10):
        (o.saida / f"{d}.json").write_text(json.dumps({i: final[i] for i in sorted(final) if i.endswith(str(d))}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(final)} navios com fotografia ({len(novos)} perguntados agora)")


if __name__ == "__main__":
    main()
