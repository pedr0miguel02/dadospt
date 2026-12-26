"""Publicidade institucional do Estado (página /comunicacao-social): cada campanha comunicada à ERC, quem pagou e o que recebeu cada órgão.

A Lei n.º 95/2015 obriga as entidades públicas a comunicar à ERC a publicidade que compram. A ERC publica um relatório por mês e um por ano, em PDF:
  https://www.erc.pt/pt/estudos/publicidade--/relatorio-sobre-publicidade-institucional-do-estado-/
Os totais dos anos vêm dos relatórios anuais (catalogo/publicidade-estado.json). As campanhas vêm dos relatórios mensais, desde janeiro de 2021, que trazem
o plano de meios de cada uma. Cada PDF lê‑se uma única vez: os meses já guardados não se voltam a pedir. A soma das linhas de cada campanha tem de dar o total
que a ERC publica; as poucas correções estão no catálogo, com o motivo.
Saída: data/temas/publicidade-estado.json (e data/publicidade-estado-relatorios.json, com o que se leu de cada relatório).
"""

from __future__ import annotations

import io
import json
import re
import unicodedata
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote, unquote
from html import unescape

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "publicidade-estado.json"
BRUTO = RAIZ / "data" / "publicidade-estado-relatorios.json"  # o que se leu de cada PDF, para não os voltar a pedir
CATALOGO = RAIZ / "catalogo" / "publicidade-estado.json"
SITIO = "https://www.erc.pt"
LISTA = SITIO + "/pt/estudos/publicidade--/relatorio-sobre-publicidade-institucional-do-estado-/"
MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
PRIMEIRO = "2021-01"
TIPOS = ("televisao", "imprensa", "radio", "digital", "outros")


def sem(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()


# ---------------------------------------------------------------- ler um relatório mensal

def num(s: str) -> float | None:
    s = re.sub(r"[\s€\u00a0]+", "", s)
    if not re.fullmatch(r"\d[\d.]*(?:,\d{1,3})?", s):
        return None
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    elif not re.fullmatch(r"\d+\.\d{1,2}", s):
        s = s.replace(".", "")
    return round(float(s), 2)


def ultimo_numero(t: str) -> float | None:
    v = [x for x in (num(y) for y in re.findall(r"\d[\d .\u00a0]*(?:, ?\d+)?", t)) if x is not None]
    return v[-1] if v else None


def _texto(ws: list) -> str:
    return " ".join(w["text"] for w in ws)


def _linhas(ws: list, tol: float = 3.2) -> list:
    r: list = []
    for w in sorted(ws, key=lambda w: ((w["top"] + w["bottom"]) / 2, w["x0"])):
        c = (w["top"] + w["bottom"]) / 2
        if r and abs(r[-1][0] - c) <= tol:
            r[-1][1].append(w)
        else:
            r.append([c, [w]])
    return [(c, sorted(x, key=lambda w: w["x0"])) for c, x in r]


def _cortes(pagina, x: float) -> list[float]:
    """As linhas horizontais do quadro que passam em x: os limites de cada célula."""
    y = sorted({round(e["top"], 1) for e in pagina.edges if e["orientation"] == "h" and e["x0"] - 1 <= x <= e["x1"] + 1 and e["x1"] - e["x0"] > 4})
    s: list[float] = []
    for v in y:
        if not s or v - s[-1] > 2.5:
            s.append(v)
    return s


def _cabecalho(ls: list, i: int, ws: list) -> dict | None:
    """A posição das colunas «Âmbito geográfico» e «Tipo», se esta linha for o cabeçalho de um plano de meios."""
    c, linha = ls[i]
    t, s = _texto(linha), sem(_texto(linha))
    if not any(sem(w["text"]) == "tipo" for w in linha) or re.search(r"\d,\d\d", t):
        return None
    p: dict = {}
    for cc, q in ls[max(0, i - 1):i + 2]:
        if abs(cc - c) >= 16:
            continue
        for w in q:
            k = sem(w["text"])
            if k.startswith(("ambito", "geografico")):
                p["amb"] = min(p.get("amb", 9e9), w["x0"])
            if k == "tipo":
                p["tipo"] = w["x0"]
    if "amb" in p:
        return p
    if re.search(r"orgaos? de comunicacao", s):
        am = [w["x0"] for w in ws if sem(w["text"]) in ("nacional", "regional/local") and p["tipo"] * 0.45 < w["x0"] < p["tipo"]]
        return {"tipo": p["tipo"], "amb": min(am) - 6 if am else p["tipo"] - 90}
    return None


def ler_relatorio(pdf: bytes | str) -> list[dict]:
    """As campanhas de um relatório mensal: entidade, campanha, período, total, parte regional e local e o plano de meios (nome, tipo, valor)."""
    import pdfplumber

    camp: list[dict] = []
    at: dict | None = None
    col: dict | None = None
    dentro, ult = False, ""
    with pdfplumber.open(io.BytesIO(pdf) if isinstance(pdf, bytes) else pdf) as doc:
        for np, pg in enumerate(doc.pages):
            H = pg.height
            ws = pg.extract_words(keep_blank_chars=False, use_text_flow=False, x_tolerance=1.8)
            ws = [w for c, l in _linhas(ws)
                  if not re.search(r"relatorio (sobre |mensal )?(de )?publicidade|publicidade institucional do estado [–-]", sem(_texto(l)))
                  and not (c > H - 75 and re.fullmatch(r"\d{1,2}", _texto(l).strip())) for w in l]
            ls = _linhas(ws)
            so_valor = lambda j: num(_texto(ls[j][1])) if 0 <= j < len(ls) and all(re.fullmatch(r"[\d.,€]+", w["text"]) for w in ls[j][1]) else None
            for i, (c, l) in enumerate(ls):
                t = re.sub(r"^T[ií]tulo da Campanha", "Campanha", _texto(l))
                s = sem(t)
                rot = "Campanha:" if sem(l[0]["text"]).startswith("titulo") else l[0]["text"]
                largo = len(l) > 1 and l[1]["x0"] - l[0]["x1"] > 22
                if (so := re.fullmatch(r"(entidade|campanha|descricao)\s*:?", s)) and i > 0:  # o nome está nas linhas de cima e de baixo
                    z = [w for j in (i - 1, i, i + 1) if 0 <= j < len(ls) and abs(ls[j][0] - c) < 14 for w in ls[j][1] if w["x0"] > l[0]["x1"] + 15]
                    if z:
                        rot = {"entidade": "Entidade:", "campanha": "Campanha:", "descricao": "Descrição:"}[so[1]]
                        t = rot + " " + _texto(z)
                        s = sem(t)
                certo = ":" in rot or largo or (len(l) > 1 and l[1]["text"].startswith(":"))
                eh_ent = certo and re.match(r"entidade\s*:?\s+\S", s) and "(n" not in s and "(€" not in s \
                    and not re.match(r"entidade\s+(campanha|local|validad|c/|invest|valor|\(n|n\.|total|regional)", s)
                antes_da_descricao = s.startswith("campanha ") and any(re.match(r"descricao|data d[eo] inicio", sem(_texto(q))) for _, q in ls[i + 1:i + 4])
                eh_cam = (certo or antes_da_descricao) and re.match(r"campanha\s*:?\s*\S", s) and not s.startswith("campanhas") \
                    and not re.match(r"campanha\s+(c/|total|validad|\(n|entidade)", s)
                eh_des = certo and re.match(r"descricao\s*:?\s*\S", s)
                eh_dat = re.match(r"data d[eo] (inicio|fim)", s)
                fechado = at is None or at["linhas"] or at["total"] is not None
                if fechado and (eh_des or eh_dat):  # desde 2026, o quadro começa pela campanha e acaba na entidade
                    at = {"entidade": "", "campanha": "", "descricao": "", "periodo": "", "inicio": "", "fim": "", "linhas": [], "total": None, "regional": None}
                    camp.append(at)
                    dentro = False
                livre = at is not None and at["total"] is None
                if eh_ent or eh_cam:
                    chave = "entidade" if eh_ent else "campanha"
                    if fechado or at[chave]:
                        at = {"entidade": "", "campanha": "", "descricao": "", "periodo": "", "inicio": "", "fim": "", "linhas": [], "total": None, "regional": None}
                        camp.append(at)
                        dentro = False
                    at[chave] = re.sub(r"^(Entidade|Campanha)\s*:?\s*", "", t, flags=re.I)
                    ult = chave
                elif livre and not at["linhas"] and re.match(r"periodo\s*:?\s*\S", s):
                    at["periodo"] = re.sub(r"^Per[ií]odo\s*:?\s*", "", t)
                    ult = "periodo"
                elif at and eh_dat:
                    at["inicio" if "inicio" in s else "fim"] = t.split()[-1]
                    ult = ""
                elif livre and re.match(r"(objetivo|objectivo|descricao)", s):
                    if eh_des and not at["linhas"]:
                        at["descricao"] = re.sub(r"^Descri[cç][aã]o\s*:?\s*", "", t)
                    ult, dentro = "objetivo", dentro or bool(col)
                elif (p := _cabecalho(ls, i, ws)) and (at or p):
                    col, dentro = p, True
                elif livre and at["linhas"] and re.search(r"^(\(?[a-z ]*\)? ?)?(ocs |investimento )?total\b(?! (local|regional|fm|radio))", s) \
                        and "outros meios" not in s and len(s) < 70:
                    v = ultimo_numero(t)
                    if v is None:  # o valor ficou na linha de cima ou na de baixo
                        v = so_valor(i - 1)
                        if v is not None:
                            u = at["linhas"][-1]
                            if u["valor"] == v and u["pag"] == np and abs(u["y"] - ls[i - 1][0]) < 1:
                                at["linhas"].pop()
                        else:
                            v = so_valor(i + 1)
                    at["total"], dentro = v, False
                elif at and re.match(r"(% *)?(ocs|total) regiona", s) and "%" not in t and at["regional"] is None:
                    v = ultimo_numero(t)
                    at["regional"] = v if v is not None else 0.0
                elif at and re.search(r"regional ?/ ?local.*%|%.*regional", s):
                    dentro = False
                elif livre and dentro and col and not re.search(r"^total\b(?! fm)|total outros meios", s):
                    direita = [w for w in l if w["x0"] > col["tipo"] + 18]
                    esquerda = [w for w in l if w["x1"] < col["amb"] + 6 and w["x0"] < col["amb"] - 8]
                    vt = " ".join(w["text"] for w in direita if re.fullmatch(r"[\d.,€\u00a0]+", w["text"]))
                    v = num(vt) if vt else None
                    if v is not None:
                        at["linhas"].append({"pag": np, "y": c, "nome": _texto(esquerda), "valor": v, "tipo": ""})
                elif at and not dentro and ult == "campanha" and len(t) < 120 and not (i + 1 < len(ls) and sem(_texto(ls[i + 1][1])).startswith("descricao")):
                    at["campanha"] += " " + t
            if col:  # o nome completo e o tipo de cada linha, pelas células do quadro
                ct, cn = _cortes(pg, col["tipo"] + 8), _cortes(pg, max(40, col["amb"] - 60))
                por_celula = Counter(_celula(cn, r["y"], H) for k in camp for r in k["linhas"] if r["pag"] == np)
                for k in camp:
                    for r in k["linhas"]:
                        if r["pag"] != np:
                            continue
                        a, b = _celula(cn, r["y"], H)
                        n = [w for w in ws if a - 1 <= (w["top"] + w["bottom"]) / 2 <= b + 1 and w["x1"] < col["amb"] + 6 and w["x0"] < col["amb"] - 8] if b - a < 60 and cn and por_celula[(a, b)] == 1 else []
                        if n:
                            r["nome"] = " ".join(w["text"] for _, x in _linhas(n) for w in x)
                        a, b = _celula(ct, r["y"], H)
                        z = [w for w in ws if a - 1 <= (w["top"] + w["bottom"]) / 2 <= b + 1 and col["tipo"] - 26 <= w["x0"] < col["tipo"] + 62 and not re.fullmatch(r"[\d.,€]+", w["text"])]
                        r["tipo"] = " ".join(w["text"] for _, x in _linhas(z) for w in x)
    boas = []
    for k in camp:
        soma, linhas = 0.0, []
        for r in k["linhas"]:  # subtotais sem nome repetem a soma das linhas de cima
            if not re.search(r"[a-z0-9]", sem(r["nome"])) and len(linhas) > 1 and abs(r["valor"] - soma) < 0.06:
                continue
            linhas.append(r)
            soma += r["valor"]
        k["linhas"] = linhas
        if linhas or k["total"] is not None:
            boas.append(k)
    return boas


def _celula(cortes: list[float], y: float, fim: float) -> tuple[float, float]:
    a = [k for k in cortes if k <= y]
    b = [k for k in cortes if k > y]
    return (a[-1] if a else 0, b[0] if b else fim)


def quadro_resumo(pdf: bytes | str) -> tuple[int, float] | None:
    """Campanhas e valor total do quadro-resumo do mês (a primeira linha «Totais» com números)."""
    import pdfplumber

    with pdfplumber.open(io.BytesIO(pdf) if isinstance(pdf, bytes) else pdf) as doc:
        for pg in doc.pages[:4]:
            for _, l in _linhas(pg.extract_words(x_tolerance=1.8)):
                if sem(l[0]["text"]) not in ("totais", "total") or len(l) < 3 or not l[1]["text"].isdigit():
                    continue
                grupos: list[list] = []  # números separados por espaços largos são colunas diferentes
                for w in l[1:]:
                    if re.fullmatch(r"[\d.,€]+", w["text"]):
                        if grupos and w["x0"] - grupos[-1][-1]["x1"] < 6:
                            grupos[-1].append(w)
                        else:
                            grupos.append([w])
                v = [x for x in (num(_texto(g)) for g in grupos) if x is not None]
                if len(v) > 1:
                    return int(v[0]), v[-1]
    return None


# ---------------------------------------------------------------- arrumar

def chave_orgao(n: str) -> str:
    """O nome de um órgão sem acentos, artigos nem indicações do suporte, para juntar as várias grafias."""
    s = sem(n).replace("–", "-").replace("—", "-").replace("&", " e ").replace("*", "")
    s = re.sub(r"\((.*?)\)", r" \1 ", s)
    s = re.sub(r"\s*[-,/]\s*(imprensa|radio|digital|online|tv|televisao|on line)$", "", s)
    s = re.sub(r"\s*[,;]\s*(o|a|os|as)$", "", s)
    s = re.sub(r"^(o|a|os|as)\s+", "", s)
    return re.sub(r" imprensa$", "", re.sub(r"[^a-z0-9]+", " ", s).strip())


def nome_orgao(n: str) -> str:
    """«Setubalense, O - Imprensa» passa a «O Setubalense»."""
    n = re.sub(r"\s*[-–—,/]\s*(Imprensa|Rádio|Digital|Online)$", "", re.sub(r"\s+", " ", n.replace("*", ""))).strip(" ,;")
    m = re.match(r"^(.*?)\s*[,;]\s*(O|A|Os|As)$", n)
    return f"{m[2]} {m[1]}" if m else n


def tipo_de(rotulos: Counter, nome: str) -> str:
    if rotulos:
        return rotulos.most_common(1)[0][0]
    s = sem(nome)
    if re.search(r"\bradio\b|\bfm\b|\d,\d$|\bradio", s):
        return "radio"
    if re.search(r"\btv\b|\brtp\b|\bsic\b|\btvi\b|televis", s):
        return "televisao"
    if re.search(r"\.(pt|com|net|org)\b|online|digital|web", s):
        return "digital"
    return "imprensa"


def limpar_nome(n: str) -> str:
    n = re.split(r"\s(?:Âmbito|Fig\.? ?\d|\*Não|Órgão de comunicação)\b", re.sub(r"\s+", " ", n))[0].strip(" .-–")
    if n.count("“") + n.count("”") + n.count('"') in (1, 2) and re.match(r'^[“"].*[”"]$', n):
        n = n[1:-1]
    return n.strip()


def arrumar(por_mes: dict[str, list[dict]], cat: dict) -> dict:
    ents: list[dict] = []
    ient: dict[str, int] = {}
    orgs: dict[str, dict] = {}
    camp = []

    def entidade(nome: str) -> int:
        for p, longo, curto in cat["entidades"]:
            if re.search(p, sem(nome)):
                nome, breve = longo, curto
                break
        else:
            breve = nome
        if nome not in ient:
            ient[nome] = len(ents)
            ents.append({"nome": nome, "curto": breve})
        return ient[nome]

    def orgao(bruto: str, tipo: str, estrangeiro: bool) -> str:
        k = chave_orgao(bruto)
        fixo = next(((n, t) for n, p, t in cat["orgaos"] if re.fullmatch(p, k)), None)
        k = chave_orgao(fixo[0]) if fixo else re.sub(r"^(radio|jornal) (?=radio|jornal)", "", k)
        o = orgs.setdefault(k, {"nomes": Counter(), "tipos": Counter(), "fixo": fixo, "fora": True})
        o["nomes"][nome_orgao(bruto)] += 1
        o["fora"] = o["fora"] and estrangeiro
        x = [y for y in ("imprensa", "radio", "televisao", "digital") if y in sem(tipo)] or (["televisao"] if tipo == "TV" else [])
        if len(x) == 1:
            o["tipos"][x[0]] += 1
        return k

    vistos: dict = {}
    for mes in sorted(por_mes):
        lista = [dict(c) for c in por_mes[mes]]
        for j in cat["acrescentos"]:
            if j["mes"] == mes:
                lista.append({"entidade": j["entidade"], "campanha": j["nome"], "periodo": j["periodo"], "inicio": "", "fim": "", "total": j["total"], "regional": j["regional"],
                              "linhas": [{"nome": n, "valor": v, "tipo": t} for n, v, t in j["linhas"]]})
        for c in lista:
            if " Entidade:" in c["campanha"]:
                c["campanha"], c["entidade"] = (x.strip() for x in c["campanha"].split(" Entidade:", 1))
            nome, linhas, total = limpar_nome(c["campanha"]) or limpar_nome(c.get("descricao", "")), c["linhas"], c["total"]
            if not c["entidade"]:
                c["entidade"] = next((e for m, p, e in cat["entidade_da_campanha"] if m == mes and p in sem(nome)), "")
            if not c["entidade"]:
                print(f"Publicidade do Estado, {mes}: campanha «{nome[:60]}» sem entidade")
                c["entidade"] = "Entidade não indicada no relatório"
            for k in cat["correcoes"]:
                if k["mes"] == mes and k["campanha"] in nome and ("soma" not in k or abs(sum(r["valor"] for r in linhas) - k["soma"]) < 0.06):
                    if "sem_orgao" in k:
                        linhas = [r for r in linhas if r["nome"] != k["sem_orgao"]]
                    if "sem_valor" in k:
                        linhas = [r for r in linhas if r["valor"] != k["sem_valor"]]
                    if "ate" in k:
                        s, z = 0.0, []
                        for r in linhas:
                            if s + r["valor"] > k["ate"] + 0.5:
                                break
                            s += r["valor"]
                            z.append(r)
                        linhas = z
                    total = k.get("total", total)
                    nome = k.get("nome", nome)
            soma = round(sum(r["valor"] for r in linhas), 2)
            if not total:  # «OCS TOTAL 0,00 €» nas campanhas em meios estrangeiros: vale a soma do plano
                total = soma
            e = entidade(c["entidade"])
            periodo = re.sub(r"\s+", " ", c["periodo"]).strip() or " a ".join(x for x in (c["inicio"], c["fim"]) if x)
            igual = (e, soma if soma >= 1 else total)
            if any(sem(a["n"]) == sem(nome) and (a["p"] == periodo or not a["p"] or not periodo) for a in vistos.get(igual, [])):
                continue  # a mesma campanha repetida no relatório ou em dois relatórios
            l: dict[str, float] = {}
            for r in linhas:
                k = orgao(r["nome"] or "Outros meios", r["tipo"], ents[e]["curto"] == "AICEP")
                l[k] = round(l.get(k, 0) + r["valor"], 2)
            k = {"m": mes, "e": e, "n": nome, "p": periodo, "t": round(total, 2), "r": c["regional"], "l": l}
            vistos.setdefault(igual, []).append(k)
            camp.append(k)
    ordem = sorted(orgs, key=lambda k: -sum(c["l"].get(k, 0) for c in camp))
    pos = {k: i for i, k in enumerate(ordem)}
    lista_org = []
    for k in ordem:
        o = orgs[k]
        nome = o["fixo"][0] if o["fixo"] else o["nomes"].most_common(1)[0][0]
        lista_org.append({"nome": nome, "tipo": o["fixo"][1] if o["fixo"] else "outros" if o["fora"] else tipo_de(o["tipos"], nome)})
    for c in camp:
        c["l"] = [[pos[k], v] for k, v in sorted(c["l"].items(), key=lambda x: -x[1])]
    return {"entidades": ents, "orgaos": lista_org, "campanhas": camp}


def anos(cat: dict, d: dict) -> list[dict]:
    """Os totais dos relatórios anuais; nos anos sem relatório anual (2021 e o ano em curso), a soma das campanhas dos relatórios mensais."""
    r = {a["ano"]: dict(a) for a in cat["anos"]}
    for y in sorted({int(c["m"][:4]) for c in d["campanhas"]}):
        if r.get(y, {}).get("total"):
            continue
        cs = [c for c in d["campanhas"] if c["m"].startswith(str(y))]
        t = {k: 0.0 for k in TIPOS}
        for c in cs:
            for i, v in c["l"]:
                t[d["orgaos"][i]["tipo"]] += v
        total = round(sum(c["t"] for c in cs), 2)
        t["outros"] += max(0.0, total - sum(t.values()))  # campanhas sem plano de meios publicado
        r[y] = {"ano": y, "campanhas": len(cs), "total": total, "regional": round(sum(c["r"] or 0 for c in cs), 2), **{k: round(v, 2) for k, v in t.items()},
                "origem": "soma dos relatórios mensais", "mensal": True, "ate": max(c["m"] for c in cs)}
    return [r[y] for y in sorted(r)]


# ---------------------------------------------------------------- recolher

def ligacoes(pagina: str) -> dict[str, str]:
    """Mês (AAAA-MM) → endereço do relatório mensal, a partir da página da ERC."""
    r = {}
    for h in re.findall(r'href="([^"]+\.pdf)"', pagina):
        h = unescape(h)
        f = sem(unquote(h).rsplit("/", 1)[-1])
        m = re.search(r"(" + "|".join(MESES) + r"|marco|utubro)(?:de)?_?(20\d\d|\d\d)\.pdf$", f)
        if m:
            i = MESES.index("outubro" if m[1] == "utubro" else m[1]) + 1
            r[f"{m[2] if len(m[2]) == 4 else '20' + m[2]}-{i:02d}"] = SITIO + quote(unquote(h)) if h.startswith("/") else h
    return r


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    cat = json.loads(CATALOGO.read_text(encoding="utf-8"))
    antes = json.loads(BRUTO.read_text(encoding="utf-8")) if BRUTO.exists() else {}
    http = http or Cliente(tempo_limite=60)
    novos = {m: u for m, u in ligacoes(http.obter(LISTA).texto).items() if m >= PRIMEIRO and (forcar or m not in antes.get("bruto", {}))}
    novos.update({m: u for m, u in cat["enderecos"].items() if forcar or m not in antes.get("bruto", {})})
    if antes and not novos:
        return False
    bruto, resumo = dict(antes.get("bruto", {})), dict(antes.get("resumo", {}))
    for m in sorted(novos):
        pdf = http.obter(novos[m]).conteudo
        if not pdf.startswith(b"%PDF"):
            print(f"Publicidade do Estado: o relatório de {m} não é um PDF ({novos[m]})")
            continue
        bruto[m], resumo[m] = compactar(ler_relatorio(pdf)), quadro_resumo(pdf)
    escrever(cat, bruto, resumo)
    return True


def compactar(cs: list[dict]) -> list[dict]:
    return [{**{k: c[k] for k in ("entidade", "campanha", "descricao", "periodo", "inicio", "fim", "total", "regional")},
             "linhas": [{"nome": r["nome"], "tipo": r["tipo"], "valor": r["valor"]} for r in c["linhas"]]} for c in cs]


def escrever(cat: dict, bruto: dict, resumo: dict) -> dict:
    d = arrumar(bruto, cat)
    d = {"fonte": "ERC - Entidade Reguladora para a Comunicação Social, relatórios sobre publicidade institucional do Estado", "pagina": LISTA,
         "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "ate": max(bruto), "anos": anos(cat, d),
         "meses": [[m, *(cat["meses"].get(m) or resumo.get(m) or [None, None])] for m in sorted(bruto)], **d}
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    BRUTO.write_text(json.dumps({"bruto": bruto, "resumo": resumo}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return d


def conferir(d: dict) -> None:
    for a in d["anos"]:
        soma = sum(a[k] or 0 for k in TIPOS)
        if abs(soma - a["total"]) > 1:
            raise ValueError(f"Publicidade do Estado: os tipos de {a['ano']} somam {soma:.2f} e o total é {a['total']:.2f}")
    mal = [c for c in d["campanhas"] if c["l"] and abs(sum(v for _, v in c["l"]) - c["t"]) > max(1.0, 0.012 * c["t"])]
    if len(mal) > 0.03 * len(d["campanhas"]):
        raise ValueError(f"Publicidade do Estado: {len(mal)} campanhas com o plano diferente do total")
    por = Counter()
    for c in d["campanhas"]:
        por[c["m"]] += c["t"]
    for m, _, t in d["meses"][-6:]:
        if t and abs(por[m] - t) > 0.25 * t:
            raise ValueError(f"Publicidade do Estado: {m} soma {por[m]:.2f} e o quadro-resumo diz {t:.2f}")
