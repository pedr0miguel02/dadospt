"""As empresas do Estado (página /empresas-do-estado): a ficha de cada uma, os totais, o que o Estado lhes paga e recebe, e a carteira de participações.

- Conselho das Finanças Públicas (CFP), relatório anual do setor empresarial do Estado: as fichas individuais (XLSX, dois anos em cada ficheiro) e os
  quadros do relatório. Os relatórios novos descobrem-se na lista de publicações do CFP. O ano mais recente de cada empresa vem sempre do ficheiro mais novo.
- Entidade do Tesouro e Finanças, dados.gov.pt: a carteira de participações do Estado, em cada trimestre.
- catalogo/empresas-estado.json: o nome, o setor, o NIF e a função de cada empresa, e os valores das fichas que estão errados na fonte e por isso não se usam.

O que se confere: em cada ficha o ativo é igual ao capital próprio mais o passivo, e não há duas empresas com as mesmas contas. Uma ficha que falhe não se
publica: fica na lista de falhas e a página diz que o valor não está disponível.
Saída: data/temas/empresas-estado.json.
"""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import unquote, urljoin

from .folhas import Livro
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "empresas-estado.json"
CATALOGO = RAIZ / "catalogo" / "empresas-estado.json"
CFP = "https://www.cfp.pt"
LISTA = f"{CFP}/pt/publicacoes/sectores-das-administracoes-publicas"
FICHEIROS = f"{CFP}/uploads/publicacoes_ficheiros/"
# Os relatórios anteriores já não estão na primeira página da lista: (fichas, quadros, página)
ANTERIORES = (
    ("20230216-fichas-individuais-relatorio-see.xlsx", "cfp-rel-02-2023-see-ds.xlsx", f"{LISTA}/sector-empresarial-do-estado-2020-2021"),
    ("20240228-fichas-individuais-relatorio-see.xlsx", "cfp-rel-03-2024-see-ds.xlsx", f"{LISTA}/sector-empresarial-do-estado-2021-2022"),
    ("20241127-fichas-individuais-relatorio-see.xlsx", "cfp-rel-12-2024-see-ds.xlsx", f"{LISTA}/sector-empresarial-do-estado-2022-2023"),
    ("fichas-individuais-see-e-ser-2023_2024.xlsx", "cfp-rel-09-2025-see-ds.xlsx", f"{LISTA}/sector-empresarial-do-estado-e-regional-2023-2024"),
)
CARTEIRA = "https://dados.gov.pt/api/1/datasets/carteira-de-participacoes-do-estado/"
CAMPOS = {
    "Número de Trabalhadores": "trab", "Volume de Negócios": "vn", "Gastos com Pessoal": "pes", "Fornecimentos e Serviços Externos": "fse", "Custo das Mercadorias Vendidas e das Matérias Consumidas": "cmv",
    "Total do Ativo": "ativo", "Capital Próprio": "cp", "Total do Passivo": "pas", "Capital Subscrito": "cap", "EBITDA": "ebitda", "Resultado Operacional (EBIT)": "ebit", "Resultado Líquido": "rl", "Dividendos": "div",
}
# O dono direto, na lista do relatório. A Direção-Geral do Tesouro (DGTF) passou a chamar-se Entidade do Tesouro e Finanças (ETF)
ACIONISTAS = {"DGTF": "Tesouro", "ETF": "Tesouro", "Parpública (1%) + DGTF": "Tesouro e Parpública", "FCT + IAPMEI": "FCT e IAPMEI", "DGTF+IAPMEI+Turismo+AICEP": "Tesouro, IAPMEI, Turismo de Portugal e AICEP", "ETF+IAPMEI+Turismo+AICEP": "Tesouro, IAPMEI, Turismo de Portugal e AICEP"}
# Quem recebeu do Estado, no quadro do relatório: o nome que a página mostra e as empresas a que corresponde
DESTINOS = (
    (r"^EDIA", "EDIA", ["edia"]), (r"^CP$", "CP", ["cp"]), (r"^Metro do Porto", "Metro do Porto", ["metro-do-porto"]), (r"^Metropolitano", "Metropolitano de Lisboa", ["metropolitano-de-lisboa"]), (r"^STCP", "STCP", []),
    (r"^Transtejo", "Transtejo Soflusa", ["transtejo-soflusa"]), (r"^Infraestruturas de Portugal", "Infraestruturas de Portugal", ["infraestruturas-de-portugal"]), (r"^NAV", "NAV Portugal", ["nav-portugal"]), (r"^TAP, SA", "TAP", ["tap"]),
    (r"^RTP", "RTP", ["rtp"]), (r"^Lusa", "Lusa", ["lusa"]), (r"^EPE integradas", "Hospitais e unidades locais de saúde", ["*saude"]), (r"^OPART \+", "OPART e teatros nacionais D. Maria II e São João", ["opart", "teatro-d-maria-ii", "teatro-sao-joao"]),
    (r"^Museus", "Museus e Monumentos de Portugal", ["museus-e-monumentos"]), (r"^Parpública", "Parpública", ["parpublica"]), (r"^TAP, SGPS", "TAP SGPS", ["tap-sgps"]), (r"Parque Escolar", "Construção Pública", ["construcao-publica"]), (r"^Outras empresas", "Outras empresas", []),
)


def numero(v) -> float | None:
    """Os ficheiros mais antigos têm os valores em texto («17 987 150 €», «12,5 %»)."""
    if v is None or isinstance(v, (int, float)):
        return v
    t = re.sub(r"[\s€]", "", str(v))
    pct = t.endswith("%")
    t = t.rstrip("%")
    if "," in t:
        t = t.replace(".", "").replace(",", ".")
    try:
        return float(t) / 100 if pct else float(t)
    except ValueError:
        return None


def _ano(v) -> int | None:
    m = re.match(r"(20[12]\d)", str(v).strip()) if v is not None else None  # num ficheiro há um «20247»
    return int(m.group(1)) if m else None


def ler_fichas(conteudo: bytes) -> dict[str, dict[int, dict[str, float]]]:
    """{sigla: {ano: {campo: valor}}}. Cada folha é uma empresa, com uma coluna por ano."""
    livro, saida = Livro(conteudo), {}
    for folha in livro.folhas:
        if folha.startswith("Índice"):
            continue
        colunas: dict[int, int] = {}
        v: dict[int, dict[str, float]] = {}
        for r in livro.linhas(folha):
            if not colunas:
                anos = {i: a for i, c in enumerate(r) if (a := _ano(c)) and len(str(c).strip()) < 8}
                if len(anos) >= 2:
                    colunas = anos
                continue
            nome = next((str(c).strip() for c in r if isinstance(c, str) and c.strip()), "")
            if nome not in CAMPOS:
                continue
            for i, a in colunas.items():
                x = numero(r[i]) if i < len(r) else None
                if x is not None:
                    v.setdefault(a, {})[CAMPOS[nome]] = x
        if not v:
            raise ValueError(f"Empresas do Estado: não encontrei os anos na ficha «{folha}»")
        saida[folha] = v
    return saida


def quadro(livro: Livro, *padroes: str, sem: str = "§") -> list[list] | None:
    """As linhas do quadro cujo título tem todas as expressões dadas."""
    for folha in livro.folhas:
        linhas = []
        for i, r in enumerate(livro.linhas(folha)):
            linhas.append(r)
            if i == 3 and not any(all(re.search(p, str(c), re.I) for p in padroes) and not re.search(sem, str(c), re.I) for x in linhas for c in x if isinstance(c, str)):
                linhas = []
                break
        if linhas:
            return linhas
    return None


def _colunas_ano(linhas: list[list], anos: list[int] | None = None) -> tuple[int, dict[int, int]]:
    """A linha dos anos e a coluna de cada um. Um quadro sem os anos escritos (o da saúde, no relatório de 2025) usa os do relatório."""
    for n, r in enumerate(linhas):
        c = {i: a for i, x in enumerate(r) if isinstance(x, float) and (a := _ano(int(x)))}
        if len(c) >= 2:
            return n, c
    for n, r in enumerate(linhas):
        c = [i for i, x in enumerate(r) if isinstance(x, float)]
        if len(c) >= 2 and anos:
            return n - 1, dict(zip(c[:2], anos, strict=True))
    raise ValueError("Empresas do Estado: quadro sem anos")


def linha(linhas: list[list], padrao: str, anos: list[int] | None = None) -> dict[int, float]:
    """Os valores de uma linha do quadro, por ano (o primeiro par de colunas)."""
    n, colunas = _colunas_ano(linhas, anos)
    for r in linhas[n + 1 :]:
        nome = next((str(c).strip() for c in r if isinstance(c, str)), "")
        if re.search(padrao, nome, re.I):
            return {a: x for i, a in sorted(colunas.items())[:2] if i < len(r) and (x := numero(r[i])) is not None}
    return {}


def limpar(t: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"\*+", "", t)).strip(" .,") if t else ""


def sem_acentos(t: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if not unicodedata.combining(c))


def ler_quadros(conteudo: bytes) -> dict:
    """Do ficheiro de quadros de um relatório: totais por setor, empresas financeiras, esforço do Estado, destino das despesas e lista de empresas."""
    livro, d = Livro(conteudo), {}
    q = quadro(livro, r"^Quadro", r"esforço financeiro", r"Estado com o SEE")
    if not q:
        raise ValueError("Empresas do Estado: falta o quadro do esforço financeiro")
    d["esforco"] = {k: linha(q, p) for k, p in (("recebe", r"^Receitas"), ("paga", r"^Despesas"), ("indemnizacoes", r"^Indemniza"), ("emprestimos", r"^Empréstimos"), ("capital", r"^Dotações"))}
    anos_rel = sorted(d["esforco"]["paga"])
    medidas = {"trab": r"^Número de trabalhadores", "vn": r"^Volume (de )?Negócios", "ebitda": r"^EBITDA", "rl": r"^Resultados? líquidos?"}
    for id, q in (("total", quadro(livro, r"^Quadro", r"síntese", r"não financeiras", sem=r"exce[cç]")), ("saude", quadro(livro, r"^Quadro", r"desempenho", r"sector da saúde", sem=r"SER\b")), ("outras", quadro(livro, r"^Quadro", r"outros sectores", r"não financeiro")), ("transportes", quadro(livro, r"^Quadro", r"desempenho", r"transportes e armazenagem do SEE"))):
        if q:
            d[id] = {k: linha(q, p, anos_rel) for k, p in medidas.items()}
    # As financeiras: dois blocos com três pares de colunas cada
    fin: dict[str, dict[int, dict[str, float]]] = {}
    bloco, colunas = 0, []
    for r in quadro(livro, r"^Quadro", r"(empresas financeiras do SEE|sector financeiro)") or []:
        anos = [(i, a) for i, x in enumerate(r) if isinstance(x, float) and (a := _ano(int(x)))]
        if len(anos) == 6:
            colunas, bloco = anos, bloco + 1
            continue
        nome = next((str(c).strip() for c in r if isinstance(c, str) and c.strip()), "")
        if not colunas or not nome or nome.startswith(("Por memória", "Total incl", "EFACEC", "Fonte", "Nota")):
            continue
        for j, (i, a) in enumerate(colunas):
            x = numero(r[i]) if i < len(r) else None
            campo = (("trab", "cap", "vn"), ("gor", "rl", "div"))[bloco - 1][j // 2]
            if x is not None and campo != "gor":
                fin.setdefault(nome, {}).setdefault(a, {})[campo] = x if campo == "trab" else round(x * 1e6)
    d["financeiras"] = fin
    q = quadro(livro, r"^Quadro", r"Despesas do Estado com o SEE")
    n, colunas_ano = _colunas_ano(q or [])
    pares = sorted(colunas_ano.items())[:6]
    destino: dict[str, dict[int, list[float]]] = {}
    for r in (q or [])[n + 1 :]:
        nome = next((str(c).strip() for c in r if isinstance(c, str) and c.strip()), "")
        x = next((y for y in DESTINOS if re.search(y[0], nome)), None)
        if not x:
            continue
        for j, (i, a) in enumerate(pares):
            destino.setdefault(x[1], {}).setdefault(a, [0.0, 0.0, 0.0])[j // 2] = round((numero(r[i]) if i < len(r) else None) or 0, 1)
    d["destino"] = destino
    d["lista"] = ler_lista(quadro(livro, r"^Quadro", r"Lista de empresas do SEE") or [])
    return d


def ler_lista(linhas: list[list]) -> list[dict]:
    """A lista de empresas: as numeradas são as empresas, e as que vêm a seguir sem número são as que lhes pertencem."""
    saida: list[dict] = []
    desvio = None
    for r in linhas:
        if desvio is None:
            k = next((i for i, c in enumerate(r) if str(c).strip() == "Sigla"), None)
            if k is not None:
                desvio = k - 2
            continue
        c = [r[desvio + i] if desvio + i < len(r) else None for i in range(7)]
        nome, sigla, pct = c[1], c[2], numero(c[3])
        if not isinstance(nome, str) or not isinstance(sigla, str) or pct is None:
            continue
        item = {"nome": limpar(nome.replace("“TAP SA”", "").replace("()", "")), "sigla": sigla.strip(), "pct": round(pct * 100, 1), "acionista": limpar(str(c[4] or "")), "epr": str(c[5] or "").strip() == "EPR", "cae": str(c[6] or "").strip()}
        if c[0] is not None and str(c[0]).strip():
            saida.append({**item, "grupo": []})
        elif saida:
            saida[-1]["grupo"].append({k: item[k] for k in ("nome", "pct", "acionista")})
    return saida


def escolher(fichas: list[tuple[str, dict]], cat: dict, falhas: list[str]) -> dict[str, dict[int, dict[str, float]]]:
    """Para cada empresa do catálogo, os valores de cada ano: do ficheiro mais novo para o mais antigo, sem os que o catálogo anula.
    `fichas` vem do mais antigo para o mais novo."""
    anula = {(x["ficheiro"], x["sigla"], a): set(x["campos"]) for x in cat["anular"] for a in x["anos"]}
    limpas: list[tuple[str, dict]] = []
    for nome, f in fichas:
        copia: dict = {}
        for sigla, anos in f.items():
            for a, v in anos.items():
                fora = next((c for (fic, s, y), c in anula.items() if fic in nome and s == sigla and y == a), set())
                copia.setdefault(sigla, {})[a] = {k: x for k, x in v.items() if k not in fora}
        # Contas iguais em duas empresas: nenhuma das duas se usa, até o catálogo dizer de quem são
        for a in {y for anos in copia.values() for y in anos}:
            vistos: dict[tuple, str] = {}
            for sigla, anos in copia.items():
                v = anos.get(a, {})
                for campos in (("ativo", "pas"), ("rl", "ebit")):
                    k = (campos, *(round(v.get(c, 0)) for c in campos))
                    if abs(k[1]) < 1000:
                        continue
                    if k in vistos:
                        falhas.append(f"{nome} {a}: {sigla} e {vistos[k]} têm os mesmos valores")
                        for s in (sigla, vistos[k]):
                            for c in campos:
                                copia[s][a].pop(c, None)
                    vistos[k] = sigla
        for sigla, anos in copia.items():
            for a, v in anos.items():
                if all(c in v for c in ("ativo", "cp", "pas")) and abs(v["ativo"] - v["cp"] - v["pas"]) > max(5, abs(v["ativo"]) * 0.005):
                    falhas.append(f"{nome} {a}: o balanço da {sigla} não fecha")
                    for c in ("ativo", "cp", "pas"):
                        v.pop(c)
        limpas.append((nome, copia))
    saida: dict[str, dict[int, dict[str, float]]] = {}
    for e in cat["empresas"]:
        for _, f in limpas:  # o mais novo escreve por cima
            for sigla in reversed([e["sigla"], *e.get("antes", [])]):
                for a, v in f.get(sigla, {}).items():
                    saida.setdefault(e["id"], {}).setdefault(a, {}).update(v)
    return saida


def totais(relatorios: list[tuple[dict, dict]], cat: dict) -> dict:
    """Trabalhadores, volume de negócios e resultado por setor em cada ano, dos quadros do CFP. O total das empresas não financeiras vem do quadro de síntese;
    quando esse quadro não bate com a soma das fichas (no relatório de 2025 ficou sem a TAP), usa-se a soma das fichas."""
    estado = {e["sigla"] for e in cat["empresas"]} | {s for e in cat["empresas"] for s in e.get("antes", [])} | set(cat["extintas"])
    anos: dict[int, dict] = {}
    for fichas, q in relatorios:
        for a in q["saude"]["trab"]:
            t: dict[str, dict[str, float]] = {}
            for k in ("trab", "vn", "ebitda", "rl"):
                u = 1 if k == "trab" else 1e6
                soma = sum((v.get(a, {}).get(k) or 0) for s, v in fichas.items() if s in estado) / u
                quadro_ = q["total"][k].get(a)
                base = max(abs(soma), 1)
                total = quadro_ if quadro_ is not None and abs(quadro_ - soma) < (base * 0.03 if k != "ebitda" else base * 0.6) else soma
                saude, outras = q["saude"][k][a], q["outras"][k][a]
                for s, x in (("saude", saude), ("outras", outras), ("transportes", total - saude - outras)):
                    t.setdefault(s, {})[k] = round(x, 1) if k != "trab" else round(x)
            f = next(v for n, v in q["financeiras"].items() if n == "Total")[a]
            t["financeiras"] = {"trab": round(f["trab"]), "vn": round(f["vn"] / 1e6, 1), "rl": round(f["rl"] / 1e6, 1)}
            anos[a] = t
    i = cat["intercalar"]
    for a in (i["ano"] - 1, i["ano"]):
        if a not in anos or a == i["ano"] - 1:  # um relatório completo do ano vale mais do que o intercalar
            anos[a] = {**anos.get(a, {}), **i[str(a)]}
    ordem = sorted(anos)
    return {"anos": ordem, **{s: {k: [anos[a][s].get(k) for a in ordem] for k in ("trab", "vn", "ebitda", "rl")} for s in ("saude", "transportes", "outras", "financeiras")}}


def ler_carteira(conteudo: bytes) -> dict:
    livro = Livro(conteudo)
    folha = next(f for f in livro.folhas if "Global" in f)
    grupos: list[dict] = []
    data = None
    for r in livro.linhas(folha):
        c = [r[i] if i < len(r) else None for i in range(8)]
        nome = c[1].strip() if isinstance(c[1], str) else ""
        if m := re.search(r"em (\d\d)-(\d\d)-(\d{4})", nome):
            data = f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
        if not nome or numero(c[3]) is None:
            continue
        if m := re.match(r"(\d(?:\.\d+)*)\.\s+(.+)", nome):
            grupos.append({"n": m.group(1), "nome": limpar(m.group(2)), "itens": [], "estado": round(numero(c[6]) or 0, 2)})
        elif grupos and not nome.startswith("Total"):
            i = {"nome": limpar(nome), "capital": round(numero(c[3]), 2), "titulos": numero(c[4]), "valor": round(numero(c[6]) or 0, 2), "pct": numero(c[7])}
            if c[2] == "EPR":
                i["epr"] = True
            grupos[-1]["itens"].append({k: v for k, v in i.items() if v is not None})
    liq = []
    f = next((f for f in livro.folhas if "Liquida" in f), None)
    for r in livro.linhas(f) if f else []:
        c = [r[i] if i < len(r) else None for i in range(5)]
        if isinstance(c[1], str) and isinstance(c[3], float) and not c[1].strip().startswith("Total"):
            liq.append({"nome": limpar(c[1]), "valor": round(c[3], 2), "pct": numero(c[4])})
    total = next((g["estado"] for g in grupos if g["nome"] == "Total"), None)
    grupos = [g for g in grupos if g["itens"]]
    if not data or len(grupos) < 8 or not total or abs(sum(i["valor"] for g in grupos for i in g["itens"]) - total) > 5:
        raise ValueError(f"Carteira do Estado: os valores não somam o total ({data}, {len(grupos)} grupos)")
    return {"data": data, "total": total, "grupos": grupos, "liquidacoes": liq}


def capital_na_carteira(carteira: dict, e: dict) -> dict | None:
    """A participação do Tesouro na empresa, pela carteira. Compara-se o nome sem acentos nem pontuação."""
    chave = lambda t: re.sub(r"[^a-z0-9]+", " ", re.sub(r"\b(s\.? ?a|e\.? ?p\.? ?e)\b\.?", " ", sem_acentos(t.replace("‑", "-")))).split()  # noqa: E731
    alvo = set(chave(e.get("carteira") or e["nome"])) - {"de", "do", "da", "dos", "das", "e", "administracao", "sociedade"}
    melhor = None
    for g in carteira["grupos"]:
        for i in g["itens"]:
            c = set(chave(i["nome"])) - {"de", "do", "da", "dos", "das", "e", "administracao", "admnistracao", "sociedade"}
            p = len(alvo & c) / max(1, len(alvo | c))
            if p >= 0.6 and (melhor is None or p > melhor[0]):
                melhor = (p, i)
    return {k: melhor[1][k] for k in ("capital", "valor", "pct") if k in melhor[1]} if melhor else None


def conferir(d: dict) -> None:
    e = d["empresas"]
    u = len(d["anos"]) - 1
    com = [x for x in e if x["v"]["rl"][u] is not None]
    if len(e) < 85 or len(com) < 80:
        raise ValueError(f"Empresas do Estado: {len(e)} empresas, {len(com)} com resultado em {d['anos'][u]}")
    for x in e:
        for i, a in enumerate(d["anos"]):
            t = [x["v"][k][i] for k in ("ativo", "cp", "pas")]
            if None not in t and abs(t[0] - t[1] - t[2]) > max(5, abs(t[0]) * 0.005):
                raise ValueError(f"Empresas do Estado: o balanço da {x['curto']} não fecha em {a}")
    ev = d["evolucao"]
    if not all(100_000 < sum(ev[s]["trab"][i] or 0 for s in ("saude", "transportes", "outras")) < 300_000 for i, a in enumerate(ev["anos"]) if ev["saude"]["trab"][i]):
        raise ValueError("Empresas do Estado: trabalhadores fora do normal")
    es = d["esforco"]
    for i, a in enumerate(es["anos"]):
        if abs(es["paga"][i] - es["indemnizacoes"][i] - es["emprestimos"][i] - es["capital"][i]) > 3:
            raise ValueError(f"Empresas do Estado: o esforço financeiro de {a} não soma")


def _obter(http: Cliente, url: str) -> bytes:
    return http.obter(url, tamanho_maximo=20 * 1024 * 1024).conteudo


def descobrir(http: Cliente) -> list[tuple[str, str, str]]:
    """Os relatórios com fichas individuais: os conhecidos e os que a lista do CFP tenha a mais."""
    saida = list(ANTERIORES)
    pagina = http.obter(LISTA).texto
    for p in dict.fromkeys(re.findall(r'href="([^"]*sec?tor-empresarial[^"]*)"', pagina)):
        p = urljoin(CFP, p)
        if any(p == x[2] for x in saida):
            continue
        ligacoes = [unquote(x).rsplit("/", 1)[-1] for x in re.findall(r'href="([^"]*\.xlsx[^"]*)"', http.obter(p).texto)]
        fichas, quadros = next((x for x in ligacoes if "ficha" in x.lower()), None), next((x for x in ligacoes if re.search(r"-ds", x.lower())), None)
        if fichas and quadros:
            saida.append((fichas, quadros, p))
    return saida


def montar(relatorios: list[tuple[str, dict, dict, str]], carteira: dict, cat: dict, falhas: list[str]) -> dict:
    """`relatorios`: (nome do ficheiro, fichas, quadros, página), do mais antigo para o mais novo."""
    valores = escolher([(n, f) for n, f, _, _ in relatorios], cat, falhas)
    conhecidas = {e["sigla"] for e in cat["empresas"]} | {s for e in cat["empresas"] for s in e.get("antes", [])} | set(cat["extintas"]) | set(cat["regionais"])
    falhas += [f"{n}: a empresa «{s}» não está no catálogo" for n, f, _, _ in relatorios[-1:] for s in f if s not in conhecidas]
    # As empresas financeiras vêm dos quadros, com menos campos
    for e in cat["empresas"]:
        if "financeira" in e:
            for _, _, q, _ in relatorios:
                for nome, anos in q["financeiras"].items():
                    if nome.startswith(e["financeira"]):
                        for a, v in anos.items():
                            valores.setdefault(e["id"], {})[a] = v
    anos = sorted({a for v in valores.values() for a in v})
    lista = {x["sigla"]: x for x in relatorios[-1][2]["lista"]}
    empresas = []
    for e in cat["empresas"]:
        l = next((lista[s] for s in (e.get("lista"), e["sigla"], e["curto"].replace("‑", "-")) if s and s in lista), None) or next((x for x in lista.values() if sem_acentos(limpar(x["nome"]))[:38] == sem_acentos(limpar(e["nome"].replace("‑", "-").replace("–", "-")))[:38]), None)
        if not l:
            falhas.append(f"«{e['curto']}» não está na lista de empresas do relatório")
        v = valores.get(e["id"], {})
        x = {"id": e["id"], "curto": e["curto"], "nome": e["nome"], "setor": e["setor"], "faz": e["faz"], "nif": e["nif"], "pct": l["pct"] if l else None, "acionista": ACIONISTAS.get(l["acionista"], l["acionista"]) if l else None, "epr": l["epr"] if l else None, "grupo": l["grupo"] if l else [],
             "contas": "grupo" if e["sigla"] in cat["consolidadas"] else "empresa", "v": {k: [None if (y := v.get(a, {}).get(k)) is None else round(y) for a in anos] for k in ("trab", "vn", "pes", "fse", "cmv", "ativo", "cp", "pas", "cap", "ebitda", "ebit", "rl", "div")},
             "notas": [n["motivo"] for n in cat["anular"] if n.get("mostrar") and n["sigla"] in (e["sigla"], *e.get("antes", []))]}
        for k in ("ate", "quebra"):
            if k in e:
                x[k] = e[k]
        if c := capital_na_carteira(carteira, e):
            x["carteira"] = c
        if e.get("financeira"):
            x["financeira"] = True
        empresas.append(x)
    esforco: dict[int, dict] = {}
    destino: dict[str, dict[int, list[float]]] = {}
    for _, _, q, _ in relatorios:
        for k, v in q["esforco"].items():
            for a, y in v.items():
                esforco.setdefault(a, {})[k] = round(y, 1)
        for n, v in q["destino"].items():
            destino.setdefault(n, {}).update(v)
    ea = sorted(esforco)
    return {
        "anos": anos, "setores": cat["setores"], "empresas": empresas, "evolucao": totais([(f, q) for _, f, q, _ in relatorios], cat), "negativas": cat["intercalar"]["negativas"],
        "esforco": {"anos": ea, **{k: [esforco[a][k] for a in ea] for k in ("recebe", "paga", "indemnizacoes", "emprestimos", "capital")}},
        "destino": [{"nome": x[1], "ids": x[2], "v": {str(a): destino[x[1]].get(a, [0, 0, 0]) for a in ea}} for x in DESTINOS if x[1] in destino and any(any(y) for y in destino[x[1]].values())],
        "carteira": carteira, "relatorios": [{"anos": sorted({a for v in f.values() for a in v}), "url": p} for _, f, _, p in relatorios], "intercalar": {k: cat["intercalar"][k] for k in ("ano", "url", "titulo")},
    }


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00")) < timedelta(days=7):
        return False
    http = http or Cliente(tempo_limite=120)
    cat = json.loads(CATALOGO.read_text(encoding="utf-8"))
    relatorios = [(f, ler_fichas(_obter(http, FICHEIROS + f)), ler_quadros(_obter(http, FICHEIROS + q)), p) for f, q, p in descobrir(http)]
    recursos = [r for r in json.loads(http.obter(CARTEIRA).texto)["resources"] if r["format"] == "xlsx" and not re.search(r"principal|acess|liquida", r["title"], re.I)]
    carteira = ler_carteira(_obter(http, max(recursos, key=lambda r: re.sub(r".*?(\d\d)-?(\d\d)-?(\d{4})\.xlsx$", r"\3\2\1", r["url"]))["url"]))
    falhas: list[str] = []
    d = {"atualizado": agora.strftime("%Y-%m-%dT%H:%MZ"), "fonte": "Conselho das Finanças Públicas e Entidade do Tesouro e Finanças", **montar(relatorios, carteira, cat, falhas)}
    conferir(d)
    mudou = {k: v for k, v in d.items() if k != "atualizado"} != {k: v for k, v in antes.items() if k != "atualizado"}
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    if falhas:
        raise ValueError(f"Empresas do Estado: guardado, mas há {len(falhas)} avisos ({'; '.join(falhas)[:600]})")
    return mudou
