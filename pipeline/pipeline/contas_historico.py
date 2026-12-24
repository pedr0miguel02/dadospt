"""Contas das câmaras municipais de 2003 a 2019 (DGAL, contas de gerência em POCAL), em ODS.

Antes de 2020 a DGAL publicou, para cada ano, um ficheiro por quadro (receitas correntes, de capital e fiscais, despesas
correntes e de capital, aquisição de bens de capital), com uma linha por município e as rubricas da mesma classificação
económica (Decreto-Lei n.º 26/2002) que as contas desde 2020 (autarquias_dgal.py). Daqui saem:

- contas_historico.json: a receita e a despesa de cada câmara pelos mesmos capítulos (e impostos) de contas.json;
- contas_historico_rubricas.json: as rubricas que significam o mesmo desde então, com o código de 10 algarismos de
  contas_receita.json e contas_despesa.json (as da receita com um «r» à frente), e o investimento por tipo de bem.

Conferência: em cada município e ano, a soma dos capítulos tem de dar o total que a DGAL publica no mesmo quadro (com uma
tolerância de 2 €); onde não der, o ano desse município fica sem valores e é dito na saída. Os quadros não têm as
reposições (capítulo 15 da receita), que ficam sem valor. Alguns anos não trazem todos os municípios.

São contas fechadas: não mudam. Corre-se à mão (python -m pipeline contas-historico) e o resultado fica no repositório.
"""

from __future__ import annotations

import html
import io
import json
import re
import unicodedata
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from xml.etree import ElementTree

from .autarquias_dgal import DESPESAS, PAGINA_CONTAS, PASTA, RECEITAS, TAMANHO
from .financas_locais import Municipios, ligacoes
from .rede import Cliente

ANOS = range(2003, 2020)
SAIDA = PASTA / "contas_historico.json"
SAIDA_RUBRICAS = PASTA / "contas_historico_rubricas.json"
TOLERANCIA = 2.0
OFFICE = "{urn:oasis:names:tc:opendocument:xmlns:office:1.0}"
TABLE = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"

# O nome de cada quadro na página (sem acentos); o ODS é o primeiro ficheiro com esse nome que se consegue ler
QUADROS = {
    "rcorr": r"receitas? correntes?",
    "rcap": r"receitas? (de )?capital",
    "rfis": r"receitas? fiscais",
    "dcorr": r"despesas? correntes?",
    "dcap": r"despesas? (de )?capital",
    "inv": r"aquisicao (de )?bens (de )?capital",
}

# Rubricas abaixo do capítulo que têm o mesmo significado desde o ano indicado até hoje (o código é o mesmo do SNC-AP).
# As transferências do Orçamento do Estado só contam desde 2007: antes, os mesmos códigos eram de outros fundos (o Fundo
# Geral Municipal, o Fundo de Coesão Municipal e o Fundo de Base Municipal).
LONGAS = {
    "rcorr": {"0401": 2007, "0402": 2007, "06030101": 2007, "06030102": 2007, "06030103": 2007, "0608": 2003, "0609": 2003},
    "rcap": {"10030101": 2007, "10030104": 2003, "100307": 2003, "1004": 2003, "1009": 2003, "1205": 2003, "1206": 2003},
    "dcorr": {
        "0101": 2003, "0102": 2003, "0103": 2003, "0201": 2003, "0202": 2003, "0301": 2003, "0305": 2003,
        "0405": 2003, "0407": 2003, "0408": 2003,
    },
    "dcap": {"0701": 2003, "0702": 2003, "0703": 2003, "0805": 2003, "0807": 2006, "0808": 2003, "1005": 2003, "1006": 2003},
}


def _normal(t: str) -> str:
    t = unicodedata.normalize("NFD", t.lower().replace("_", " "))
    return re.sub(r"\s+", " ", "".join(c for c in t if not unicodedata.combining(c))).strip()


# ---------------------------------------------------------------- leitura

def folhas_ods(conteudo: bytes) -> list[list[list[str | None]]]:
    """As folhas de um ODS como listas de linhas, com as células repetidas abertas e os números com o valor exato."""
    raiz = ElementTree.fromstring(zipfile.ZipFile(io.BytesIO(conteudo)).read("content.xml"))
    folhas = []
    for tabela in raiz.iter(f"{TABLE}table"):
        linhas: list[list[str | None]] = []
        for linha in tabela.iter(f"{TABLE}table-row"):
            celulas: list[str | None] = []
            for c in linha:
                if c.tag not in (f"{TABLE}table-cell", f"{TABLE}covered-table-cell"):
                    continue
                v = c.get(f"{OFFICE}value")
                if v is None:
                    v = "".join(c.itertext()).strip() or None
                n = int(c.get(f"{TABLE}number-columns-repeated", "1"))
                celulas += [v] * (n if n <= 200 else 0)  # as últimas células vazias vêm repetidas milhares de vezes
            vezes = int(linha.get(f"{TABLE}number-rows-repeated", "1"))
            linhas += [celulas] * (vezes if vezes <= 20 else 1)
        folhas.append(linhas)
    return folhas


def _numero(v) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _titulo(v) -> bool:
    """Se uma célula do cabeçalho é texto (um nome ou o código de uma rubrica) e não um valor."""
    t = str(v).strip()
    return bool(t) and (_numero(t) is None or re.fullmatch(r"\d{2}(\.\d{2})*", t) is not None)


def ler_quadro(conteudo: bytes, municipios: Municipios) -> tuple[list[str], dict[str, list[float | None]]]:
    """(cabeçalho de cada coluna, {município: valores}) da folha de um quadro que tem a lista dos municípios. O
    cabeçalho junta o texto das várias linhas de títulos de cada coluna, sem acentos e em minúsculas."""
    linhas: list = []
    com_nome: list[tuple[int, str]] = []
    for folha in folhas_ods(conteudo):
        achados = []
        for i, l in enumerate(folha):
            if l and l[0] and _numero(l[0]) is None and sum(1 for x in l[1:] if _numero(x) is not None) >= 5:
                c = municipios.codigo(str(l[0]).strip())
                if c:
                    achados.append((i, c))
        if len(achados) > len(com_nome):
            linhas, com_nome = folha, achados
    if len(com_nome) < 290:
        raise ValueError(f"quadro com só {len(com_nome)} municípios")
    if len({c for _, c in com_nome}) != len(com_nome):
        raise ValueError("quadro com municípios repetidos")
    primeira = com_nome[0][0]
    inicio = next((i for i, l in enumerate(linhas[:primeira]) if l and l[0] and re.match(r"munic[ií]pio", str(l[0]).strip(), re.I)), max(0, primeira - 5))
    # (nalguns anos a linha do primeiro município não casa com a lista e ficaria no cabeçalho: só contam textos)
    titulos = [l for l in linhas[inicio:primeira] if sum(1 for x in l[1:] if _numero(x) is not None) < 5 or all(_titulo(x) for x in l[1:] if x)]
    largura = max(len(linhas[i]) for i, _ in com_nome)
    cab = [_normal(" / ".join(str(l[j]).strip() for l in titulos if j < len(l) and l[j] and _titulo(l[j]))) for j in range(1, largura)]
    return cab, {c: [_numero(x) for x in linhas[i][1:]] for i, c in com_nome}


# ---------------------------------------------------------------- colunas

def _coluna(cab: list[str], *padroes: str, desde: int = 0) -> int | None:
    """A primeira coluna cujo cabeçalho casa com um dos padrões."""
    return next((j for j in range(desde, len(cab)) if any(re.search(p, cab[j]) for p in padroes)), None)


def _total_depois(cab: list[str], j: int | None) -> int | None:
    """A primeira coluna «Total» depois da coluna j."""
    return None if j is None else _coluna(cab, r"(^|/ )total\b", desde=j + 1)


def colunas(quadro: str, cab: list[str]) -> dict[str, int]:
    """{rubrica do site: coluna} e «total», num quadro."""
    c = lambda *p, desde=0: _coluna(cab, *p, desde=desde)  # noqa: E731
    if quadro == "rcorr":
        multas = c(r"04\.02 ")
        taxas = c(r"0?4\W* ?taxas, multas e outras penalidades$")
        t06 = c(r"0?6\W* ?(total )?transf\w*\.? correntes$", r"total transferencias correntes")
        res = {
            "impostos_diretos": c(r"impostos direc?tos"), "impostos_indiretos": c(r"impostos indirec?tos"),
            "taxas": taxas if taxas is not None else _total_depois(cab, multas),
            "rendimentos": c(r"rendimentos d[ae] propriedade"),
            "transf_correntes": t06 if t06 is not None else _total_depois(cab, c(r"06\.09 ")),
            "vendas": c(r"07\W* ?(total )?venda de bens e servicos( correntes)?$"), "outras_correntes": c(r"outras receitas correntes"),
        }
        res["total"] = c(r"^(total )?receitas correntes$", r"total (das )?receitas correntes", desde=(res["outras_correntes"] or 0) + 1)
    elif quadro == "rcap":
        ativos = c(r"11\W* ?(total )?ac?tivos financeiros")
        res = {
            "venda_investimento": c(r"venda (de )?bens (de )?investimento"),
            "transf_capital": (ativos - 1) if ativos else None, "ativos": ativos,
            "passivos": c(r"(^|/ )12\W* ?(total )?passivos financeiros$", r"total passivos financeiros"),
            "outras_capital": c(r"outras receitas de capital"),
        }
        res["total"] = c(r"(total )?receitas (de )?capital$", desde=(res["outras_capital"] or 0) + 1)
    elif quadro == "rfis":
        res = {"imi": c(r"\bimi\b"), "iuc": c(r"imposto unico de circulacao", r"imposto municipal sobre veiculos"), "imt": c(r"\bimt\b"), "derrama": c(r"derrama")}
    elif quadro == "dcorr":
        pessoal = c(r"total (das )?despesas com (o )?pessoal", r"(^|/ )01 / despesas com o pessoal", r"despesas com (o )?pessoal$")
        res = {
            "pessoal": pessoal, "bens_servicos": c(r"total bens e servicos", r"02 / aquisicao de bens e servicos"),
            "juros": c(r"total juros e outros encargos", r"03 / juros e outros encargos"),
            "transf_correntes": c(r"total transferencias correntes", r"04 / transferencias correntes$"),
        }
        tc = res["transf_correntes"]
        res |= {"subsidios": tc + 1 if tc is not None else None, "outras_correntes": tc + 2 if tc is not None else None, "total": tc + 3 if tc is not None else None}
    elif quadro == "dcap":
        at = c(r"0?9\W* ?/? ?(total )?ac?tivos financeiros")
        res = {
            "investimento": c(r"total aquisicao (de )?bens (de )?capital", r"(^|/ )07 / aquisicao (de )?bens (de )?capital"),
            "transf_capital": at - 1 if at else None, "ativos": at,
            "passivos": c(r"total passivos financeiros", r"10 / passivos financeiros$"),
            "outras_capital": c(r"outras despesas (de )?capital"),
        }
        res["total"] = c(r"(total )?(de )?despesas (de )?capital$", desde=(res["outras_capital"] or 0) + 1)
    elif quadro == "inv":
        res = {}
        for j, t in enumerate(cab):
            m = re.search(r"(?:^|/ )\D{0,3}(07\.0[13](?:\.\d{2}){1,2})(?![.\d])", t)
            if m and "total" not in t:
                res.setdefault(m.group(1).replace(".", ""), j)
        res["investimentos"] = c(r"07\.01 (/ )?(total )?investimentos")
        res["dominio"] = c(r"07\.03 (/ )?(total )?bens d[eo] dominio publico")
        res["total"] = c(r"(^|/ )(total )?07 (/ )?aquisicao (de )?bens (de )?capital")
    else:
        res = {"reposicoes": c(r"reposicoes nao abatidas"), "total": c(r"total receitas do exercicio")}
    falta = [k for k, v in res.items() if v is None]
    if falta:
        raise ValueError(f"{quadro}: colunas por encontrar: {falta}")
    return res  # type: ignore[return-value]


def longas(quadro: str, cab: list[str], ano: int) -> dict[str, int]:
    """{rubrica de 10 algarismos: coluna} das rubricas com série longa que o quadro tem nesse ano."""
    res: dict[str, int] = {}
    for codigo, desde in LONGAS.get(quadro, {}).items():
        if ano < desde:
            continue
        ponto = r"\.".join(re.findall("..", codigo))
        j = _coluna(cab, rf"(?:^|/ |[^\d.])0?{ponto.removeprefix('0')}(?![.\d])")
        if j is None:
            raise ValueError(f"{quadro} de {ano}: falta a rubrica {codigo}")
        res[codigo.ljust(10, "0")] = j
    return res


# ---------------------------------------------------------------- juntar os quadros

def ler_ano(ano: int, quadros: dict[str, tuple[list[str], dict[str, list[float | None]]]]) -> tuple[dict, dict, list[str], list[str]]:
    """(contas do ano como em contas.json, {município: {rubrica: valor}}, municípios sem o investimento por tipo, avisos)."""
    sem_tipos: list[str] = []
    avisos: list[str] = []
    receitas: dict[str, dict[str, float]] = {}
    despesas: dict[str, dict[str, float]] = {}
    rubricas: dict[str, dict[str, int]] = {}
    destino = {"rcorr": receitas, "rcap": receitas, "rfis": receitas, "dcorr": despesas, "dcap": despesas}
    maus: dict[int, set[str]] = {id(receitas): set(), id(despesas): set()}
    for q, (cab, linhas) in quadros.items():
        cols = colunas(q, cab)
        para = destino.get(q)
        extra = longas(q, cab, ano)
        for c, vs in linhas.items():
            def valor(j: int) -> float:
                return (vs[j] if j < len(vs) else None) or 0.0  # noqa: B023 - usada só nesta volta
            if q in ("rcorr", "rcap", "dcorr", "dcap"):
                soma = sum(valor(j) for k, j in cols.items() if k != "total")
                if abs(soma - valor(cols["total"])) > TOLERANCIA:
                    avisos.append(f"{ano} {q} {c}: os capítulos somam {soma:.0f} e o total é {valor(cols['total']):.0f}")
                    maus[id(para)].add(c)
                    continue
            if q == "inv":
                folhas = {k: valor(j) for k, j in cols.items() if k.isdigit() and k not in ("070103", "070104", "070302", "070303")}
                partes = valor(cols["investimentos"]) + valor(cols["dominio"])
                if abs(sum(folhas.values()) - partes) > TOLERANCIA:
                    avisos.append(f"{ano} inv {c}: as rubricas somam {sum(folhas.values()):.0f} e o total é {partes:.0f}")
                    sem_tipos.append(c)
                    continue
                r = rubricas.setdefault(c, {})
                for k, v in folhas.items():
                    if round(v):
                        r[k.ljust(10, "0")] = round(v)
                for g in ("070103", "070104", "070302", "070303"):
                    v = sum(x for k, x in folhas.items() if k.startswith(g))
                    if round(v):
                        r[g.ljust(10, "0")] = round(v)
                continue
            para.setdefault(c, {}).update({k: valor(j) for k, j in cols.items() if k != "total"})
            r = rubricas.setdefault(c, {})
            for k, j in extra.items():
                if round(valor(j)):
                    # (a receita e a despesa têm códigos iguais: as da receita levam um «r»)
                    r[("r" if para is receitas else "") + k] = round(valor(j))
    # Um município sem um dos quadros (ou com um quadro que não fecha) fica sem esse lado nesse ano
    for lado, qs in ((receitas, ("rcorr", "rcap", "rfis")), (despesas, ("dcorr", "dcap"))):
        for c in list(lado):
            if c in maus[id(lado)] or any(c not in quadros[q][1] for q in qs):
                del lado[c]
    contas = {
        "receitas": {c: [round(v[k]) if k in v else None for k in RECEITAS] for c, v in sorted(receitas.items())},
        "despesas": {c: [round(v[k]) if k in v else None for k in DESPESAS] for c, v in sorted(despesas.items())},
    }
    return contas, rubricas, sorted(sem_tipos), avisos


def enderecos(pagina: str) -> dict[int, dict[str, list[str]]]:
    """{ano: {quadro: [endereços]}} dos ficheiros de 2003 a 2019."""
    res: dict[int, dict[str, list[str]]] = {}
    blocos = re.split(r"Contas? de [Gg]er[êe]ncia (\d{4})", html.unescape(pagina))
    for k in range(1, len(blocos) - 1, 2):
        ano = int(blocos[k])
        if ano not in ANOS:
            continue
        for texto, url in ligacoes(blocos[k + 1]):
            t = _normal(texto)
            for q, padrao in QUADROS.items():
                if re.match(padrao, t):
                    res.setdefault(ano, {}).setdefault(q, []).append(url)
    return res


def recolher(cliente: Cliente | None = None, pasta_local: Path | None = None) -> bool:
    """Lê os 17 anos e grava os dois ficheiros. Com pasta_local, usa os ficheiros já descarregados ({ano}-{quadro}.bin)."""
    cliente = cliente or Cliente(tempo_limite=300)
    municipios = Municipios()
    lista = enderecos(cliente.obter(PAGINA_CONTAS).texto)
    anos: dict[str, dict] = {}
    por_camara: dict[str, dict[str, list[int | None]]] = {}
    sem_investimento: dict[str, list[str]] = {}
    for i, ano in enumerate(ANOS):
        quadros = {}
        for q in QUADROS:
            local = pasta_local / f"{ano}-{q}.bin" if pasta_local else None
            erros = []
            for url in [None] if local and local.exists() else lista.get(ano, {}).get(q, []):
                try:
                    dados = local.read_bytes() if url is None else cliente.obter(url, tamanho_maximo=TAMANHO).conteudo or b""
                    quadros[q] = ler_quadro(dados, municipios)
                    break
                except (KeyError, ValueError, zipfile.BadZipFile, ElementTree.ParseError) as e:
                    erros.append(str(e)[:120])
            if q not in quadros:
                raise ValueError(f"{ano}: sem o quadro {q} ({'; '.join(erros) or 'não está na página'})")
        contas, rubricas, sem_tipos, avisos = ler_ano(ano, quadros)
        for a in avisos:
            print(f"  {a}")
        anos[str(ano)] = contas
        if sem_tipos:
            sem_investimento[str(ano)] = sem_tipos
        for c, rs in rubricas.items():
            for r, v in rs.items():
                por_camara.setdefault(c, {}).setdefault(r, [None] * len(ANOS))[i] = v
        print(f"DGAL: {ano}, {len(contas['receitas'])} câmaras com receita e {len(contas['despesas'])} com despesa.")
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    base = {"url": PAGINA_CONTAS, "fonte": "DGAL", "atualizado": agora}
    SAIDA.write_text(json.dumps({"receitas": list(RECEITAS), "despesas": list(DESPESAS), "anos": anos, **base},
                                ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    desde = {("r" if q[0] == "r" else "") + k.ljust(10, "0"): a for q, d in LONGAS.items() for k, a in d.items()}
    SAIDA_RUBRICAS.write_text(json.dumps({
        "anos": [str(a) for a in ANOS],
        "desde": dict(sorted(desde.items())),
        "sem_investimento": sem_investimento,
        "camaras": {c: dict(sorted(v.items())) for c, v in sorted(por_camara.items())},
        **base,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
