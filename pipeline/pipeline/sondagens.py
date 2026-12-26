"""Sondagens depositadas na ERC (página /sondagens): o registo de todos os depósitos e os resultados das que perguntam o voto em eleições legislativas.

A Lei n.º 10/2000 só deixa publicar uma sondagem política depois de depositada na ERC, com a ficha técnica e os resultados:
  https://www.erc.pt/pt/depositos/
Todas as sondagens nacionais com pergunta de voto em legislativas entram, sem escolha. Os PDF da Pitagórica, da Aximage e da Intercampus leem‑se aqui; os das outras
empresas trazem os resultados em imagem e são lidos à mão para catalogo/sondagens.json. Uma leitura só entra se as percentagens somarem 100 (com um ponto de folga). As que
ficam por ler vão para a lista «por_ler» e aparecem na página sem resultados, com a ligação ao depósito.
Saída: data/temas/sondagens.json.
"""

from __future__ import annotations

import html
import io
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "sondagens.json"
CATALOGO = RAIZ / "catalogo" / "sondagens.json"
SITIO = "https://www.erc.pt"
PARTIDOS = ["AD", "CH", "PS", "IL", "L", "CDU", "BE", "PAN", "OBN"]
EMPRESAS = [("pitag", "Pitagórica"), ("aximag", "Aximage"), ("intercamp", "Intercampus"), ("cesop|católica|catolica", "CESOP"), ("ics", "ICS/ISCTE"), ("eurs?o", "Eurosondagem"),
            ("metris", "GfK Metris"), ("marktest", "Marktest"), ("ipom", "IPOM"), ("multid", "Multidados"), ("consul", "Consulmark2"), ("dupli", "Duplimétrica"), ("domp", "Domp"), ("triplo", "GTriplo"),
            ("gemeo", "Gemeo"), ("norma", "Norma Açores"), ("cimad", "UA/CIMAD")]
# Estudos que não são sondagens nacionais de voto em legislativas (autárquicas, presidenciais, europeias, temas)
FORA = re.compile(r"autárquic|autarquic|concelho|câmara|camara|municíp|boca d|tracking poll presid|presidenc|europeias|regiona|madeira|açores|distrito|flash|estudo |inquérito|ffms|euronews|democracia", re.I)


def empresa(n: str) -> str:
    n = n.strip().strip('"')
    return next((e for p, e in EMPRESAS if re.search(p, n, re.I)), n)


def texto_html(x: str) -> str:
    x = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", x, flags=re.S)
    return re.sub(r"\s*\n\s*", " | ", html.unescape(re.sub(r"<[^>]+>", "\n", x)))


def depositos(pagina: str, ano: int) -> list[dict]:
    """Os depósitos de uma página anual: número, data, empresa, título e endereço."""
    r = []
    for u, titulo, dentro in re.findall(r'<a href="([^"]+)" title="([^"]*)" class="studies__study">(.*?)</a>', pagina, re.S):
        x = texto_html(dentro)
        n = re.search(r"dep.sito:?\s*(\d{6,8})", x)
        d = re.search(r"(\d\d)/(\d\d)/(20\d\d)", x)
        e = re.search(r"Empresa:?\s*([^|]+)", x)
        if n:
            data = f"{d[3]}-{d[2]}-{d[1]}" if d and int(d[1]) <= 31 and int(d[2]) <= 12 else None
            r.append({"n": n[1], "a": ano, "d": data, "e": empresa(e[1] if e else ""), "t": html.unescape(titulo).strip(), "u": u})
    return r


# ---------------------------------------------------------------- ler os PDF

def _texto(pdf: bytes, paginas: int = 60) -> list[str]:
    """As linhas de texto do PDF, com as colunas separadas por espaços, como se veem na página."""
    import pdfplumber

    r = []
    with pdfplumber.open(io.BytesIO(pdf)) as doc:
        for pg in doc.pages[:paginas]:
            linhas: list[list] = []
            for w in sorted(pg.extract_words(x_tolerance=1.8), key=lambda w: ((w["top"] + w["bottom"]) / 2, w["x0"])):
                c = (w["top"] + w["bottom"]) / 2
                if linhas and abs(linhas[-1][0] - c) <= 3:
                    linhas[-1][1].append(w)
                else:
                    linhas.append([c, [w]])
            for _, ws in linhas:
                t, x = "", None
                for w in sorted(ws, key=lambda w: w["x0"]):
                    t += w["text"] if x is None else (" " if w["x0"] - x < 8 else "    ") + w["text"]
                    x = w["x1"]
                r.append(t)
    return r


def _n(s: str) -> float:
    return float(s.replace(",", "."))


SIGLAS = {"CHEGA": "CH", "LIVRE": "L", "O/B/N": "OBN"}


def ler_pitagorica(L: list[str]) -> dict | None:
    """Os dois quadros «Intenção de voto» do acompanhamento semanal, já com a distribuição proporcional dos indecisos."""
    i = next((k for k, l in enumerate(L) if "Três primeiros" in l), None)
    j = next((k for k, l in enumerate(L) if i is not None and k > i and "Restantes partidos" in l), None)
    if j is None:
        return None
    r: dict[str, float] = {}
    nomes: list[str] = []
    for l in L[i:j]:
        m, v = re.findall(r"\b(PS|CHEGA|AD|IL|LIVRE)\b", l), re.findall(r"(\d{1,2},\d)%", l)
        if len(m) == 3 and not nomes:
            nomes = m
        elif len(nomes) == 3 and len(v) == 3 and not r:
            r = {SIGLAS.get(a, a): _n(b) for a, b in zip(nomes, v)}
    solto = None  # a percentagem vem na linha do partido ou na linha anterior
    for l in L[j:j + 45]:
        if "Pergunta colocada" in l:
            break
        m = re.match(r"^\s*(PS|CHEGA|AD|IL|LIVRE|CDU|BE|PAN|O/B/N)\b(?:\s+(\d{1,2},\d)%)?", l)
        v = re.match(r"^\s*(\d{1,2},\d)%\s*$", l)
        if v:
            solto = v[1]
        elif m and (m[2] or solto):
            r[SIGLAS.get(m[1], m[1])] = _n(m[2] or solto)
            solto = None
    k = next((q for q, l in enumerate(L) if "sem distribuição dos indecisos" in l), None)
    ns = next((_n(m[1]) for l in L[k:k + 24] if (m := re.match(r"^\s*Indecisos\s+(\d{1,2},\d)", l))), None) if k is not None else None
    return {"v": r, "ns": ns, "distribuidos": True}


ROTULOS = {"PS": r"PS\b", "CH": r"(CHEGA|CH)\b", "AD": r"(AD\b|PSD)", "IL": r"(IL|Iniciativa)\b", "L": r"(L\b|LIVRE)", "BE": r"(BE\b|Bloco)", "CDU": r"CDU", "PAN": r"PAN\b", "OBN": r"OBN"}


def ler_aximage(L: list[str]) -> dict | None:
    i = next((k for k, l in enumerate(L) if "Sem distribuição de indecisos" in l and "Com distribuição" in l), None)
    if i is None:
        return None
    r, ns = {}, None
    bloco = L[i:i + 36]
    for k, l in enumerate(bloco):
        v = re.findall(r"\d{1,2},\d", l) or (re.findall(r"\d{1,2},\d", bloco[k + 1]) if k + 1 < len(bloco) and re.match(r"^[\s\d,-]+$", bloco[k + 1]) else [])
        if "declararam intenção de não" in l:
            break
        if re.match(r"\s*Indecisos", l) and v:
            ns = _n(v[0])
        for p, rx in ROTULOS.items():
            if len(v) >= 2 and re.match(r"\s*" + rx, l, re.I):
                r[p] = _n(v[1])
    return {"v": r, "ns": ns, "distribuidos": True}


LINHAS_INTERCAMPUS = [("AD", r"AD\b"), ("PS", r"Partido Socialista"), ("CH", r"CHEGA"), ("IL", r"Iniciativa Liberal"), ("L", r"LIVRE"), ("BE", r"Bloco"), ("CDU", r"CDU"), ("PAN", r"PAN"),
                      ("outro", r"Outro partido"), ("bn", r"Branco"), ("nv", r"Não iria votar|Não [Vv]otaria"), ("ns", r"Nenhum deles|N[Ss]\b|Não sabe")]


def ler_intercampus(L: list[str]) -> dict | None:
    """A tabela «em que partido votaria?»: a percentagem está na linha a seguir ao nome. A Intercampus não distribui os indecisos."""
    i = next((k for k, l in enumerate(L) if re.search(r"em que partido\s*votaria", l)), None)
    if i is None:
        return None
    r: dict[str, float] = {}
    for k in range(i, min(i + 75, len(L) - 1)):
        l = L[k].strip()
        if l.startswith("Base"):
            break
        for p, rx in LINHAS_INTERCAMPUS:
            if re.match(rx, l):
                v = re.findall(r"(?<![\w-])\d{1,2}(?:[.,]\d)?(?!\d)", L[k + 1])
                if v:
                    r[p] = _n(v[0])
                break
    if "ns" not in r:
        return None
    ns, nv = r.pop("ns"), r.pop("nv", None)
    r["OBN"] = round(r.pop("outro", 0) + r.pop("bn", 0), 1)
    return {"v": r, "ns": ns, **({"nv": nv} if nv else {}), "distribuidos": False}


CLIENTES = [("CM / CMTV", ["CMTV", "Correio da Manhã", "Jornal de Negócios", "News Now"]), ("DN - Diário|Diário de Notícias", ["Diário de Notícias"]), ("Folha Nacional", ["Folha Nacional"]),
            ("Impresa", ["SIC", "Expresso"]), ("RTP, Antena 1", ["RTP", "Antena 1", "Público"]), ("TVI ?, CNN Portugal, O SOL", ["TVI", "CNN Portugal", "Sol"]), ("Movimento Reconquista", ["Movimento Reconquista"]), ("TVI, CNN Portugal, JN, TSF", ["TVI", "CNN Portugal", "Jornal de Notícias", "TSF"])]


def ficha(L: list[str]) -> dict:
    """O formulário de depósito da ERC, igual para todas as empresas: quem encomendou, quando, a quantas pessoas, como, com que taxa de resposta e margem de erro."""
    t = "\n".join(L)

    def entre(a: str, b: str) -> str:
        m = re.search(a + r"(.*?)" + b, t, re.S)
        return m[1] if m else ""

    r: dict = {}
    c = re.sub(r"\s+", " ", entre(r"A identificação do cliente”?\s*\n", r"\n\s*6\. ")).strip(" .")
    if c:
        r["cliente"] = next((v for rx, v in CLIENTES if re.search(rx, c)), [x.strip() for x in re.split(r",| / ", c) if x.strip()])
    if m := re.search(r"8\.1\. Número de pessoas inquiridas:\s*(\d[\d ]*)", t):
        r["pessoas"] = int(m[1].replace(" ", ""))
    dias = sorted((int(c), int(b), int(a)) for a, b, c in re.findall(r"(\d{1,2})\s*/\s*(\d{1,2})\s*/\s*(20\d\d)", entre(r"9\.4\. Data", r"10\. Resultados")))
    if dias:
        r["campo"] = ["%d-%02d-%02d" % dias[0], "%d-%02d-%02d" % dias[-1]]
    if m := re.search(r"=\s*(\d{1,3}(?:[.,]\d+)?)\s*%", entre(r"8\.6\. Taxa", r"8\.6\.1")):
        r["resposta"] = _n(m[1])
    modo = entre(r"9\.1\. T", r"9\.2\. ")
    if modo:
        r["modo"] = "telefone e online" if "Telefone" in modo and "Internet" in modo else "telefone" if "Telefone" in modo else "online" if "Internet" in modo else "presencial" if "CAPI" in modo else None
    if m := re.search(r"Margem de erro global:\s*(\d+(?:[.,]\d+)?)\s*%", t):
        r["erro"] = _n(m[1])
    return {k: v for k, v in r.items() if v}


CAMPOS = ("campo", "modo", "cliente", "pessoas", "erro", "resposta")
LEITORES = {"Pitagórica": ler_pitagorica, "Aximage": ler_aximage, "Intercampus": ler_intercampus}


def soma_certa(s: dict, folga: float = 1.0) -> bool:
    """As percentagens, com os indecisos e quem não votaria quando não foram retirados, têm de somar 100."""
    return len(s["v"]) >= 8 and abs(sum(s["v"].values()) + (0 if s["distribuidos"] else (s["ns"] or 0) + s.get("nv", 0)) - 100) <= folga


def ler_deposito(http: Cliente, x: dict) -> dict | None:
    """Os resultados de um depósito, se se conseguirem ler e baterem certo."""
    ler = LEITORES.get(x["e"])
    if not ler:
        return None
    pagina = http.obter(x["u"]).texto
    r, f = None, {}
    for h, nome in re.findall(r'<a[^>]+href="([^"]*download\.php\?fd[^"]*)"[^>]*>(.*?)</a>', pagina, re.S):
        if re.search(r"amostra|question|ecr|frequ", nome, re.I):
            continue
        pdf = http.obter(html.unescape(h) if h.startswith("http") else SITIO + "/" + html.unescape(h).lstrip("/")).conteudo
        if not pdf.startswith(b"%PDF"):
            continue
        L = _texto(pdf)
        if "FICHA TÉCNICA PARA O DEPÓSITO" in " ".join(L[:6]).upper():
            f = ficha(L)
        else:
            r = r or ler(L)
    if not r or not soma_certa(r) or any(k not in f for k in CAMPOS):
        return None
    return {"n": x["n"], **f, **r}


# ---------------------------------------------------------------- recolher

def interessa(x: dict, tambem: tuple | list = ()) -> bool:
    return x["n"] in tambem or not FORA.search(x["t"])


COLUNAS = {"PPD/PSD.CDS-PP": "AD", "PPD/PSD.CDS-PP.PPM": "AD", "PS": "PS", "CH": "CH", "IL": "IL", "L": "L", "PCP-PEV": "CDU", "B.E.": "BE", "PAN": "PAN"}


def eleicao() -> dict:
    """O resultado oficial da última eleição legislativa, em percentagem dos votantes, com os brancos e os nulos em «OBN» como nas sondagens."""
    e = json.loads((RAIZ / "data" / "eleicoes" / "legislativas.json").read_text(encoding="utf-8"))["eleicoes"][-1]
    v = dict.fromkeys(PARTIDOS, 0)
    for lista, n in e["total"]["votos"].items():
        v[COLUNAS.get(lista, "OBN")] += n
    v["OBN"] += e["total"]["brancos"] + e["total"]["nulos"]
    return {"data": e["data"], "votantes": e["total"]["votantes"], "v": {p: round(100 * n / e["total"]["votantes"], 2) for p, n in v.items()}}


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    cat = json.loads(CATALOGO.read_text(encoding="utf-8"))
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {"depositos": [], "sondagens": [], "por_ler": []}
    http = http or Cliente(tempo_limite=60)
    ano = datetime.now(timezone.utc).year
    vistos = {x["u"]: x for x in antes["depositos"]}  # há cinco números repetidos no registo da ERC
    n_antes = len(vistos)
    for y in ([ano, ano - 1] if not forcar else range(2011, ano + 1)):
        for u in (f"{SITIO}/pt/depositos/deposito-{y}/", f"{SITIO}/pt/depositos/depositos-{y}/"):
            novos = depositos(http.obter(u).texto, y)
            if novos:
                for x in novos:
                    vistos[x["u"]] = {**x, "d": x["d"] or vistos.get(x["u"], {}).get("d")}
                break
    lidas = {s["n"]: s for s in antes["sondagens"]}
    lidas.update({s["n"]: s for s in cat["sondagens"]})
    por_ler: list[str] = []
    for x in sorted(vistos.values(), key=lambda x: x["n"]):
        if x["n"] in lidas or x["n"] <= cat["desde"] or x["n"] in cat["sem_legislativas"] or not interessa(x, cat["tambem"]):
            continue
        s = ler_deposito(http, x)
        if s:
            lidas[x["n"]] = {**s, **cat["correcoes"].get(x["n"], {})}
        else:
            por_ler.append(x["n"])
            print(f"Sondagens: falta ler à mão o depósito {x['n']} ({x['e']}, «{x['t']}»): {x['u']}")
    d = {"fonte": "ERC - Entidade Reguladora para a Comunicação Social, depósito de sondagens (Lei n.º 10/2000)", "pagina": SITIO + "/pt/depositos/",
         "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "partidos": PARTIDOS, "eleicao": eleicao(),
         "depositos": sorted(vistos.values(), key=lambda x: (x["n"], x["u"])), "sondagens": sorted(lidas.values(), key=lambda s: s["n"]), "por_ler": por_ler}
    if not forcar and len(vistos) == n_antes and [s["n"] for s in d["sondagens"]] == [s["n"] for s in antes["sondagens"]] and por_ler == antes["por_ler"]:
        return False
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True


def conferir(d: dict) -> None:
    nums = {x["n"] for x in d["depositos"]}
    if abs(sum(d["eleicao"]["v"].values()) - 100) > 0.1:
        raise ValueError("Sondagens: o resultado das eleições não soma 100")
    if len({x["u"] for x in d["depositos"]}) != len(d["depositos"]) or len(d["depositos"]) < 1379:
        raise ValueError(f"Sondagens: {len(d['depositos'])} depósitos")
    for s in d["sondagens"]:
        if s["n"] not in nums:
            raise ValueError(f"Sondagens: {s['n']} não está no registo da ERC")
        if not soma_certa(s, 1.6):
            raise ValueError(f"Sondagens: {s['n']} soma {sum(s['v'].values()):.1f}")
        for k in CAMPOS:
            if s.get(k) in (None, ""):
                raise ValueError(f"Sondagens: {s['n']} sem {k}")
