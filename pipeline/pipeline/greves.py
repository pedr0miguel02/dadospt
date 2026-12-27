"""Os avisos prévios de greve e os serviços mínimos (página /greves), dos relatórios da Direção-Geral do Emprego e das Relações de Trabalho (DGERT).

Só há PDF: um por mês desde janeiro de 2016, um por trimestre e um por ano. De cada relatório mensal lê-se o Quadro 1; dos trimestrais e anuais, o gráfico por
atividade económica (o texto de cada fatia e a percentagem que está por baixo).
- O valor de cada mês é a diferença entre os totais acumulados de dois relatórios seguidos, porque a soma dos meses fica assim igual ao total do ano. (Em janeiro
  de 2024 e de 2025, o relatório do mês tem um valor que não é compatível com o acumulado de fevereiro.) Quando a DGERT tira do acumulado avisos de greves desconvocadas,
  a diferença pode dar um valor negativo num dos tipos: aí usa-se o valor do próprio mês, e o total do ano fica menor do que a soma dos meses (maio de 2026).
- A repartição por atividade de um ano vem do relatório anual. Se o relatório repetir o gráfico do ano anterior (aconteceu em 2023) ou não se conseguir ler, calcula-se
  com os trimestrais: a percentagem de cada trimestre vezes o número de avisos desse trimestre.
Os meses já lidos ficam guardados; em cada recolha leem-se os três últimos e os que faltarem. Se o formato mudar, a recolha falha com aviso e ficam os dados anteriores.

O servidor da DGERT não envia o certificado intermédio da autoridade que assinou o seu certificado. Junta-se aqui esse certificado, público, às raízes de confiança; a ligação continua a ser verificada.
Saída: data/temas/greves.json.
"""

from __future__ import annotations

import html
import io
import json
import re
import ssl
import unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote, urljoin

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "greves.json"
INTERMEDIO = Path(__file__).with_name("certificados") / "sectigo-ov-r36.pem"
SITIO = "https://www.dgert.gov.pt/"
PAGINAS = ("dados-de-{ano}-relativos-aos-avisos-previos-de-greve", "relatorios-anteriores-a-{ano}-de-evolucao-mensal-dos-avisos-previos-de-greve-e-servicos-minimos")
CAMPOS = ("avisos", "see", "fora", "minimos", "despachos", "ces", "acordos")
# Do relatório de evolução anual de 2005 a 2011 (só o total; até 2009 com os avisos dirigidos à administração pública)
ANTES_DE_2012 = {2005: 545, 2006: 735, 2007: 1045, 2008: 703, 2009: 376, 2010: 978, 2011: 928}
SEE_ATE_2015 = {2012: 421, 2013: 371, 2014: 247, 2015: 191}  # do relatório de janeiro de 2016, que tem os quatro anos
LINHAS = (("avisos", r"^TOTAL\s+(?:de\s+)?Avisos"), ("see", r"^Se[ct]+or Empresarial do Estado"), ("fora", r"^(?:Fora do Se[ct]+or|Se[ct]+or n[ãa]o)"), ("minimos", r"^TOTAL\s+(?:de\s+)?servi"), ("despachos", r"^Despachos"), ("ces", r"^Processos"), ("acordos", r"^Acordos"))
# Quando uma célula do quadro não se lê, calcula-se com as outras
PARCELAS = {"see": ("avisos", "fora"), "fora": ("avisos", "see"), "despachos": ("minimos", "ces", "acordos"), "ces": ("minimos", "despachos", "acordos"), "acordos": ("minimos", "despachos", "ces")}
# As secções da CAE: a palavra que as identifica no gráfico e as outras palavras do nome. V é a secção J da CAE Rev. 4, que se junta à J
SECCOES = {
    "A": ("agricultura", "producao animal caca floresta pesca"), "B": ("extractivas", "industrias"), "C": ("transformadoras", "industrias"), "D": ("electricidade", "gas vapor agua quente fria ar frio"),
    "E": ("captacao", "tratamento distribuicao agua saneamento gestao residuos despoluicao"), "F": ("construcao", ""), "G": ("grosso", "comercio retalho reparacao veiculos automoveis motociclos"), "H": ("transportes", "armazenagem"),
    "I": ("alojamento", "restauracao similares"), "J": ("informacao", "actividades comunicacao"), "K": ("financeiras", "actividades seguros"), "L": ("imobiliarias", "actividades"), "M": ("consultoria", "actividades cientificas tecnicas similares"),
    "N": ("administrativas", "actividades servicos apoio"), "O": ("administracao", "publica defesa seguranca social obrigatoria"), "P": ("educacao", ""), "Q": ("saude", "actividades humana apoio social"),
    "R": ("artisticas", "actividades espectaculos desportivas recreativas"), "S": ("outras", "actividades servicos"), "T": ("familias", "actividades das empregadoras pessoal domestico producao uso proprio para"), "U": ("organismos", "actividades internacionais outras instituicoes extraterritoriais"),
    "V": ("edicao", "actividades difusao producao distribuicao conteudos"), "Z": ("outros", ""),
}
JUNTAR = {"V": "J", "Z": "S"}


def contexto() -> ssl.SSLContext:
    c = ssl.create_default_context()
    c.load_verify_locations(cafile=str(INTERMEDIO))
    return c


def _numeros(t: str) -> list[int]:
    t = re.sub(r"\(?\*\)?", "", re.sub(r"(?<=\s)[-–](?=\s|$)", "0", t))
    return [int(x.replace(".", "")) for x in re.findall(r"\d{1,3}(?:\.\d{3})+|\d+", t)]


def ler_mes(pdf: bytes, ano: int) -> dict:
    """{"acumulado": {...}, "mes": {...} ou None, "homologo": {...} ou None}. O quadro teve dois formatos: até 2019, uma linha por ano com o acumulado; depois, uma coluna por período."""
    import pdfplumber

    with pdfplumber.open(io.BytesIO(pdf)) as doc:
        texto = next((t for p in doc.pages if "Quadro 1" in (t := p.extract_text() or "")), None)
    if texto is None:
        raise ValueError("sem o Quadro 1")
    linhas = [re.sub(r"^" + r"\s?".join("Acordosalcançados"), "Acordos alcançados", x.strip()) for x in texto.split("\n")]
    r: dict[str, list[int]] = {}
    for campo, padrao in LINHAS:
        for x in linhas:
            if re.match(padrao, x, re.I) and len(n := _numeros(re.sub(padrao + r"\D*", "", x, flags=re.I))) == 4:
                r[campo] = n
                break
    if len(r) == 6:
        falta = next(c for c in CAMPOS if c not in r)
        if falta in PARCELAS:
            total, *resto = PARCELAS[falta]
            r[falta] = [r[total][i] - sum(r[x][i] for x in resto) for i in range(4)]
    if len(r) == 7:
        return {"homologo": {c: r[c][0] for c in CAMPOS}, "mes": {c: r[c][2] for c in CAMPOS}, "acumulado": {c: r[c][3] for c in CAMPOS}}
    for x in linhas:
        m = re.match(rf"{ano}\s*(?:\(\*\)|\*)?\s+(.+)", x)
        if m and len(n := _numeros(" " + m.group(1))) == 7:
            return {"homologo": None, "mes": None, "acumulado": dict(zip(CAMPOS, n, strict=True))}
    raise ValueError(f"o Quadro 1 tem outro formato: {linhas[:14]}")


def ler_anual(pdf: bytes) -> dict[str, list[int]]:
    """A tabela do relatório anual, desde 2012: avisos, processos de serviços mínimos, despachos, decisões do Conselho Económico e Social e acordos."""
    import pdfplumber

    with pdfplumber.open(io.BytesIO(pdf)) as doc:
        texto = "\n".join(p.extract_text() or "" for p in doc.pages[:4])
    r = {m.group(1): n for x in texto.split("\n") if (m := re.match(r"(20[12]\d)\s+(\d.*)", x.strip())) and len(n := _numeros(" " + m.group(2))) == 5}
    if "2012" not in r or len(r) < 10:
        raise ValueError(f"Greves: a tabela do relatório anual tem outro formato ({len(r)} linhas)")
    return r


def juntar_meses(lidos: dict[str, dict]) -> dict[str, dict[str, int]]:
    """O valor de cada mês, pela diferença dos acumulados."""
    saida: dict[str, dict[str, int]] = {}
    ordem = sorted(lidos)
    fim = ordem[-1]
    for ano in range(int(ordem[0][:4]), int(fim[:4]) + 1):
        anterior: dict[str, int] | None = {c: 0 for c in CAMPOS}
        for n in range(1, 13):
            m, seguinte = f"{ano}-{n:02d}", f"{ano}-{n + 1:02d}"
            if m > fim:
                break
            x = lidos.get(m)
            if not x:  # um relatório que falta: o mesmo mês no relatório do ano seguinte
                h = (lidos.get(f"{ano + 1}-{n:02d}") or {}).get("homologo")
                if h:
                    saida[m] = h
                    anterior = {c: anterior[c] + h[c] for c in CAMPOS} if anterior else None
                else:
                    anterior = None
                continue
            ac = x["acumulado"]
            y = lidos.get(seguinte)
            # Em janeiro o acumulado é o do mês: se não bater com o de fevereiro, vale o de fevereiro
            if n == 1 and y and y["mes"] and any(ac[c] + y["mes"][c] != y["acumulado"][c] for c in ("avisos", "minimos")):
                ac = {c: y["acumulado"][c] - y["mes"][c] for c in CAMPOS}
            saida[m] = {c: ac[c] - anterior[c] for c in CAMPOS} if anterior else dict(x["mes"] or {})
            if x["mes"] and min(saida[m][c] for c in ("avisos", "see", "fora")) < 0:
                saida[m] = dict(x["mes"])
            anterior = ac
    for v in saida.values():
        v["fora"] = v["avisos"] - v["see"]
        # Um acumulado revisto em baixa pode deixar um tipo de decisão a −1 num mês: esse mês fica a zero
        for c in ("minimos", "despachos", "ces", "acordos"):
            v[c] = max(0, v[c])
    return saida


def _norm(t: str) -> str:
    t = "".join(c for c in unicodedata.normalize("NFD", t.lower()) if not unicodedata.combining(c))
    t = re.sub(r"[^a-z]", "", t)
    return {"atividades": "actividades", "eletricidade": "electricidade", "extrativas": "extractivas", "espetaculos": "espectaculos"}.get(t, t)


def ler_setores(pdf: bytes) -> dict[str, float] | None:
    """A percentagem de cada secção no gráfico por atividade. None se alguma fatia ficar por ligar ou a soma não der 100."""
    import pdfplumber

    melhor: dict[str, float] | None = None
    with pdfplumber.open(io.BytesIO(pdf)) as doc:
        for p in doc.pages:
            palavras = [{**w, "n": _norm(w["text"])} for w in p.extract_words(x_tolerance=2, y_tolerance=2)]
            topo = max((w["bottom"] for w in palavras if w["text"] == "CAE"), default=0)
            palavras = [w for w in palavras if w["top"] > topo]
            fatias = [(float(w["text"][:-1].replace(",", ".")), (w["x0"] + w["x1"]) / 2, w["top"]) for w in palavras if re.fullmatch(r"\d{1,2}(,\d+)?%", w["text"])]
            blocos = []
            for s, (chave, resto) in SECCOES.items():
                termos = {chave, *resto.split()}
                achados = []
                for a in (w for w in palavras if w["n"] == chave):
                    if s == "S" and any(w["n"] == "instituicoes" and abs(w["top"] - a["top"]) < 4 and 0 < w["x0"] - a["x1"] < 30 for w in palavras):
                        continue
                    bloco, cresceu = [a], True
                    while cresceu:
                        cresceu = False
                        for w in palavras:
                            if w in bloco or not (w["n"] in termos or w["n"] in ("e", "de", "do", "da", "dos", "a", "por", "na")):
                                continue
                            if any((abs(w["top"] - q["top"]) < 3 and min(abs(w["x0"] - q["x1"]), abs(q["x0"] - w["x1"])) < 6) or (3 <= abs(w["top"] - q["top"]) < 13 and w["x0"] < q["x1"] + 45 and w["x1"] > q["x0"] - 45) for q in bloco):
                                bloco.append(w)
                                cresceu = True
                    achados.append((len({w["n"] for w in bloco} & termos), (min(w["x0"] for w in bloco) + max(w["x1"] for w in bloco)) / 2, max(w["bottom"] for w in bloco)))
                if achados:
                    blocos.append((s, *max(achados)[1:]))
            if len(blocos) < 4 or len(fatias) < 4:
                continue
            custos = sorted((abs(x - bx) + 3 * abs(y - by) + (60 if y < by - 8 else 0), i, j) for i, (_, bx, by) in enumerate(blocos) for j, (_, x, y) in enumerate(fatias))
            dono: dict[int, int] = {}
            for c, i, j in custos:
                if i not in dono and j not in dono.values() and c <= 120:
                    dono[i] = j
            r: dict[str, float] = {}
            for i, j in dono.items():
                s = JUNTAR.get(blocos[i][0], blocos[i][0])
                r[s] = round(r.get(s, 0) + fatias[j][0], 2)
            if len(dono) == len(fatias) and 97 <= sum(r.values()) <= 103 and len(r) > len(melhor or {}):
                melhor = r
    return dict(sorted(melhor.items())) if melhor else None


def ligacoes(paginas: list[str]) -> dict[str, str]:
    """{"2026-10": url, "2026-t3": url, "2025": url}. Os nomes dos ficheiros não têm uma regra: tira-se o período de cada um."""
    saida: dict[str, str] = {}
    for texto in paginas:
        for u in re.findall(r'href="([^"]+\.pdf)"', texto):
            u = urljoin(SITIO, html.unescape(u)).replace("http://", "https://")
            n = u.rsplit("/", 1)[1]
            if m := re.search(r"([1-4]).{1,3}Trimestre.*(20\d\d)", n, re.I):
                saida.setdefault(f"{m.group(2)}-t{m.group(1)}", u)
            elif m := re.search(r"anual.*-(20\d\d)\.pdf$", n, re.I):
                saida.setdefault(m.group(1), u)
            elif re.search(r"rev", n, re.I) and not re.search(r"imestre|emestre|anual", n, re.I) and (m := re.search(r"(20\d\d)[_.](\d\d)(?!\d)", n)):
                saida.setdefault(f"{m.group(1)}-{m.group(2)}", u)
    return saida


def por_ano(meses: dict[str, dict[str, int]], lidos: dict[str, dict], anual: dict[str, list[int]]) -> list[dict]:
    """Um valor por ano. Os anos fechados vêm da tabela do relatório anual; o setor empresarial do Estado, dos relatórios de dezembro."""
    anos: list[dict] = [{"ano": a, "avisos": v} for a, v in ANTES_DE_2012.items()]
    for a, v in sorted(anual.items()):
        dez = SEE_ATE_2015.get(int(a)) or (lidos.get(f"{a}-12") or {}).get("acumulado", {}).get("see")
        # Em maio de 2020, três despachos decidiram 28 processos de uma vez (nota do quadro): os despachos contam-se aqui em processos, como os outros tipos
        anos.append({"ano": int(a), "avisos": v[0], "see": dez, "minimos": v[1], "despachos": max(v[2], v[1] - v[3] - v[4]), "ces": v[3], "acordos": v[4]})
    for a in sorted({m[:4] for m in meses} - set(anual)):
        ultimo = max(m for m in lidos if m[:4] == a)
        v, n = lidos[ultimo]["acumulado"], int(ultimo[5:])
        anos.append({"ano": int(a), **{c: v[c] for c in CAMPOS if c != "fora"}, **({"ate": n} if n < 12 else {})})
    return anos


def setores_do_ano(ano: int, anual: dict | None, trimestres: dict[str, dict], meses: dict[str, dict[str, int]], anterior: dict | None) -> dict | None:
    if anual and anual != anterior:
        return {"ano": ano, "de": "anual", "v": anual}
    n = [t for t in range(1, 5) if f"{ano}-t{t}" in trimestres]
    if n != list(range(1, len(n) + 1)) or not n:
        return None
    pesos = {t: sum(meses[f"{ano}-{m:02d}"]["avisos"] for m in range(3 * t - 2, 3 * t + 1)) for t in n}
    total = sum(pesos.values())
    v: dict[str, float] = {}
    for t in n:
        x = trimestres[f"{ano}-t{t}"]
        s = sum(x.values())
        for k, p in x.items():
            v[k] = v.get(k, 0) + p / s * pesos[t] / total * 100
    return {"ano": ano, "de": "trimestral", "ate": n[-1] * 3, "v": {k: round(x, 1) for k, x in sorted(v.items())}}


def conferir(d: dict) -> None:
    m = d["meses"]
    if len(m) < 130 or any(b["m"] <= a["m"] for a, b in zip(m, m[1:], strict=False)):
        raise ValueError(f"Greves: {len(m)} meses")
    ultimo = m[-1]
    if not 0 < ultimo["avisos"] < 1500 or any(not 0 <= x["see"] <= x["avisos"] for x in m):
        raise ValueError(f"Greves: valores fora do normal em {ultimo['m']}")
    # O total de cada ano fechado é igual à soma dos meses dos relatórios mensais (com uma margem de 1 %: em 2023 faltam 3 avisos)
    for a in d["anos"]:
        doano = [x["avisos"] for x in m if x["m"][:4] == str(a["ano"])]
        if len(doano) == 12 and abs(sum(doano) - a["avisos"]) > a["avisos"] * 0.01:
            raise ValueError(f"Greves: os meses de {a['ano']} somam {sum(doano)} e o relatório anual tem {a['avisos']}")
    if not d["setores"] or any(not 96 < sum(s["v"].values()) < 104 for s in d["setores"]):
        raise ValueError("Greves: a repartição por atividade não soma 100 %")


def montar(lidos: dict[str, dict], setores: dict[str, dict], tabela: dict[str, list[int]]) -> dict:
    meses = juntar_meses(lidos)
    lista, anterior = [], None
    for ano in range(2021, int(max(meses)[:4]) + 1):
        anual = setores.get(str(ano))
        if s := setores_do_ano(ano, anual, setores, meses, anterior):
            lista.append(s)
        anterior = anual
    return {"anos": por_ano(meses, lidos, tabela), "meses": [{"m": k, **{c: v[c] for c in CAMPOS if c != "fora"}} for k, v in sorted(meses.items())], "setores": lista}


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00")) < timedelta(days=2):
        return False
    http = http or Cliente(tempo_limite=90, verificar=contexto())
    textos = []
    for p in PAGINAS:  # no início de janeiro, a página do ano novo pode ainda não existir
        for ano in (agora.year, agora.year - 1):
            try:
                textos.append(http.obter(SITIO + p.format(ano=ano)).texto)
                break
            except Exception:  # noqa: BLE001
                if ano != agora.year:
                    raise
    links = ligacoes(textos)
    lidos, setores = dict(antes.get("lidos", {})), dict(antes.get("lidosSetores", {}))
    pdf = lambda u: http.obter(quote(u, safe=":/%"), tamanho_maximo=20 * 1024 * 1024).conteudo  # noqa: E731
    mensais = sorted(k for k in links if re.fullmatch(r"\d{4}-\d\d", k))
    for k in mensais:
        if k not in lidos or k in mensais[-3:]:
            try:
                lidos[k] = ler_mes(pdf(links[k]), int(k[:4]))
            except ValueError as e:
                raise ValueError(f"Greves: relatório de {k}: {e}") from e
    falhas = []
    for k in sorted(k for k in links if re.fullmatch(r"\d{4}(-t\d)?", k) and k[:4] >= "2021"):
        if k not in setores:
            x = ler_setores(pdf(links[k]))
            if x:
                setores[k] = x
            elif k[:4] not in setores and k[:4] == str(agora.year):  # num ano fechado, o relatório anual chega
                falhas.append(k)
    anuais = sorted(k for k in links if re.fullmatch(r"\d{4}", k))
    tabela = antes.get("lidosAnual", {})
    if not tabela or anuais[-1] > max(tabela):
        tabela = ler_anual(pdf(links[anuais[-1]]))
    d = {"atualizado": agora.strftime("%Y-%m-%dT%H:%MZ"), "fonte": "Direção‑Geral do Emprego e das Relações de Trabalho", **montar(lidos, setores, tabela), "lidos": lidos, "lidosSetores": setores, "lidosAnual": tabela}
    conferir(d)
    mudou = {k: v for k, v in d.items() if k != "atualizado"} != {k: v for k, v in antes.items() if k != "atualizado"}
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    if falhas:
        raise ValueError(f"Greves: guardado, mas não se leu o gráfico por atividade de {', '.join(falhas)}")
    return mudou
