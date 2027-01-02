"""Exames nacionais: provas finais do 9.º ano e exames do secundário, por disciplina, concelho e escola (Júri Nacional de Exames).

Duas fontes, as duas do Júri Nacional de Exames (JNE):

- as bases de dados (Access) que a Direção-Geral da Educação publica, uma por ano e por nível de ensino, com uma linha por prova
  realizada, sem nomes: dão as médias por concelho, escola e sexo, e a nota que o aluno levava da escola;
- os resumos homologados em PDF, publicados logo em julho: dão a média, as negativas e a distribuição das notas de cada exame no ano
  mais recente, antes de a base de dados sair.

Entram as provas nacionais da 1.ª fase (até 2014, no 9.º ano, a 1.ª chamada) de todos os alunos que as fizeram, a mesma população dos
resumos oficiais. Um concelho ou uma escola só tem média numa disciplina com MINIMO provas ou mais.

Notas: no secundário, de 0 a 20 valores (a fonte usa 0 a 200 pontos); no 9.º ano, de 0 a 100 pontos. Negativa: menos de 9,5 valores
(95 pontos) no secundário e menos de 50 pontos (níveis 1 e 2) no 9.º ano.

Saída: data/temas/exames.json (o país) e data/temas/exames-escolas.json (concelhos e escolas).
"""

from __future__ import annotations

import csv
import io
import json
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "exames.json"
SAIDA_ESCOLAS = RAIZ / "data" / "temas" / "exames-escolas.json"
DGE = "https://www.dge.mec.pt"
BASES = DGE + "/relatoriosestatisticas-0"
EDUQA = "https://eduqa.pt"
RESUMOS = EDUQA + "/provas-e-exames/"
MINIMO = 5
# As provas do 9.º ano que se leem das bases de dados; mudaram de código em 2012
BASICO = {"91": "Português", "92": "Matemática"}
# As que só vêm do resumo oficial: nas bases de dados, a pontuação destas provas está noutra escala desde 2022
SO_RESUMO = {"93": "Português Língua Não Materna (A2)", "94": "Português Língua Não Materna (B1)"}
CODIGO_ANTIGO = {"22": "91", "23": "92"}
# Nomes por extenso dos exames do secundário que a fonte abrevia
NOMES = {
    "835": "Matemática Aplicada às Ciências Sociais", "547": "Espanhol (iniciação)", "847": "Espanhol (continuação)", "848": "Mandarim (iniciação)",
    "849": "Italiano (iniciação)", "138": "Português Língua Segunda", "839": "Português Língua Não Materna",
}

# Os concelhos dos Açores (19) e da Madeira (22): código da fonte → código do site. Os nomes mudam de ano para ano («Lages», «Vila Praia da
# Vitória») e há dois repetidos (Calheta e Lagoa), por isso não se procuram pelo nome.
ILHAS = {
    "1901": "4301", "1902": "4501", "1903": "4401", "1904": "4502", "1905": "4302", "1911": "4901", "1912": "4701", "1913": "4801", "1914": "4601", "1915": "4602",
    "1916": "4802", "1917": "4603", "1921": "4201", "1922": "4202", "1923": "4203", "1924": "4204", "1925": "4205", "1926": "4206", "1927": "4101", "2201": "3101",
    "2202": "3102", "2203": "3103", "2204": "3104", "2205": "3105", "2206": "3106", "2207": "3201", "2208": "3107", "2209": "3108", "2210": "3109", "2211": "3110",
}


class DadosIncompletos(ValueError):
    pass


# ── as bases de dados ────────────────────────────────────────────────────────

def leitor() -> None:
    """O programa que lê ficheiros Access (mdbtools). Na recolha automática instala-se só quando há uma base nova para ler."""
    if shutil.which("mdb-export"):
        return
    if os.environ.get("GITHUB_ACTIONS"):
        subprocess.run(["sudo", "apt-get", "install", "-y", "-qq", "mdbtools"], check=True, timeout=300)
    if not shutil.which("mdb-export"):
        raise RuntimeError("falta o programa mdbtools, que lê as bases de dados dos exames")


def tabela(ficheiro: Path, nome: str) -> list[dict[str, str]]:
    r = subprocess.run(["mdb-export", str(ficheiro), nome], capture_output=True, check=True, timeout=600)
    return list(csv.DictReader(io.StringIO(r.stdout.decode("utf-8"))))


def tabelas(ficheiro: Path) -> list[str]:
    return [t for t in subprocess.run(["mdb-tables", "-1", str(ficheiro)], capture_output=True, text=True, check=True, timeout=60).stdout.split("\n") if t]


def codigos_do_site() -> set[str]:
    return set(re.findall(r'codigo: "(\d{4})", nome:', (RAIZ / "web" / "lib" / "mapaConcelhos.ts").read_text(encoding="utf-8")))


def codigo_concelho(distrito: str, concelho: str) -> str | None:
    """O código do concelho no site: no continente é o da fonte; nos Açores e na Madeira a fonte tem códigos próprios."""
    return None if distrito == "99" else ILHAS[distrito + concelho] if distrito in ("19", "22") else distrito + concelho


def escola_de(ficha: dict, nivel: str) -> str:
    """A identificação de uma escola: o código das estatísticas da educação, igual nos dois níveis de ensino e na página das escolas. A
    fonte só o traz desde 2015; até aí, o código da escola nos exames, que se troca quando se souber o outro."""
    return (ficha.get("CodDGEEC") or "").strip() or nivel + ficha["Escola"]


def tipo_de(ficha: dict) -> str | None:
    """Pública («pub») ou privada («pri»). A fonte dá como privados os centros da Casa Pia de Lisboa, que é um instituto público, e deixa
    algumas escolas sem esta informação."""
    if "casa pia" in ficha["Descr"].lower():
        return "pub"
    return {"PRI": "pri", "PUB": "pub"}.get((ficha.get("PubPriv") or "").strip().upper())


def inteiro(x: str | None) -> int | None:
    try:
        return int(float(x)) if x not in (None, "") else None
    except ValueError:
        return None


def media(soma: float, n: int, nivel: str) -> float:
    """Média com duas casas: em valores no secundário e em pontos no 9.º ano."""
    return round(soma / n / (10 if nivel == "s" else 1), 2)


def ler_base(ficheiro: Path, nivel: str, ano: int) -> dict:
    """Os totais de um ano: {nac, hist, sexo, interna, concelhos, escolas}. Sem pontos (9.º ano de 2009 a 2011), a média fica em falta."""
    nomes = tabelas(ficheiro)
    provas = {r.get("Exame") or r.get("Prova"): r for r in tabela(ficheiro, "tblExames" if "tblExames" in nomes else "tblProvas")}
    terras = {(r["Distrito"], r["Concelho"]): codigo_concelho(r["Distrito"], r["Concelho"]) for r in tabela(ficheiro, "tblCodsConcelho")}
    fichas = {r["Escola"]: r for r in tabela(ficheiro, "tblEscolas")}
    nac: dict[str, list] = defaultdict(lambda: [0, 0.0, 0, 0])      # n, soma, negativas, com pontos
    hist: dict[str, list[int]] = defaultdict(lambda: [0] * 21)
    sexo: dict[str, dict[str, list]] = defaultdict(lambda: {"F": [0, 0.0], "M": [0, 0.0]})
    interna: dict[str, list] = defaultdict(lambda: [0, 0, 0, 0, 0, 0])  # secundário: n, soma da nota da escola e do exame, e quantos desceram, mantiveram e subiram
    fluxo: dict[str, list[list[int]]] = defaultdict(lambda: [[0] * 5 for _ in range(5)])  # 9.º ano: nível da escola × nível da prova
    con: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(lambda: [0, 0.0]))
    esc: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(lambda: [0, 0.0]))
    for r in tabela(ficheiro, f"tblHomologa_{ano}"):
        if (r.get("Fase") or r.get("Chamada")) != "1":
            continue
        cod = r.get("Exame") or r.get("Prova")
        if nivel == "b":
            cod = CODIGO_ANTIGO.get(cod, cod) if ano < 2012 else cod
            if cod not in BASICO:
                continue
            nv, pontos = inteiro(r["ExamNivel"]), inteiro(r.get("ExamPontos"))
            if nv is None or not 1 <= nv <= 5:
                continue
            negativa = nv < 3
        else:
            if (provas.get(cod) or {}).get("TipoExame", "N") not in ("N", ""):
                continue
            pontos = inteiro(r["Class_Exam"])
            if pontos is None:
                continue
            negativa = pontos < 95
        x = nac[cod]
        x[0] += 1
        x[2] += negativa
        ficha = fichas.get(r.get("EscolaInsc") or r["Escola"])
        terra = terras.get((ficha["Distrito"], ficha["Concelho"])) if ficha else None
        if nivel == "b":
            da_escola = inteiro(r.get("FreqNivel"))
            if r["TipoAluno"] == "I" and da_escola and 1 <= da_escola <= 5:
                fluxo[cod][da_escola - 1][nv - 1] += 1
        else:
            da_escola = inteiro(r.get("CIF"))
            if r["Interno"] == "S" and da_escola and 0 < da_escola <= 20:
                i = interna[cod]
                i[0] += 1
                i[1] += da_escola * 10
                i[2] += pontos
                # A nota da escola é um número inteiro: compara-se com a do exame arredondada às unidades
                no_exame = (pontos + 5) // 10
                i[3 if no_exame < da_escola else 4 if no_exame == da_escola else 5] += 1
        if pontos is None:
            continue
        x[1] += pontos
        x[3] += 1
        hist[cod][min(20, pontos // (10 if nivel == "s" else 5))] += 1
        if r["Sexo"] in ("F", "M"):
            s = sexo[cod][r["Sexo"]]
            s[0] += 1
            s[1] += pontos
        for onde, k in ((con, terra), (esc, escola_de(ficha, nivel) if ficha and terra else None)):
            if k:
                onde[k][cod][0] += 1
                onde[k][cod][1] += pontos
    out = {
        "nomes": {c: (BASICO[c] if nivel == "b" else NOMES.get(c) or limpar_nome(provas[c]["Descr"])) for c in nac},
        "nac": {c: [n, media(s, p, nivel) if p == n else None, neg] for c, (n, s, neg, p) in nac.items()},
        "hist": {c: h for c, h in hist.items() if nac[c][3] == nac[c][0]},
        "sexo": {c: [v["F"][0], media(v["F"][1], v["F"][0], nivel), v["M"][0], media(v["M"][1], v["M"][0], nivel)] for c, v in sexo.items() if v["F"][0] >= MINIMO and v["M"][0] >= MINIMO},
        "interna": {c: [n, media(a, n, nivel), media(b, n, nivel), *q] for c, (n, a, b, *q) in interna.items() if n >= 100} if nivel == "s" else dict(fluxo),
        "concelhos": {k: {c: [n, media(s, n, nivel)] for c, (n, s) in v.items() if n >= MINIMO} for k, v in con.items()},
        "escolas": {},
    }
    for f in fichas.values():
        k = escola_de(f, nivel)
        if k not in esc or k in out["escolas"]:
            continue
        out["escolas"][k] = {
            "n": re.sub(r"\s+", " ", f["Descr"]).strip(), "c": terras[(f["Distrito"], f["Concelho"])], "t": tipo_de(f),
            "e": {c: [n, media(s, n, nivel)] for c, (n, s) in esc[k].items() if n >= MINIMO},
        }
    # O código da escola nos exames e o das estatísticas da educação, para juntar os anos em que a fonte só tinha o primeiro
    out["codigos"] = {nivel + f["Escola"]: escola_de(f, nivel) for f in fichas.values() if (f.get("CodDGEEC") or "").strip()}
    return out


def limpar_nome(t: str) -> str:
    return re.sub(r"\s*\((?:iniciação|continuação)? ?-?bienal\)", "", re.sub(r"\s+", " ", t)).strip()


# ── os resumos em PDF ────────────────────────────────────────────────────────

LINHA_SEC = re.compile(r"^(?:\d\d/\d\d\s+\d\d:\d\d\s+)?(\d{3})\s+(.+?)\s+(20\d\d):\s+(\d+)\s+(\d+)\s+(\d+)\s+\d+%\s+(\d+)$")
LINHA_BAS = re.compile(r"^(?:\d\d/\d\d\s+)?(\d\d)\s+(.+?)\s+(20\d\d):\s+(\d+)\s+(\d+)\s")
SEGUINTE_SEC = re.compile(r"^(?:\d\d:\d\d\s+)?(20\d\d):\s+(\d+)\s+(\d+)\s+(\d+)\s+\d+%\s+(\d+)$")
SEGUINTE_BAS = re.compile(r"^(20\d\d):\s+(\d+)\s+(\d+)\s")


def ler_resumo(paginas: list[str], nivel: str) -> dict[int, dict[str, list]]:
    """{ano: {exame: [provas, média]}} do quadro oficial, que traz o ano e o anterior."""
    out: dict[int, dict[str, list]] = defaultdict(dict)
    atual = None
    div = 10 if nivel == "s" else 1
    for linha in (l.strip() for p in paginas for l in p.split("\n")):
        linha = re.sub(r"\s+", " ", linha)
        if m := (LINHA_SEC if nivel == "s" else LINHA_BAS).match(linha):
            atual, g = m.group(1), m.groups()
            out[int(g[2])][atual] = [int(g[4]), int(g[6]) / div] if nivel == "s" else [int(g[3]), int(g[4])]
        elif atual and (m := (SEGUINTE_SEC if nivel == "s" else SEGUINTE_BAS).match(linha)):
            g = m.groups()
            out[int(g[0])][atual] = [int(g[2]), int(g[4]) / div] if nivel == "s" else [int(g[1]), int(g[2])]
            atual = None
    return dict(out)


CABECA = re.compile(r"(\d{2,3}) (.+?) 1ª Fase Provas: (\d+)(?: Negativas: (\d+))? Média: (\d+) Desvio: (\d+)")


def _juntar(letras: list[dict], folga: int) -> list[tuple[float, list[dict]]]:
    """Agrupa os algarismos pela posição horizontal do centro."""
    g: list[list] = []
    for c in sorted(letras, key=lambda c: c["x0"] + c["x1"]):
        x = (c["x0"] + c["x1"]) / 2
        if g and x - g[-1][0] <= folga:
            g[-1][1].append(c)
        else:
            g.append([x, [c]])
    return [(x, v) for x, v in g]


def ler_distribuicao(letras: list[dict], texto: str) -> tuple[str, dict] | None:
    """Uma página da distribuição das notas: o número de provas de cada classe está escrito por cima da barra, ao alto, e o início da
    classe por baixo do eixo, com os algarismos empilhados. A soma das classes tem de dar o número de provas do cabeçalho."""
    m = CABECA.search(texto)
    if not m:
        return None
    nums = [c for c in letras if c["text"].isdigit() and 75 < c["top"] < 555]
    alto, pe = [c for c in nums if not c["upright"]], [c for c in nums if c["upright"]]
    esquerda = min(c["x0"] for c in pe)
    eixo_y = [c for c in pe if c["x0"] < esquerda + 22 and c["x0"] < min(a["x0"] for a in alto)]
    base, direita = max(c["top"] for c in eixo_y), max(c["x1"] for c in eixo_y)
    classes = [(x, int("".join(c["text"] for c in sorted(v, key=lambda c: (round(c["top"]), c["x0"]))))) for x, v in _juntar([c for c in pe if c["top"] > base + 4 and c["x0"] > direita + 2], 4)]
    h: dict[int, int] = {}
    for x, v in _juntar(alto, 3):
        perto = min(classes, key=lambda k: abs(k[0] - x))
        if abs(perto[0] - x) > 16 or perto[1] in h:
            raise DadosIncompletos(f"{m[1]}: uma barra sem classe")
        h[perto[1]] = int("".join(c["text"] for c in sorted(v, key=lambda c: -c["top"])))
    if sum(h.values()) != int(m[3]):
        raise DadosIncompletos(f"{m[1]}: as classes somam {sum(h.values())} e as provas são {m[3]}")
    return m[1], {"n": int(m[3]), "neg": int(m[4]) if m[4] else None, "media": int(m[5]), "classes": h}


def distribuicoes(paginas: list[tuple[list[dict], str]], nivel: str, medias: dict[str, list]) -> dict[str, dict]:
    """{exame: {n, media, neg, hist}} do ano mais recente, com a média do exame do quadro oficial.

    Nas línguas, a distribuição é só da componente escrita: a média não é a do exame e o histograma fica de fora."""
    passo, div = (10, 10) if nivel == "s" else (5, 1)
    out: dict[str, dict] = {}
    for letras, texto in paginas:
        lida = ler_distribuicao(letras, texto)
        if not lida or lida[0] not in medias or (nivel == "b" and lida[0] not in {**BASICO, **SO_RESUMO}):
            continue
        cod, d = lida
        n, m = medias[cod]
        if d["n"] != n:
            raise DadosIncompletos(f"{cod}: {d['n']} provas na distribuição e {n} no quadro")
        inteira = abs(d["media"] / div - m) < 0.051 if nivel == "s" else d["media"] == m
        item: dict = {"n": n, "media": m}
        if inteira and max(d["classes"]) == passo * 20:
            hist = [d["classes"].get(k * passo, 0) for k in range(21)]
            abaixo = sum(hist[:9 if nivel == "s" else 10])
            # A classe de 90 a 99 pontos tem negativas (até 94) e positivas: o número oficial tem de cair dentro dela
            neg = d["neg"] if d["neg"] is not None else 0 if abaixo == 0 else None
            if neg is None or not (abaixo <= neg <= abaixo + hist[9] if nivel == "s" else neg == abaixo):
                raise DadosIncompletos(f"{cod}: {d['neg']} negativas não batem certo com a distribuição")
            item |= {"neg": neg, "hist": hist}
        out[cod] = item
    return out


def paginas_pdf(conteudo: bytes) -> list[tuple[list[dict], str]]:
    import pdfplumber

    with pdfplumber.open(io.BytesIO(conteudo)) as d:
        return [(p.chars, p.extract_text() or "") for p in d.pages]


# ── juntar tudo ──────────────────────────────────────────────────────────────

def vazio() -> tuple[dict, dict]:
    nivel = lambda: {"nomes": {}, "serie": {}, "interna": {}, "base": None, "recente": None}  # noqa: E731
    return {"s": nivel(), "b": nivel()}, {"escolas": {}, "concelhos": {}}


def _por(lista: list[list], ano: int, valores: list) -> list[list]:
    """Junta ou troca o valor de um ano numa série [[ano, …], …], sempre por ordem."""
    return sorted([x for x in lista if x[0] != ano] + [[ano, *valores]])


def juntar_base(pais: dict, locais: dict, nivel: str, ano: int, b: dict) -> None:
    """Junta um ano das bases de dados. As médias por sexo e o histograma são só do ano mais recente."""
    p = pais[nivel]
    for c, v in b["nac"].items():
        p["serie"][c] = _por(p["serie"].get(c, []), ano, v)
        if c not in p["nomes"] or ano >= (p["base"] or {}).get("ano", 0):
            p["nomes"][c] = b["nomes"][c]
    if ano >= (p["base"] or {}).get("ano", 0):
        p["base"] = {"ano": ano, "hist": b["hist"], "sexo": b["sexo"], "escolas": len(b["escolas"])}
    for c, v in b["interna"].items():
        p["interna"][c] = _por(p["interna"].get(c, []), ano, v if nivel == "s" else [sum(v, [])])
    for k, v in b["concelhos"].items():
        d = locais["concelhos"].setdefault(k, {}).setdefault(nivel, {})
        for c, x in v.items():
            d[c] = _por(d.get(c, []), ano, x)
    for antigo, novo in b["codigos"].items():
        if e := locais["escolas"].pop(antigo, None):
            unir(locais["escolas"].setdefault(novo, {"ate": 0}), e)
    for k, f in b["escolas"].items():
        if not f["e"]:
            continue
        e = locais["escolas"].setdefault(k, {"ate": 0})
        if ano >= e["ate"]:
            e |= {"n": f["n"], "c": f["c"], "t": f["t"] or e.get("t"), "ate": ano}
        d = e.setdefault(nivel, {})
        for c, x in f["e"].items():
            d[c] = _por(d.get(c, []), ano, x)


def unir(e: dict, outra: dict) -> None:
    """Junta a uma escola os anos que estavam com outra identificação. Se as duas tiverem o mesmo ano, somam-se as provas."""
    if outra["ate"] >= e["ate"]:
        e |= {k: outra[k] for k in ("n", "c", "ate")} | {"t": outra["t"] or e.get("t")}
    for nivel in "sb":
        for c, serie in outra.get(nivel, {}).items():
            d = e.setdefault(nivel, {})
            for ano, n, m in serie:
                x = next((v for v in d.get(c, []) if v[0] == ano), None)
                d[c] = _por(d.get(c, []), ano, [n + x[1], round((n * m + x[1] * x[2]) / (n + x[1]), 2)] if x else [n, m])


def juntar_resumo(pais: dict, nivel: str, quadro: dict[int, dict[str, list]], dist: dict[str, dict], ano: int) -> None:
    """Junta o resumo oficial de um ano que ainda não tem base de dados. O ano anterior entra se também faltar."""
    p = pais[nivel]
    ultimo = (p["base"] or {}).get("ano", 0)
    for a, provas in quadro.items():
        if a <= ultimo:
            continue
        for c, (n, m) in provas.items():
            if nivel == "b" and c not in BASICO:
                continue
            antigo = next((x for x in p["serie"].get(c, []) if x[0] == a), None)
            neg = dist.get(c, {}).get("neg") if a == ano else antigo[3] if antigo else None
            p["serie"][c] = _por(p["serie"].get(c, []), a, [n, m, neg])
    if ano > ultimo and ano >= (p["recente"] or {}).get("ano", 0):
        antes = quadro.get(ano - 1, {})
        p["recente"] = {"ano": ano, "provas": {c: {**v, "antes": antes.get(c)} for c, v in dist.items()}}
        p["nomes"] |= {c: n for c, n in SO_RESUMO.items() if nivel == "b" and c in dist}


def conferir(pais: dict, locais: dict) -> None:
    for nivel, exames, escolas, minimo in (("s", ("639", "635", "702", "715", "623"), 550, 9000), ("b", ("91", "92"), 1000, 70000)):
        p = pais[nivel]
        if not p["base"]:
            raise DadosIncompletos(f"{nivel}: sem base de dados")
        for c in exames:
            s = p["serie"].get(c) or []
            if len(s) < 15:
                raise DadosIncompletos(f"{c}: só {len(s)} anos")
            for ano, n, m, neg in s:
                if n < (minimo if c != "623" else 5000) or (m is not None and not (5 < m < 17 if nivel == "s" else 25 < m < 85)) or (neg is not None and not 0 <= neg <= n):
                    raise DadosIncompletos(f"{c} em {ano}: valores estranhos ({n}, {m}, {neg})")
        com = sum(1 for e in locais["escolas"].values() if any(v[-1][0] == p["base"]["ano"] for v in e.get(nivel, {}).values()))
        if p["base"]["escolas"] < escolas or com < escolas * 0.8:
            raise DadosIncompletos(f"{nivel}: escolas a menos ({p['base']['escolas']}, {com})")
    if sum(1 for v in locais["concelhos"].values() if v.get("b")) < 300 or set(locais["concelhos"]) - codigos_do_site():
        raise DadosIncompletos("concelhos a menos ou com um código estranho")


# ── procurar ficheiros novos ─────────────────────────────────────────────────

def bases_publicadas(html: str) -> dict[tuple[str, int], str]:
    """{(nível, ano): endereço} das bases de dados na página da Direção-Geral da Educação."""
    out: dict[tuple[str, int], str] = {}
    for u in re.findall(r'href="([^"]+\.(?:zip|mdb|accdb))"', html, re.I):
        nome = u.rsplit("/", 1)[-1].lower()
        m = re.search(r"(enes|eneb)", nome)
        a = re.search(r"20\d\d", nome)
        if m and a and not re.search(r"s[ií]ntese|inscri", nome):
            out.setdefault(("s" if m[1] == "enes" else "b", int(a[0])), u if u.startswith("http") else DGE + u)
    return out


def resumos_publicados(html: str) -> dict[tuple[str, int], str]:
    """{(nível, ano): página} dos resultados da 1.ª fase no sítio do Instituto de Educação, Qualidade e Avaliação."""
    out: dict[tuple[str, int], str] = {}
    for u in re.findall(r'href="(https://eduqa\.pt/resultados-d[^"]+)"', html):
        m = re.search(r"(secundario|basico)-(20\d\d)-1-a-fase", u)
        if m:
            out.setdefault(("s" if m[1] == "secundario" else "b", int(m[2])), u)
    return out


def abrir(conteudo: bytes, pasta: Path) -> Path:
    if conteudo[:2] != b"PK":
        f = pasta / "base.mdb"
        f.write_bytes(conteudo)
        return f
    with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
        dentro = [i for i in z.infolist() if i.filename.lower().endswith((".mdb", ".accdb"))]
        if len(dentro) != 1 or dentro[0].file_size > 400_000_000:
            raise DadosIncompletos(f"o ficheiro não tem uma base de dados: {[i.filename for i in z.infolist()][:5]}")
        f = pasta / ("base" + Path(dentro[0].filename).suffix.lower())
        with z.open(dentro[0]) as de, f.open("wb") as para:
            shutil.copyfileobj(de, para)
        return f


def ler_pdfs(http: Cliente, pagina: str, nivel: str) -> tuple[dict[int, dict[str, list]], dict[str, dict]]:
    ligacoes = re.findall(r'href="(https://eduqa\.pt/[^"]+\.pdf)"', http.obter(pagina).texto)
    quadro_u = next((u for u in ligacoes if re.search(r"resumo|medias", u, re.I)), None)
    dist_u = next((u for u in ligacoes if re.search(r"distrib", u, re.I)), None)
    if not quadro_u or not dist_u:
        raise DadosIncompletos(f"a página dos resultados não tem os dois quadros: {ligacoes[:4]}")
    quadro = ler_resumo([t for _, t in paginas_pdf(http.obter(quadro_u).conteudo)], nivel)
    return quadro, distribuicoes(paginas_pdf(http.obter(dist_u).conteudo), nivel, quadro[max(quadro)])


def gravar(pais: dict, locais: dict, lidos: dict, agora: str, mudou: bool, antes: dict) -> None:
    from .parlamento import _gravar

    _gravar(SAIDA_ESCOLAS, {"concelhos": dict(sorted(locais["concelhos"].items())), "escolas": dict(sorted(locais["escolas"].items()))})
    _gravar(SAIDA, {
        "atualizado": agora if mudou or not antes else antes["atualizado"], "verificado": agora,
        "fonte": "Júri Nacional de Exames", "urls": {"bases": BASES, "resumos": RESUMOS}, "minimo": MINIMO, "lidos": lidos, **pais,
    })


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    """Procura uma base de dados ou um resumo que ainda não tenha sido lido. Uma vez por semana, porque saem uma vez por ano."""
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if antes and not forcar and (agora - datetime.fromisoformat(antes["verificado"].replace("Z", "+00:00"))).days < 7:
        print("Exames nacionais: verificados há menos de uma semana.")
        return False
    http = cliente or Cliente(tempo_limite=180)
    if antes:
        pais, locais = {n: antes[n] for n in "sb"}, json.loads(SAIDA_ESCOLAS.read_text(encoding="utf-8"))
    else:
        pais, locais = vazio()
    lidos: dict[str, str] = dict(antes.get("lidos", {}))
    mudou = False
    for (nivel, ano), u in sorted(bases_publicadas(http.obter(BASES).texto).items()):
        if lidos.get(f"{nivel}{ano}") == u:
            continue
        leitor()
        http.esperar(10)  # a pausa que o sítio pede aos robôs
        with tempfile.TemporaryDirectory() as t:
            juntar_base(pais, locais, nivel, ano, ler_base(abrir(http.obter(u, tamanho_maximo=80_000_000).conteudo, Path(t)), nivel, ano))
        lidos[f"{nivel}{ano}"], mudou = u, True
        print(f"Exames nacionais: base de dados de {ano} ({'secundário' if nivel == 's' else '9.º ano'}).")
    for (nivel, ano), u in sorted(resumos_publicados(http.obter(RESUMOS).texto).items()):
        if lidos.get(f"{nivel}{ano}r") == u or ano <= (pais[nivel]["base"] or {}).get("ano", 0):
            continue
        quadro, dist = ler_pdfs(http, u, nivel)
        juntar_resumo(pais, nivel, quadro, dist, ano)
        lidos[f"{nivel}{ano}r"], mudou = u, True
        print(f"Exames nacionais: resumo de {ano} ({'secundário' if nivel == 's' else '9.º ano'}).")
    conferir(pais, locais)
    gravar(pais, locais, lidos, agora.strftime("%Y-%m-%dT%H:%M:%SZ"), mudou, antes)
    if not mudou:
        print("Exames nacionais: sem ficheiros novos.")
    return mudou

