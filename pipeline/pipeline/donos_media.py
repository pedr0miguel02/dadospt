"""Donos dos órgãos de comunicação social (página /comunicacao-social): registos ativos, proprietários, participações e contas.

Duas fontes da ERC:
  - as listas de registos ativos (publicações periódicas, rádios, televisões, serviços só na internet e empresas noticiosas), que a ERC publica
    como folhas de cálculo na página «Listagem de registos»: https://www.erc.pt/pt/registo-de-ocs/listagem-de-registos-
  - o Portal da Transparência dos Media (Lei n.º 78/2015): quem detém o capital de cada entidade e as contas anuais que cada uma entregou:
    https://portaltransparencia.erc.pt
O portal tem mais de mil entidades. Cada execução volta a ver só algumas (as que foram vistas há mais tempo), de modo que todas se atualizam uma vez por mês; o
que se leu fica em data/donos-media-registos.json. As pessoas singulares nunca se guardam pelo nome: ficam como «pessoa singular».
Os registos de SEM_NOME contam nos totais, mas ficam sem nome.
Saída: data/temas/donos-media.json.
"""

from __future__ import annotations

import hashlib
import html
import json
import re
import time
import unicodedata
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from difflib import get_close_matches
from pathlib import Path
from urllib.parse import quote

from .concelhos_pt import CONCELHOS
from .folhas import Livro
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "donos-media.json"
BRUTO = RAIZ / "data" / "donos-media-registos.json"
LISTAS = "https://www.erc.pt/pt/registo-de-ocs/listagem-de-registos-"
PORTAL = "https://portaltransparencia.erc.pt"
API = PORTAL + "/Umbraco/Api/"
FOLHA = "https://docs.google.com/spreadsheets/d/{}/export?format=xlsx"
PRIMEIRO_ANO = 2017
DIAS_LISTAS, DIAS_ENTIDADE = 6, 30
ENTIDADES_POR_VEZ, SEGUNDOS = 60, 420
PESSOA = "-"  # no lugar do nome, para uma pessoa singular
TIPOS = {"PP": 0, "OR": 1, "OT": 2, "SPDEI": 3, "EN": 4}

# Organizações que não estão no portal: reconhecem‑se por estas palavras; o que sobra são nomes de pessoas
ORGANIZACAO = re.compile(
    r"\b(lda|limitada|unipessoal|s\.?a\.?|sgps|crl|inc|gmbh|llc|ltd|spa|s\.?l\.?u?|s\.r\.l|bv|b\.v|associa\w*|funda\w*|jornal\w*|r[aá]dio\w*|r\.|tv|televis\w*|universidade|"
    r"instituto|ordem|igreja|par[oó]quia\w*|diocese|clube|sindicato|liga|centro|c[aâ]mara municipal|munic[ií]pio|cooperativa|partido|confedera\w*|federa\w*|editora|edi[cç][oõ]es|imprensa|"
    r"media|m[eé]dia|comunica\w*|press\w*|publica\w*|grupo|sociedade|companhia|empresa|jesuítas|irm[aã]s?|semin[aá]rio|movimento|uni[aã]o|mosteiro|convento|santu[aá]rio|"
    r"congrega\w*|prov[ií]ncia|santa casa|miseric[oó]rdia|escola|agrupamento|col[eé]gio|faculdade|academia|c[ií]rculo|comiss[aã]o|conselho|dire[cç][aã]o|secretari\w*|minist[eé]rio|"
    r"ex[eé]rcito|marinha|for[cç]a a[eé]rea|guarda|pol[ií]cia|bombeiros|junta|freguesia|casa|obra|causa|c[aá]ritas|corpo|servi[cç]os?|loja|digital|magazines?|multim[eé]dia|"
    r"grande oriente|testemunhas|assembleia|núcleo|grémio|ateneu|sporting|sport|futebol|turismo|bibliot\w*|museu|teatro|arquivo|automóvel|banco|caixa|editorial|livraria|"
    r"gr[aá]fica|estudos|estado-maior|apostolado|legi[aã]o|rede|portal|online|revista|voz|not[ií]cias?|di[aá]rio|semanário|region\w*|nacional|portuguesa|português|"
    r"internacional|europ\w*|comunidade|cond[eé]|confraria|societ\w*|crecor|forbes|fraternidade|iscsp|kaizen|editores|tribunal|benfica|filarm[oó]nica|sociedades?|courrier|agência|"
    r"ipss|a\.?c\.?d\.?|coletivo|colectivo|projeto|projecto|produ[cç][oõ]es|studio|est[uú]dio|web|gaming|consult\w*|marketing|agora|evang[eé]lic\w*|crist[aã]o?s?|dream\w*|music\w*|m[uú]sica\w*)\b", re.I)
# Mais palavras de organizações, para os nomes que o portal regista como entidades coletivas
OUTRAS = re.compile(
    r"\b(direc[cç][aã]o|limited|unlimited|plc|holdings?|kg|n\.?v\.?|c\.?v\.?|s\.?p\.?a\.?|s\.?c\.?sp|trading|sad|fundo|fondul|group|corporation|company|foundation|acc?[cç][aã]o|arciprestado|arquidiocese|patriarcado|bloco|"
    r"lar|rancho|regi[aã]o|f[oó]rum|comit[eé]|c[aâ]mara|cofre|f[aá]brica|mission[aá]rios|irmandade|renovamento|conven[cç][aã]o|unidade|sociedad|ass(oc)?|club|bomb|media[cç][aã]o|sincronia|tempo|e\.?p\.?e|"
    r"fund|bank|partners|invest\w*|capital|ventures|international|global|technology|systems|s\.?[aà]\.? ?r\.?l)\b", re.I)
HERANCA = re.compile(r"heran[cç]a|cabe[cç]a de casal|sem determina[cç][aã]o de parte|^herdeiros|herdeiros$", re.I)
SAO_PESSOAS = {"antoniojoaomadeiraesperancagata", "antonioruisantaritamadeirateixeira", "joseestevaocruz", "paulomanuelcoimbranunesabreu"}
# Registos que o site conta nos totais sem mostrar o nome, a pedido de quem o gere: identificam-se pelo resumo SHA-256 da chave do nome
SEM_NOME = {"cf67dfaea0d4c0b1733254c2930f10eff0c0bc1bde83fb89fa939c5f55873239"}
RESERVADO = "reservado-"  # começo do identificador que ocupa o lugar do original
# Escritas de maneira diferente nas listas e no portal: confirmadas uma a uma
MESMO = {
    "Tempo Novo - Multimédia - Edição e Venda de Publicações, Lda": "Tempo Novo Edição e Venda de Publicações, Lda.",
    "Fábrica da Igreja Paroquial de Nossa Senhora da Oliveira": "Fábrica da Igreja Paroquial Nª Srª de Oliveira",
    "Fábrica da Igreja Paroquial de Alcácer do Sal": "Fábrica da Igreja Paroquial de Santiago de Alcácer do Sal",
    "O Riachense - Cooperativa Editora e de Promoção Cultural de Riachos, C.R.L.": "O Riachense - Cooperativa Editora e de Promoção Cultural, SCARL",
    "Fábrica da Igreja Paroquial de Santa Cruz do Bispo - Matosinhos": "Fábrica da Igreja Paroquial de Santa Cruz do Bispo",
    "Associação Social, Cultural, Artística e Recreativa de Forjães - ACARF": "ACARF- Ass. Cultural Artística Recreativa de Forjães",
    "Federação Portuguesa de Associações de Suinicultores": "FPAS- Federação Port. das Assoc. Suinicultores",
    "Farramundanes - Cooperativa Edit. Des. Int. Fermentões, CIPRL": "Farramundanes - Cooperativa Editorial e Desenvolvimentos Integrado de Fermentões, CIPRL",
    "CEVID - Cedilha Evidente, Lda.": "Cedilha Evidente, Lda.",
    "Rewilders, Lda.": "Rewilder, Lda",
    "JCLAGES - Viagens e Transfers, Unipessoal, Lda.": "jclages-viagensetransfers, unip. lda.",
    "Associação Recreativa Crítica XXI": "ASSOCIAÇÃO CULTURAL E RECREATIVA CRÍTICA XXI",
    "Rádio Bragançana R.B.A., CRL": "RBA Rádio Bragançana, CRL",
    "Fábrica da Igreja Paroquial de S. Martinho da Gandra": "Fábrica da Igreja de S. Martinho da Gandra",
}


def sem_acentos(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()


def sem_sigla(s: str) -> str:
    """«APAV - Associação Portuguesa de Apoio à Vítima» e «Associação Portuguesa de Apoio à Vítima - APAV» são a mesma."""
    tipo = r"(?=(?:Assoc|Ass\.|ASSOC|Comiss|Comunidade|Confedera|Federa|Funda|Liga|Grupo|Empresa))"
    curto = re.sub(r"^\w{2,9}\s*[-–]?\s*" + tipo + r"|\s*[-–/]\s*(?:[A-Z]{2,8}/)?[A-Z]{2,8}$", "", re.sub(r"\([^)]*\)", " ", s).strip())
    return curto if len(curto) > 12 else s


def chave(s: str) -> str:
    """O nome sem acentos, pontuação nem forma jurídica, para ligar as listas ao portal."""
    s = re.sub(r"\([^)]*\)", " ", s.strip())
    s = re.sub(r"[^a-z0-9]+", " ", sem_acentos(s).replace("ldª", "lda").replace("c.ª", "ca"))
    s = re.sub(r"\bl da\b", "lda", re.sub(r"\bassoc\b", "associacao", re.sub(r"\bparoquia\b", "paroquial", s)))
    s = re.sub(r"\b(sociedade|soc|unipessoal|unip|limitada|lda|ltda|s a|sa|sgps|c r l|crl|cooperativa de responsabilidade limitada|e m|em|e p e|epe|ipss|freguesia|de|da|do|das|dos|e|a|o|d|para|com)\b", " ", s)
    return "".join(s.split())


def _num(x: object) -> float:
    s = str(x or "0").strip()
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return 0.0


# ---------------------------------------------------------------- ler as fontes

def entidades(pagina: str) -> dict[str, list[str]]:
    """As entidades do portal: identificador -> nome, natureza e se a comunicação social é a atividade principal."""
    r = {}
    for linha in re.findall(r"<tr[^>]*>(.*?)</tr>", pagina, re.S):
        c = [html.unescape(re.sub(r"<[^>]+>", "", x)).strip() for x in re.findall(r"<td[^>]*>(.*?)</td>", linha, re.S)]
        i = re.search(r"IdEntidade=([\w-]+)", linha)
        if i and len(c) >= 3:
            r[i[1]] = c[:3]
    return r


def folhas_da_erc(pagina: str) -> dict[str, str]:
    """As folhas de cálculo da página da ERC: sigla da lista -> identificador."""
    return {s: i for i, s in re.findall(r'spreadsheets/d/([\w-]+)/[^"]*"[^>]*>(?:.*?)</a>(?:&nbsp;)?\s*\(([A-Z]+)\)', pagina, re.S)}


def tabela(linhas: list[list]) -> tuple[list[str], list[list[str]]]:
    L = [[str(int(x) if isinstance(x, float) and x.is_integer() else x if x is not None else "").strip() for x in l] for l in linhas]
    i = next(k for k, l in enumerate(L) if sum(bool(x) for x in l) > 4 and any("REGISTO" in x.upper() for x in l))
    n = len(L[i])
    return [" ".join(x.upper().split()) for x in L[i]], [(l + [""] * n)[:n] for l in L[i + 1:] if any(l)]


COLUNAS = {
    "PP": {"nome": "DENOMINAÇÃO", "dono": "NOME / DESIGNAÇÃO SOCIAL PROPRIETÁRIO", "concelho": "CONCELHO SEDE REDAÇÃO", "distrito": "DISTRITO SEDE REDAÇÃO", "ambito": "ÂMBITO", "conteudo": "CONTEÚDO", "ritmo": "PERIODICIDADE", "suporte": "SUPORTE", "situacao": "SITUAÇÃO PP"},
    "OR": {"nome": "SERVIÇO DE PROGRAMAS DE RÁDIO", "dono": "DESIGNAÇÃO SOCIAL OPERADOR", "concelho": "CONCELHO DE LICENCIAMENTO", "distrito": "DISTRITO DE LICENCIAMENTO", "ambito": "ÁREA DE COBERTURA", "conteudo": "CONTEÚDO (TIPO PROGRAMAÇÃO)", "ritmo": "FREQUÊNCIA"},
    "OT": {"nome": "NOME DE SERVIÇO DE PROGRAMAS", "dono": "DESIGNAÇÃO SOCIAL OPERADOR", "ambito": "ÂMBITO", "conteudo": "TIPO DE PROGRAMAÇÃO", "ritmo": "TIPO DE ACESSO"},
    "SPDEI": {"nome": "SERVIÇO DE PROGRAMAS", "dono": "PROPRIETÁRIO", "concelho": "CONCELHO", "distrito": "DISTRITO", "conteudo": "TIPO SERVIÇO DE PROGRAMAS"},
    "EN": {"nome": "DESIGNAÇÃO", "dono": "DESIGNAÇÃO"},
}
POR_NOME: dict[str, list[str]] = defaultdict(list)
for _c, _n in CONCELHOS.items():
    POR_NOME[sem_acentos(_n)].append(_c)
OUTROS_NOMES = {"calheta de sao jorge": "4501", "vila da praia da vitoria": "4302", "praia da vitoria": "4302"}


def concelho(nome: str, distrito: str) -> str | None:
    """O código do concelho. Há duas Lagoas e duas Calhetas: decide a ilha, que vem entre parênteses ou no distrito."""
    if m := re.match(r"^(.*?)\s*\((.*)\)$", nome.strip()):
        nome, distrito = m[1], ("" if m[2] == "Algarve" else "Ilha ") + m[2]
    k = sem_acentos(" ".join(nome.split()))
    if not k:
        return None
    if k == "calheta" and "jorge" in sem_acentos(distrito):
        return "4501"
    c = POR_NOME.get(k) or ([OUTROS_NOMES[k]] if k in OUTROS_NOMES else [])
    if len(c) > 1:
        ilha = "ilha" in sem_acentos(distrito) or "acores" in sem_acentos(distrito)
        c = [x for x in c if (x > "30") == ilha]
    return c[0] if c else None


def registos(folhas: dict[str, tuple[list[str], list[list[str]]]], pessoas: set[str], organizacoes: set[str]) -> list[dict]:
    """Os órgãos com registo ativo. O proprietário fica pelo nome ou, se for uma pessoa singular, sem nome."""
    r = []
    for sigla, tipo in TIPOS.items():
        cab, linhas = folhas[sigla]
        col = {k: cab.index(v) for k, v in COLUNAS[sigla].items()}
        distrito = ""
        for l in linhas:
            v = {k: " ".join(l[i].split()) for k, i in col.items()}
            distrito = v.get("distrito") or distrito  # em algumas listas o distrito só vem na primeira linha do grupo
            if not v["nome"] or v["nome"].upper() == COLUNAS[sigla]["nome"]:
                continue
            o = {"t": tipo, "n": v["nome"], "o": dono(v["dono"], pessoas, organizacoes)}
            if c := concelho(v.get("concelho", ""), distrito):
                o["c"] = c
            for k, x in (("a", "ambito"), ("k", "conteudo"), ("r", "ritmo"), ("s", "suporte")):
                if v.get(x):
                    o[k] = v[x]
            if "Suspenso" in v.get("situacao", ""):
                o["x"] = 1
            r.append(o)
    return r


def nome_limpo(nome: str) -> str:
    """O nome da entidade sem o nome do acionista que algumas acrescentam entre parênteses."""
    return " ".join(re.sub(r"\(\s*acionista[^)]*\)?", "", nome, flags=re.I).split())


def pessoal(nome: str) -> bool:
    """O portal regista algumas pessoas e heranças como entidades coletivas. Um nome de três ou mais palavras, sem nenhuma palavra de organização, conta como pessoa: em caso de dúvida, não se mostra."""
    if HERANCA.search(nome):
        return True
    if ORGANIZACAO.search(nome) or OUTRAS.search(nome):
        return False
    p = nome.split()
    return chave(nome) in SAO_PESSOAS or (3 <= len(p) <= 9 and all(re.fullmatch(r"[A-Za-zÀ-ÿ'’.-]+", x) for x in p))


def singular(nome: str) -> bool:
    return chave(nome) in SAO_PESSOAS or not ORGANIZACAO.search(nome)


def dono(nome: str, pessoas: set[str], organizacoes: set[str]) -> str:
    k = chave(nome)
    return PESSOA if pessoal(nome) or (k not in organizacoes and (k in pessoas or singular(nome))) else nome_limpo(nome)


def participacoes(dados: list[dict]) -> list[list]:
    """Quem detém a entidade: [identificador ou «-», nome, % do capital, % dos votos]. A mesma resposta traz também o que a entidade detém noutras: essas linhas saem."""
    r = []
    for x in dados:
        papel, nome = sem_acentos(x["record1roleid_name"] or ""), x["record1id_name"] or ""
        if "detid" not in papel or "proprias" in sem_acentos(nome) or "proprio)" in sem_acentos(nome):
            continue
        empresa = x["record1objecttypecode"] == "1" and not pessoal(nome)
        r.append([x["record1id"] if empresa else PESSOA, nome_limpo(nome) if empresa else "", round(_num(x["erc_percentagem"]), 3), round(_num(x["erc_direitosvoto"]), 3)])
    return sorted(r, key=lambda x: (-x[2], x[1]))


def contas(dados: list[dict]) -> list | None:
    """Rendimentos, resultado líquido, capital próprio e passivo de um ano, em euros. «c»: a entidade pediu confidencialidade."""
    if not dados:
        return None
    x = max(dados, key=lambda x: _num(x.get("Erc_rendimentostotais")))
    v = [round(_num(x.get(k))) for k in ("Erc_rendimentostotais", "Erc_resultadosliquidos", "Erc_capitalproprio", "Erc_passivototal")]
    if any(v):
        return v
    return ["c"] if str(x.get("Erc_solicitopedidoconfidencialidade")) == "True" else None


def reservado(nome: str) -> bool:
    return hashlib.sha256(chave(nome).encode()).hexdigest() in SEM_NOME


def reservar(b: dict) -> dict:
    """Tira o nome e o identificador aos registos de SEM_NOME. Continuam a contar: o tipo, o concelho e as contas ficam."""
    ids = {i: f"{RESERVADO}{k}" for k, i in enumerate(sorted(i for i, n in b["nomes"].items() if n and reservado(n)), 1)}
    for i, novo in ids.items():
        for parte in ("entidades", "nomes", "capital", "contas"):
            if i in b[parte]:
                x = b[parte].pop(i)
                b[parte][novo] = "" if parte == "nomes" else {**b[parte].get(novo, {}), **x} if parte == "contas" else x
    for v in b["capital"].values():
        for x in v[1]:
            x[0] = ids.get(x[0], x[0])
    for o in b["orgaos"]:
        if reservado(o["n"]):
            o["n"] = ""
        if reservado(o["o"]):
            o["o"] = f"#{RESERVADO}1"
    return b


# ---------------------------------------------------------------- juntar

def compor(b: dict) -> dict:
    ent: dict[str, list[str]] = b["entidades"]
    unica: dict[str, str] = {}  # a mesma organização aparece no portal com mais do que um identificador: fica a que tem mais dados
    def peso(i: str) -> tuple:
        return (len(b["contas"].get(i, {})), len(b["capital"].get(i, [None, []])[1]), i in ent, i)
    grupos: dict[str, list[str]] = defaultdict(list)
    for i, n in b["nomes"].items():
        grupos[chave(n) or n or i].append(i)
    for ids in grupos.values():
        melhor = max(ids, key=peso)
        for i in ids:
            unica[i] = melhor
    def certo(i: str) -> str:
        return "#" + unica[i[1:]] if i.startswith("#") and i[1:] in unica else i

    def donos_de(i: str) -> list[list]:
        return [[PESSOA if d[0] == PESSOA else certo("#" + d[0]), d[2], d[3]] for d in b["capital"].get(i[1:], [None, []])[1]] if i.startswith("#") else []

    por_chave = {k: unica[ids[0]] for k, ids in grupos.items()}
    por_curta = {chave(sem_sigla(b["nomes"][i])) or i: i for i in unica.values()}
    achados: dict[str, str] = {}

    def no_portal(nome: str) -> str:
        """O identificador da organização no portal: pelo nome ou, se só mudar uma letra ou outra, pelo mais parecido."""
        if nome.startswith("#"):
            return nome
        if nome not in achados:
            nome_certo = MESMO.get(nome, nome)
            k, c = chave(nome_certo), chave(sem_sigla(nome_certo))
            i = por_chave.get(k) or por_curta.get(c) or por_chave.get(c) or por_curta.get(k)
            if not i and (perto := get_close_matches(k, por_chave, n=1, cutoff=0.96)):
                i = por_chave[perto[0]]
            achados[nome] = "#" + i if i else nome
        return achados[nome]

    orgaos = [{**o, "o": o["o"] if o["o"] == PESSOA else no_portal(o["o"])} for o in b["orgaos"]]
    ordem: list[str] = []
    fila = [o["o"] for o in orgaos if o["o"] != PESSOA]
    while fila:
        i = fila.pop(0)
        if i in ordem:
            continue
        ordem.append(i)
        fila += [d[0] for d in donos_de(i) if d[0] != PESSOA]
    lugar = {i: k for k, i in enumerate(ordem)}
    quantos = Counter(o["o"] for o in orgaos)

    def topo(i: str, vistos: tuple = ()) -> str:
        m = [d for d in donos_de(i) if d[0] != PESSOA and max(d[1], d[2]) >= 50]
        if not m:
            return i
        s = max(m, key=lambda d: (max(d[1], d[2]), d[0]))[0]
        if s in vistos or s == i:  # detêm‑se uma à outra: fica a que tem mais órgãos
            ciclo = (*vistos[vistos.index(s):], i) if s in vistos else (i,)
            return max(ciclo, key=lambda x: (quantos[x], x))
        return topo(s, (*vistos, i))

    empresas = []
    for i in ordem:
        e: dict = {"n": b["nomes"].get(i[1:], i[1:]) if i.startswith("#") else i}
        if i.startswith("#"):
            j = i[1:]
            if not j.startswith(RESERVADO):
                e["p"] = j
            if j in ent:
                e["j"] = ent[j][1]
                e["m"] = int(ent[j][2] == "Comunicação Social")
            if d := donos_de(i):
                e["d"] = [[-1 if x[0] == PESSOA else lugar[x[0]], x[1], *([x[2]] if x[2] != x[1] else [])] for x in d]
            if c := b["contas"].get(j):
                e["c"] = {a: v for a, v in sorted(c.items()) if v}
        g = topo(i)
        if g != i:
            e["g"] = lugar[g]
        empresas.append(e)
    return {
        "fonte": "ERC - Listas de registos ativos e Portal da Transparência dos Media", "listas": LISTAS, "portal": PORTAL, "ate": b["listas"]["data"],
        "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
        "orgaos": [{**o, "o": -1 if o["o"] == PESSOA else lugar[o["o"]]} for o in orgaos], "empresas": empresas,
    }


def conferir(d: dict) -> None:
    n = Counter(o["t"] for o in d["orgaos"])
    if n[0] < 1400 or n[1] < 280 or n[2] < 55 or n[3] < 120 or n[4] < 1:
        raise ValueError(f"Donos dos media: poucos registos {n}")
    if sum("c" in o for o in d["orgaos"]) < 1800:
        raise ValueError("Donos dos media: faltam os concelhos")
    ligados = sum(o["o"] >= 0 and "p" in d["empresas"][o["o"]] for o in d["orgaos"])
    if ligados < 1300:
        raise ValueError(f"Donos dos media: só {ligados} órgãos ligados ao portal")
    if any(pessoal(e["n"]) or "acionista de" in e["n"] or (e["n"] and "p" not in e and singular(e["n"])) for e in d["empresas"]):
        raise ValueError("Donos dos media: nome de uma pessoa singular na lista de empresas")


# ---------------------------------------------------------------- recolher

def ler_listas(http: Cliente, b: dict) -> None:
    b["entidades"] = entidades(http.obter(PORTAL + "/entidades-ocs/?idActividade=all").texto)
    if len(b["entidades"]) < 1200:
        raise ValueError(f"Donos dos media: o portal só devolveu {len(b['entidades'])} entidades")
    b["entidades"] = {i: [nome_limpo(n), "Pessoa singular" if pessoal(n) else natureza, x] for i, (n, natureza, x) in b["entidades"].items()}
    pessoas = {chave(n) for n, natureza, _ in b["entidades"].values() if natureza == "Pessoa singular"}
    b["nomes"].update({i: n for i, (n, natureza, _) in b["entidades"].items() if natureza != "Pessoa singular"})
    b["entidades"] = {i: ["", c[1], c[2]] for i, c in b["entidades"].items() if c[1] != "Pessoa singular"}
    ids = folhas_da_erc(http.obter(LISTAS).texto)
    folhas, datas = {}, []
    for s in TIPOS:
        livro = Livro(http.obter(FOLHA.format(ids[s])).conteudo)
        linhas = [l for l in livro.linhas(next(iter(livro.folhas))) if any(x is not None for x in l)]
        datas += re.findall(r"(\d{1,2})[ /-](?:de )?(\w+)[ /-](?:de )?(20\d\d)", " ".join(str(x) for l in linhas[:3] for x in l if x))
        folhas[s] = tabela(linhas)
    b["orgaos"] = registos(folhas, pessoas, {chave(n) for n in b["nomes"].values()})
    b["listas"] = {"lido": date.today().isoformat(), "data": data_da_lista(datas) or date.today().isoformat()}


def data_da_lista(datas: list[tuple[str, str, str]]) -> str | None:
    meses = "janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro".split()
    r = []
    for d, m, a in datas:
        mes = int(m) if m.isdigit() else meses.index(sem_acentos(m)) + 1 if sem_acentos(m) in meses else 0
        if 1 <= mes <= 12:
            r.append(f"{a}-{mes:02d}-{int(d):02d}")
    return max(r) if r else None


def _api(http: Cliente, caminho: str) -> list[dict]:
    try:
        d = json.loads(http.obter(API + quote(caminho, safe="/?&=-")).texto)
    except PedidoInvalido as e:
        if "404" in str(e):  # o portal responde 404 quando não há dados
            return []
        raise
    return (d.get("data") if isinstance(d, dict) else d) or []


def ver_entidade(http: Cliente, b: dict, i: str, anos: list[int]) -> None:
    d = participacoes(_api(http, f"EstruturaCapitalSocial/GetEmpresasQueDetemEstaEmpresa?idEntidade={i}"))
    for x in d:
        if x[0] != PESSOA:
            b["nomes"].setdefault(x[0], x[1])
    b["capital"][i] = [date.today().isoformat(), [[x[0], "", x[2], x[3]] for x in d]]
    if i in b["entidades"]:
        for a in anos:
            c = contas(_api(http, f"CaracterizacaoFinanceira/GetDadosFinanceira?idEntidade={i}&anoFinanceiro={a}&isEntidadeSingular=false"))
            if c:
                b["contas"].setdefault(i, {})[str(a)] = c


def por_ver(b: dict) -> list[str]:
    """As entidades por ver, das que nunca se viram para as que se viram há mais tempo: as do portal e as que detêm outras."""
    todas = {**dict.fromkeys(b["entidades"]), **dict.fromkeys(x[0] for v in b["capital"].values() for x in v[1] if x[0] != PESSOA)}
    limite = (date.today() - timedelta(days=DIAS_ENTIDADE)).isoformat()
    return sorted((i for i in todas if not i.startswith(RESERVADO) and b["capital"].get(i, [""])[0] < limite), key=lambda i: (b["capital"].get(i, [""])[0], i))


def vazio() -> dict:
    return {"listas": {"lido": "", "data": ""}, "entidades": {}, "nomes": {}, "orgaos": [], "capital": {}, "contas": {}}


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    b = json.loads(BRUTO.read_text(encoding="utf-8")) if BRUTO.exists() else vazio()
    http = http or Cliente(tempo_limite=60)
    antes = json.dumps(b, sort_keys=True)
    inicio = time.monotonic()
    if forcar or b["listas"]["lido"] < (date.today() - timedelta(days=DIAS_LISTAS)).isoformat():
        ler_listas(http, b)
    ano = date.today().year
    for i in por_ver(b)[:ENTIDADES_POR_VEZ]:
        if time.monotonic() - inicio > SEGUNDOS:
            break
        try:
            ver_entidade(http, b, i, [ano - 1, ano - 2])
        except FonteIndisponivel as e:
            print(f"Donos dos media: {e}")
            break
    if json.dumps(b, sort_keys=True) == antes:
        return False
    escrever(b)
    return True


def escrever(b: dict) -> None:
    d = compor(reservar(b))
    conferir(d)
    BRUTO.write_text(json.dumps(b, ensure_ascii=False, separators=(",", ":"), sort_keys=True).replace('},"', '},\n"') + "\n", encoding="utf-8")
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
