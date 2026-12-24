"""O desemprego registado em cada concelho do continente, mês a mês, do Instituto do Emprego e Formação Profissional.

Todos os meses o IEFP publica as "Estatísticas Mensais por Concelhos" (página de estatísticas do IEFP, um ficheiro
ODS por mês desde 2013) com os desempregados inscritos nos centros de emprego no fim do mês, em cada um dos 278
concelhos do continente:

- Quadro I: por sexo, há quanto tempo estão inscritos (menos de um ano, um ano ou mais) e se procuram o primeiro
  emprego ou um novo emprego;
- Quadro II: por idade; Quadro III: por escolaridade;
- Quadro IV: os que se inscreveram ao longo do mês (por sexo) e as colocações feitas pelo IEFP;
- Quadro V: o motivo da inscrição dos que se inscreveram no mês.

Do mesmo mês lê-se também a "Informação Mensal do Mercado de Emprego" (quadro 3, desemprego registado por regiões):
o total do país, o do continente e os das regiões autónomas, que o IEFP junta aos dos serviços de emprego dos Açores e
da Madeira. O total do continente tem de ser igual à soma dos concelhos.

O IEFP não cobre os Açores nem a Madeira (têm serviços de emprego próprios). Os valores entram tal como publicados;
os totais do continente são a soma dos concelhos e conferem-se com o total que o próprio ficheiro traz. Se um ficheiro
mudar de forma e a leitura não bater certo, esse mês fica de fora e a recolha avisa.

A página lista os ficheiros num bloco de dados (JavaScript) com as ligações de cada mês. Cada recolha só descarrega os
meses que faltam (no máximo MAXIMO_POR_RECOLHA de cada vez) e só olha para a página de 6 em 6 horas.

Fonte: Instituto do Emprego e Formação Profissional, IP. Os ficheiros não indicam uma licença própria e são
reutilizados com indicação da fonte, ao abrigo do regime de acesso e reutilização da informação do setor público
(Lei n.º 26/2016). O INE divulga os totais nacionais destes dados com licença CC BY 4.0.

Saídas: data/autarquias/desemprego-registado.json (tudo) e data/mapas/pt.emprego.desemprego-registado.json (os valores
por concelho, no formato dos mapas das páginas dos indicadores). O total do país mês a mês entra no site pela série
pt.emprego.desemprego-registado (adaptador "iefp", que lê o primeiro ficheiro).
"""

from __future__ import annotations

import io
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .concelhos_pt import chave, chave_solta, continente
from .rede import Cliente, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "autarquias" / "desemprego-registado.json"
MAPA = RAIZ / "data" / "mapas" / "pt.emprego.desemprego-registado.json"
ID_SERIE = "pt.emprego.desemprego-registado"
PAGINA = "https://www.iefp.pt/estatisticas"
PUBLICACAO = "287082"  # Estatísticas Mensais por Concelhos
PUBLICACAO_PAIS = "287013"  # Informação Mensal do Mercado de Emprego
INICIO = "2013-01"
MAXIMO_POR_RECOLHA = 40
INTERVALO = timedelta(hours=6)
MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro",
                "novembro", "dezembro"]
# As linhas do quadro 3 da informação mensal: chave → nome da linha
ZONAS = {"portugal": "portugal", "continente": "continente", "acores": "açores", "madeira": "madeira"}

# As partes de cada quadro: (chave no ficheiro de saída, quadro, grupo do cabeçalho ou None, [rótulos das colunas])
PARTES = [
    ("sexo", "Quadro_I", None, ["Homens", "Mulheres"]),
    ("duracao", "Quadro_I", None, ["< 1 Ano", "1 Ano E +"]),
    ("procura", "Quadro_I", None, ["1º Emprego", "Novo Emprego"]),
    ("idade", "Quadro_II", None, ["< 25 Anos", "25 - 34 Anos", "35 - 54 Anos", "55 Anos e +"]),
    ("escolaridade", "Quadro_III", None, ["< 1º Ciclo EB", "1º Ciclo EB", "2º Ciclo EB", "3º Ciclo EB", "Secundário", "Superior"]),
    ("novos", "Quadro_IV", "Desempregados Inscritos", ["Homens", "Mulheres"]),
    ("colocacoes", "Quadro_IV", "Colocações", ["Total"]),
    ("motivos", "Quadro_V", None, ["Ex-Inactivos", "Despedido", "Despediu-se", "Despedim. mút. acordo",
                                   "Fim trab. não permanente", "Trabalh. conta própria", "Outros motivos"]),
]
ROTULOS = {
    "sexo": ["Homens", "Mulheres"],
    "duracao": ["Há menos de um ano", "Há um ano ou mais"],
    "procura": ["Primeiro emprego", "Novo emprego"],
    "idade": ["Menos de 25 anos", "25 a 34 anos", "35 a 54 anos", "55 anos ou mais"],
    "escolaridade": ["Menos do 1.º ciclo", "1.º ciclo", "2.º ciclo", "3.º ciclo", "Secundário", "Superior"],
    "novos": ["Homens", "Mulheres"],
    "colocacoes": ["Colocações"],
    "motivos": ["Eram inativos", "Foram despedidos", "Despediram-se", "Despedimento por mútuo acordo",
                "Fim de trabalho não permanente", "Trabalhavam por conta própria", "Outros motivos"],
}


class FicheiroInvalido(ValueError):
    """O ficheiro do mês não tem a forma esperada."""


# ---------------------------------------------------------------- folhas de cálculo (só a biblioteca padrão)

_T = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"
_O = "{urn:oasis:names:tc:opendocument:xmlns:office:1.0}"
_X = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
_R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
MAX_COLUNAS = 80
MAX_LINHAS = 3000


class Grelha:
    """Uma folha lida como grelha de células (texto, número ou None), com as linhas todas do mesmo tamanho."""

    def __init__(self, linhas: list[list]):
        n = max((len(x) for x in linhas), default=0)
        self.linhas = [x + [None] * (n - len(x)) for x in linhas]
        self.n_lin, self.n_col = len(self.linhas), n

    def linha(self, r: int) -> list:
        return self.linhas[r]

    def celula(self, r: int, c: int):
        return self.linhas[r][c] if r < self.n_lin and c < self.n_col else None

    def coluna(self, c: int) -> list:
        return [x[c] if c < len(x) else None for x in self.linhas]

    def primeiras(self, k: int) -> list:
        return [v for x in self.linhas[:k] for v in x]


def _ods(conteudo: bytes, aceitar) -> dict[str, Grelha]:
    """As folhas de um ficheiro ODS cujo nome `aceitar` aceita, lidas aos poucos (há ficheiros do IEFP com
    dezenas de MB por dentro): as linhas e colunas vazias repetidas não se expandem."""
    import xml.etree.ElementTree as ET
    import zipfile

    out: dict[str, Grelha] = {}
    atual, linhas = None, []
    with zipfile.ZipFile(io.BytesIO(conteudo)) as z, z.open("content.xml") as f:
        for ev, el in ET.iterparse(f, events=("start", "end")):
            if ev == "start":
                if el.tag == _T + "table":
                    nome = el.get(_T + "name") or ""
                    atual, linhas = (nome if aceitar(nome) else None), []
                continue
            if el.tag == _T + "table-row":
                if atual is not None and len(linhas) < MAX_LINHAS:
                    linha: list = []
                    for cel in el:
                        if cel.tag not in (_T + "table-cell", _T + "covered-table-cell"):
                            continue
                        tipo = cel.get(_O + "value-type")
                        if tipo in ("float", "percentage", "currency"):
                            try:
                                v = float(cel.get(_O + "value"))
                            except (TypeError, ValueError):
                                v = None
                        elif tipo:
                            v = "".join(cel.itertext()).strip() or None
                        else:
                            v = None
                        rep = int(cel.get(_T + "number-columns-repeated", "1"))
                        linha.extend([v] * min(rep, max(0, MAX_COLUNAS - len(linha))))
                    vazia = all(v is None for v in linha)
                    rep = int(el.get(_T + "number-rows-repeated", "1"))
                    for _ in range(1 if vazia else min(rep, 50)):
                        linhas.append(linha)
                el.clear()
            elif el.tag == _T + "table":
                if atual is not None:
                    out[atual] = Grelha(linhas)
                atual, linhas = None, []
                el.clear()
    return out


def _xlsx(conteudo: bytes, aceitar) -> dict[str, Grelha]:
    """As folhas de um ficheiro XLSX cujo nome `aceitar` aceita."""
    import xml.etree.ElementTree as ET
    import zipfile

    def col(ref: str) -> int:
        n = 0
        for ch in re.match(r"[A-Z]+", ref).group(0):
            n = n * 26 + ord(ch) - 64
        return n - 1

    out: dict[str, Grelha] = {}
    with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
        partilhados = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).iter(_X + "si"):
                partilhados.append("".join(x.text or "" for x in si.iter(_X + "t")))
        rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
        for folha in ET.fromstring(z.read("xl/workbook.xml")).iter(_X + "sheet"):
            nome = folha.get("name") or ""
            if not aceitar(nome):
                continue
            alvo = rels[folha.get(_R + "id")].lstrip("/")
            caminho = alvo if alvo.startswith("xl/") else f"xl/{alvo}"
            linhas: list[list] = []
            for row in ET.fromstring(z.read(caminho)).iter(_X + "row"):
                r = int(row.get("r", len(linhas) + 1)) - 1
                if r >= MAX_LINHAS:
                    break
                while len(linhas) <= r:
                    linhas.append([])
                for c in row.iter(_X + "c"):
                    k = col(c.get("r", "A1"))
                    if k >= MAX_COLUNAS:
                        continue
                    v = c.find(_X + "v")
                    tipo = c.get("t")
                    if tipo == "s" and v is not None:
                        valor = partilhados[int(v.text)]
                    elif tipo == "inlineStr":
                        valor = "".join(x.text or "" for x in c.iter(_X + "t"))
                    elif v is not None and v.text is not None:
                        try:
                            valor = float(v.text)
                        except ValueError:
                            valor = v.text
                    else:
                        valor = None
                    linha = linhas[r]
                    linha.extend([None] * (k + 1 - len(linha)))
                    linha[k] = valor
            out[nome] = Grelha(linhas)
    return out


def _folhas(conteudo: bytes, aceitar=lambda nome: True) -> dict[str, Grelha]:
    """As folhas de um ficheiro ODS ou XLSX (alguns meses vêm em XLSX com o nome .ods)."""
    import zipfile

    with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
        nomes = set(z.namelist())
    if "content.xml" in nomes:
        return _ods(conteudo, aceitar)
    if "xl/workbook.xml" in nomes:
        return _xlsx(conteudo, aceitar)
    raise FicheiroInvalido("o ficheiro não é ODS nem XLSX")


def _norm(s) -> str:
    return re.sub(r"\s+", " ", str(s)).strip().lower() if s is not None and str(s) != "nan" else ""


def ligacoes(pagina: str, publicacao: str = PUBLICACAO) -> dict[str, str]:
    """{"2026-10": endereço do ODS} de uma publicação, a partir do bloco de dados da página de estatísticas."""
    m = re.search(r"var publications = (\{.*?\});\s*\n", pagina, re.S)
    if not m:
        raise FicheiroInvalido("a página de estatísticas do IEFP já não tem a lista de publicações")
    pub = json.loads(m.group(1))
    out: dict[str, str] = {}
    for grupo in pub.values():
        for p in grupo:
            if str(p.get("publicationId")) != publicacao:
                continue
            for rel in p.get("releases", []):
                for mes in rel.get("months", []):
                    url = mes.get("odsLink")
                    if url and mes.get("month") in MESES:
                        out[f"{int(rel['year']):04d}-{MESES.index(mes['month']) + 1:02d}"] = url
    if not out:
        raise FicheiroInvalido("a publicação por concelhos não aparece na página")
    return out


def _grupo(texto: str) -> str:
    """O nome do grupo de colunas, igual em todos os anos (em 2013 a 2017 o cabeçalho "Desempregados Inscritos"
    vinha partido em duas células)."""
    if "coloca" in texto:
        return "colocações"
    if "oferta" in texto:
        return "ofertas"
    if "desempreg" in texto or texto == "inscritos":
        return "desempregados inscritos"
    return texto


def _quadro(df: Grelha) -> tuple[int, int, int, dict[str, list[int]], int | None]:
    """Lê o cabeçalho de um quadro: (linha do cabeçalho, coluna da região, coluna do concelho,
    {rótulo: [colunas]} e a coluna do total, se houver uma só)."""
    for h in range(min(12, df.n_lin)):
        linha = [_norm(v) for v in df.linha(h)]
        if "concelho" in linha:
            break
    else:
        raise FicheiroInvalido("sem a linha do cabeçalho")
    linha = [_norm(v) for v in df.linha(h)]
    abaixo = [_norm(v) for v in df.linha(h + 1)]
    col_reg, col_con = linha.index("região"), linha.index("concelho")
    grupo = ""
    rotulos: dict[str, list[int]] = {}
    col_total = None
    for c in range(df.n_col):
        if linha[c] and c > col_con:
            grupo = _grupo(linha[c])
        rot = abaixo[c]
        if rot:
            rotulos.setdefault(f"{grupo}|{rot}", []).append(c)
            rotulos.setdefault(rot, []).append(c)
        elif linha[c] == "total":
            col_total = c
    return h, col_reg, col_con, rotulos, col_total


def _num(v) -> int | None:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return None if x != x else int(round(x))


def ler_mes(conteudo: bytes, mes: str) -> dict[str, dict[str, list[int]]]:
    """{código do concelho: {"total": [n], "sexo": [h, m], ...}} de um ficheiro ODS do IEFP."""
    folhas = _folhas(conteudo, lambda nome: "quadro" in nome.lower())
    # "Quadro I" ou "Quadro_I", conforme o ano
    folhas = {re.sub(r"\s+", "_", str(k).strip()): v for k, v in folhas.items()}
    # O mês vem escrito na segunda linha ("Ano Mês: 202610")
    if not folhas:
        raise FicheiroInvalido("sem os quadros")
    primeira = next(iter(folhas.values()))
    texto = " ".join(_norm(v) for v in primeira.primeiras(4))
    m = re.search(r"ano m[eê]s:\s*(\d{4})(\d{2})", texto)
    if not m or f"{m.group(1)}-{m.group(2)}" != mes:
        raise FicheiroInvalido(f"o ficheiro não é de {mes} ({m.group(0) if m else 'sem data'})")
    nomes = continente()
    out: dict[str, dict[str, list[int]]] = {}
    totais_ficheiro: dict[str, int] = {}
    for parte, quadro, grupo, cols in PARTES:
        if quadro not in folhas:
            raise FicheiroInvalido(f"falta o {quadro}")
        df = folhas[quadro]
        h, col_reg, col_con, rotulos, col_total = _quadro(df)
        indices = []
        for rot in cols:
            k = f"{grupo.lower()}|{rot.lower()}" if grupo else rot.lower()
            if k not in rotulos:
                raise FicheiroInvalido(f"{quadro}: falta a coluna «{rot}»")
            indices.append(rotulos[k][0])
        for r in range(h + 2, df.n_lin):
            reg, nome = _norm(df.celula(r, col_reg)), df.celula(r, col_con)
            if reg.startswith("total") or _norm(nome) in ("", "continente", "concelho") or reg == "região":
                # O total do continente serve para conferir a soma dos concelhos
                if "continente" in " ".join(_norm(v) for v in df.linha(r)) and parte in ("sexo", "novos"):
                    nums = [x for x in (_num(v) for v in df.linha(r)) if x is not None]
                    if nums:
                        totais_ficheiro[quadro] = max(nums)
                continue
            codigo = nomes.get(chave(str(nome))) or nomes.get(chave_solta(str(nome)))
            if not codigo:
                raise FicheiroInvalido(f"{quadro}: concelho desconhecido «{nome}»")
            # Uma célula vazia é zero (confere-se a seguir com o total)
            valores = [_num(df.celula(r, c)) or 0 for c in indices]
            d = out.setdefault(codigo, {})
            # Um concelho pode aparecer em duas regiões do IEFP (ex.: a Sertã, com uma linha pequena noutra
            # delegação): as linhas somam-se
            d[parte] = [a + b for a, b in zip(d[parte], valores)] if parte in d else valores
            if quadro in ("Quadro_I", "Quadro_IV") and parte in ("sexo", "novos"):
                col = col_total if quadro == "Quadro_I" else rotulos.get("desempregados inscritos|total", [None])[0]
                if col is None:
                    raise FicheiroInvalido(f"{quadro}: sem a coluna do total")
                tot = _num(df.celula(r, col)) or 0
                if tot != sum(valores):
                    raise FicheiroInvalido(f"{quadro}: o total de {nome} não é a soma de homens e mulheres")
                k = "total" if parte == "sexo" else "novos_total"
                d[k] = [d[k][0] + tot] if k in d else [tot]
    for d in out.values():
        for parte, _q, _g, cols in PARTES:
            d.setdefault(parte, [0] * len(cols))
        d.setdefault("novos_total", [0])
    if len(out) != len(set(nomes.values())):
        em_falta = sorted(set(nomes.values()) - set(out))
        raise FicheiroInvalido(f"faltam {len(em_falta)} concelhos ({', '.join(em_falta[:5])}…)")
    # Os outros quadros têm de dar o mesmo total por concelho
    for c, d in out.items():
        t = d["total"][0]
        for parte in ("duracao", "procura", "idade", "escolaridade"):
            if sum(d[parte]) != t:
                raise FicheiroInvalido(f"{parte}: a soma em {c} não dá o total ({sum(d[parte])} e {t})")
        # Os motivos não se conferem: até 2017 a soma das colunas publicadas fica às vezes uma ou duas
        # pessoas abaixo dos inscritos no mês (ficam tal como publicados)
    soma = sum(d["total"][0] for d in out.values())
    if totais_ficheiro.get("Quadro_I") not in (None, soma):
        raise FicheiroInvalido(f"a soma dos concelhos ({soma}) não dá o total do continente ({totais_ficheiro['Quadro_I']})")
    return out


def ler_pais(conteudo: bytes, mes: str) -> dict[str, int]:
    """{"portugal", "continente", "acores", "madeira"} do quadro 3 da Informação Mensal do Mercado de Emprego."""
    # O quadro 3 está na folha "q3-4" (desde 2018) ou "QIII-QIV" (até 2017)
    folhas = _folhas(conteudo, lambda nome: re.match(r"(?i)q(3|iii)\b", nome.strip()) is not None)
    alvo_mes, alvo_ano = MESES_LONGOS[int(mes[5:]) - 1], int(mes[:4])
    for df in folhas.values():
        texto = " ".join(_norm(v) for v in df.primeiras(12))
        if not re.search(r"quadro\s*(3|iii)\s*-\s*desemprego registado", texto) or "regi" not in texto:
            continue
        # A linha do país e, acima dela, as do cabeçalho (o mês e o ano na mesma célula ou em linhas separadas)
        primeira = [_norm(v) for v in df.coluna(1)]
        if "portugal" not in primeira:
            continue
        r_pt = primeira.index("portugal")
        coluna = None
        anos: list[int | None] = [None] * df.n_col
        for r in range(max(0, r_pt - 6), r_pt):
            ano = None
            for c in range(df.n_col):
                v = _norm(df.celula(r, c))
                m_ano = re.fullmatch(r"(\d{4})(\.0)?", v)
                if m_ano:
                    ano = int(m_ano.group(1))
                if ano is not None and anos[c] is None and c > 1:
                    anos[c] = ano
        for r in range(max(0, r_pt - 6), r_pt):
            for c in range(2, df.n_col):
                v = _norm(df.celula(r, c))
                m_mes = re.fullmatch(r"([a-zç]+)\s*(\d{4})?", v)
                if m_mes and m_mes.group(1) == alvo_mes and int(m_mes.group(2) or anos[c] or 0) == alvo_ano:
                    coluna = c
                    break
            if coluna is not None:
                break
        if coluna is None:
            raise FicheiroInvalido(f"quadro 3: sem a coluna de {alvo_mes} de {alvo_ano}")
        out = {}
        for k, nome in ZONAS.items():
            if nome not in primeira:
                raise FicheiroInvalido(f"quadro 3: sem a linha «{nome}»")
            v = _num(df.celula(primeira.index(nome), coluna))
            if v is None:
                raise FicheiroInvalido(f"quadro 3: sem valor para «{nome}»")
            out[k] = v
        if out["portugal"] != out["continente"] + out["acores"] + out["madeira"]:
            raise FicheiroInvalido("quadro 3: o país não é a soma do continente e das regiões autónomas")
        return out
    raise FicheiroInvalido("sem o quadro 3 (desemprego registado por regiões)")


def _seguinte(mes: str) -> str:
    a, m = int(mes[:4]), int(mes[5:])
    return f"{a + (m == 12):04d}-{m % 12 + 1:02d}"


def montar(por_mes: dict[str, dict]) -> dict:
    """Os meses seguidos e, por concelho, as séries do total de inscritos e dos que se inscreveram no mês."""
    meses = sorted(por_mes)
    # Os meses têm de ser seguidos (um mês em falta fica a null)
    seguidos = [meses[0]]
    while seguidos[-1] < meses[-1]:
        seguidos.append(_seguinte(seguidos[-1]))
    codigos = sorted({c for m in por_mes.values() for c in m})
    concelhos = {}
    for c in codigos:
        concelhos[c] = {
            "t": [por_mes.get(m, {}).get(c, {}).get("t") for m in seguidos],
            "n": [por_mes.get(m, {}).get(c, {}).get("n") for m in seguidos],
        }
    return {"meses": seguidos, "concelhos": concelhos}


def mapa(base: dict, tempo: str) -> dict:
    """Os valores por concelho no formato dos mapas das páginas dos indicadores (web/lib/dados.ts, MapaDados)."""
    meses = [m for k, m in enumerate(base["meses"]) if all(s["t"][k] is not None for s in base["concelhos"].values())]
    k_de = {m: k for k, m in enumerate(base["meses"])}
    return {
        "id": ID_SERIE,
        "nivel": "concelho",
        "nome": None,
        "versao": None,
        "ambito": "continente",
        "frequencia": "mensal",
        "unidade": "desempregados inscritos",
        "casas": 0,
        "fonte": "Instituto do Emprego e Formação Profissional, Estatísticas Mensais por Concelhos (desemprego registado no fim do mês)",
        "url": PAGINA,
        "periodos": meses,
        "valores": {m: {c: s["t"][k_de[m]] for c, s in base["concelhos"].items()} for m in meses},
        "total": {m: sum(s["t"][k_de[m]] for s in base["concelhos"].values()) for m in meses},
        "atualizado": tempo,
    }


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    from .parlamento import _gravar

    agora = agora or datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    verificado = antigo.get("verificado")
    if not forcar and verificado and agora - datetime.fromisoformat(verificado.replace("Z", "+00:00")) < INTERVALO:
        print("Desemprego registado: verificado há menos de 6 horas; nada a fazer.")
        return False
    cliente = cliente or Cliente(tempo_limite=120)
    pagina = cliente.obter(PAGINA).texto
    urls = ligacoes(pagina)
    urls_pais = ligacoes(pagina, PUBLICACAO_PAIS)

    # O que já cá está: os totais por concelho e por mês, os totais do continente por parte e o último pormenor
    meses_antigos = antigo.get("meses", [])
    por_mes: dict[str, dict[str, dict]] = {}
    for k, m in enumerate(meses_antigos):
        for c, s in antigo.get("concelhos", {}).items():
            if s["t"][k] is not None:
                por_mes.setdefault(m, {})[c] = {"t": s["t"][k], "n": s["n"][k]}
    continente = {m: v for m, v in antigo.get("continente", {}).items()}
    pais = {m: v for m, v in antigo.get("pais", {}).items()}
    detalhe, mes_detalhe = antigo.get("detalhe"), antigo.get("mes_detalhe")

    em_falta = sorted((m for m in urls if m >= INICIO and (forcar or m not in por_mes or m not in pais)), reverse=True)
    novos = 0
    for mes in em_falta[:MAXIMO_POR_RECOLHA]:
        try:
            dados = ler_mes(cliente.obter(urls[mes], tamanho_maximo=20_000_000).conteudo, mes)
            if mes not in urls_pais:
                raise FicheiroInvalido("falta a informação mensal do país")
            zonas = ler_pais(cliente.obter(urls_pais[mes], tamanho_maximo=20_000_000).conteudo, mes)
            soma = sum(d["total"][0] for d in dados.values())
            if zonas["continente"] != soma:
                raise FicheiroInvalido(f"o continente da informação mensal ({zonas['continente']}) não é a soma dos concelhos ({soma})")
        except (PedidoInvalido, FicheiroInvalido) as e:
            print(f"::warning::Desemprego registado: {mes} ficou de fora ({str(e)[:160]}).")
            continue
        pais[mes] = zonas
        por_mes[mes] = {c: {"t": d["total"][0], "n": d["novos_total"][0]} for c, d in dados.items()}
        continente[mes] = {parte: [sum(d[parte][i] for d in dados.values()) for i in range(len(ROTULOS[parte]))]
                           for parte in ROTULOS}
        if mes_detalhe is None or mes >= mes_detalhe:
            mes_detalhe = mes
            detalhe = {c: {parte: d[parte] for parte in ROTULOS} for c, d in dados.items()}
        novos += 1

    if not por_mes:
        raise FicheiroInvalido("nenhum mês lido")
    base = montar(por_mes)
    tempo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(SAIDA, {
        "fonte": "Instituto do Emprego e Formação Profissional, Estatísticas Mensais por Concelhos",
        "pagina": PAGINA,
        "licenca": "Lei n.º 26/2016 (reutilização da informação do setor público), com indicação da fonte",
        "rotulos": ROTULOS,
        **base,
        "pais": {m: pais[m] for m in sorted(pais)},
        "continente": {m: continente[m] for m in sorted(continente)},
        "mes_detalhe": mes_detalhe,
        "detalhe": detalhe,
        "atualizado": tempo if novos or not antigo.get("atualizado") else antigo["atualizado"],
        "verificado": tempo,
    })
    _gravar(MAPA, mapa(base, tempo))
    falta = len(em_falta) - min(len(em_falta), MAXIMO_POR_RECOLHA)
    print(f"Desemprego registado: {len(base['meses'])} meses ({novos} novos{f', {falta} por ler' if falta else ''}), "
          f"o último de {base['meses'][-1]}.")
    return novos > 0
