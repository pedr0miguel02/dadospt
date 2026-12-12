"""Resultados das eleições que não têm sítio de resultados (1975 a 1999), a partir dos ficheiros que a
Secretaria-Geral do MAI publica na página "Resultados eleitorais": folhas de cálculo (legislativas,
presidenciais e autárquicas) e ficheiros de texto de largura fixa (europeias de 1987 a 1999).

É a mesma página que liga aos sítios de resultados das eleições a partir de 1999, por isso a fonte é
uma só: o Ministério da Administração Interna, com os resultados do escrutínio provisório.

Cada ficheiro traz o país, os distritos e regiões autónomas, os concelhos e as freguesias, com o
código de cada um (códigos antigos nas ilhas: 19 Angra do Heroísmo, 20 Horta, 21 Ponta Delgada,
22 Funchal). As linhas sem votação ("não existia na data da eleição", "resultados acumulados numa
outra freguesia") ficam de fora.
"""

from __future__ import annotations

import json
import re
import zipfile
from difflib import SequenceMatcher
from pathlib import Path

import httpx

from .comum import PASTA_BRUTOS, concelhos_referencia, resolver_concelho, sem_acentos

PAGINA = "https://www.sg.mai.gov.pt/pt/AdministracaoEleitoral/Resultadoseleitorais/Pages/default.aspx"
BASE = "https://www.sg.mai.gov.pt/pt/AdministracaoEleitoral/EleicoesReferendos"
CACHE = PASTA_BRUTOS / "sgmai"

# Mensagens das linhas sem resultados próprios
_SEM_RESULTADOS = {"300", "500", "600"}

# Nomes dos distritos e regiões autónomas (código do site: 01 a 18, 20 Açores, 30 Madeira)
DISTRITOS = {
    "01": "Aveiro", "02": "Beja", "03": "Braga", "04": "Bragança", "05": "Castelo Branco", "06": "Coimbra",
    "07": "Évora", "08": "Faro", "09": "Guarda", "10": "Leiria", "11": "Lisboa", "12": "Portalegre", "13": "Porto",
    "14": "Santarém", "15": "Setúbal", "16": "Viana do Castelo", "17": "Vila Real", "18": "Viseu", "20": "Açores",
    "30": "Madeira",
}


def url(relativo: str) -> str:
    return f"{BASE}/{relativo}"


def obter(relativo: str, rede: bool = False) -> Path:
    """O ficheiro <BASE>/<relativo>, guardado em data/brutos/eleicoes/sgmai."""
    local = CACHE / Path(relativo.replace("%20", " ")).name.replace(" ", "")
    if local.exists() and not rede:
        return local
    with httpx.Client(timeout=180, follow_redirects=True, headers={"User-Agent": "Lusometro/1.0 (+https://www.lusometro.pt)"}) as c:
        r = c.get(url(relativo))
        r.raise_for_status()
    local.parent.mkdir(parents=True, exist_ok=True)
    local.write_bytes(r.content)
    return local


# --- Peças comuns ------------------------------------------------------------------------------------

def _n(v) -> str:
    return re.sub(r"\s+", " ", sem_acentos(str(v))).strip()


def _int(v) -> int:
    if v is None:
        return 0
    try:
        if v != v:  # NaN
            return 0
    except TypeError:
        pass
    s = str(v).strip()
    if not s or s.lower() == "nan":
        return 0
    try:
        return int(float(s))
    except ValueError:  # "« não se efectuou a votação »"
        return 0


def _cod(v) -> str:
    s = str(v).strip()
    if s.endswith(".0"):
        s = s[:-2]
    return s.zfill(6) if s.isdigit() else s


def distrito_site(cod6: str) -> str | None:
    """01 a 18; as regiões autónomas (e os antigos distritos das ilhas) passam a 20 (Açores) e 30 (Madeira)."""
    d = cod6[:2]
    if d in ("19", "20", "21") or d[0] == "4":
        return "20"
    if d in ("22", "31", "32", "30"):
        return "30"
    return d if "01" <= d <= "18" else None


def _distrito_do_concelho(conc4: str) -> str:
    d = conc4[:2]
    return "30" if d in ("31", "32") else "20" if d[0] == "4" else d


def _resultado(inscritos: int, votantes: int, brancos: int, nulos: int, votos: dict, mandatos: dict | None = None) -> dict:
    r = {"inscritos": inscritos, "votantes": votantes, "brancos": brancos, "nulos": nulos,
         "votos": dict(sorted(((k, v) for k, v in votos.items() if v > 0), key=lambda x: -x[1]))}
    m = {k: v for k, v in (mandatos or {}).items() if v > 0}
    if m:
        r["mandatos"] = dict(sorted(m.items(), key=lambda x: -x[1]))
    return r


def _somar_em(alvo: dict, campo: str, chave: str, valor: int) -> None:
    if valor:
        alvo.setdefault(campo, {})
        alvo[campo][chave] = alvo[campo].get(chave, 0) + valor


class Recolha:
    """País, distritos, concelhos e freguesias de uma eleição, à medida que se leem as linhas."""

    def __init__(self) -> None:
        self.total: dict | None = None
        self.distritos: dict[str, dict] = {}
        self.concelhos: dict[str, dict] = {}
        # {concelho: {freguesia: resultado}}
        self.freguesias: dict[str, dict[str, dict]] = {}
        self._fregs_cod: dict[str, str] = {}
        self.ignorados: list[str] = []

    def linha(self, cod6: str, nivel: str, nome: str, r: dict) -> None:
        if nivel == "P":
            self.total = r
        elif nivel in ("D", "R"):
            d = distrito_site(cod6)
            if d and (nivel == "R" or d not in self.distritos):
                self.distritos[d] = {"nome": DISTRITOS[d], **r}
        elif nivel == "C":
            if cod6[2:4] == "99":  # Macau (presidenciais de 1976: conta no distrito de Lisboa)
                self.ignorados.append(nome)
                return
            c6 = resolver_concelho(cod6, nome)
            if c6 is None:
                raise ValueError(f"concelho desconhecido: {cod6} {nome}")
            self.concelhos[c6[:4]] = {"nome": concelhos_referencia()[c6[:4]], **r}
        elif nivel == "F":
            conc = self._concelho_da_freguesia(cod6)
            if conc:
                fregs = self.freguesias.setdefault(conc, {})
                chave = _nome_freguesia(nome, cod6)
                if chave in fregs:  # duas freguesias com o mesmo nome no concelho
                    chave = f"{chave} ({cod6})"
                fregs[chave] = r

    def _concelho_da_freguesia(self, cod6: str) -> str | None:
        # O concelho da freguesia: o que foi lido com o mesmo código antigo (a linha C vem antes)
        return self._fregs_cod.get(cod6[:4])

    def registar_codigo(self, cod6: str, nome: str) -> None:
        c6 = resolver_concelho(cod6, nome)
        if c6:
            self._fregs_cod[cod6[:4]] = c6[:4]


_NOMES_FREG: dict[str, dict] | None = None


def _chave_freg(nome: str) -> str:
    return re.sub(r"[^a-z0-9]", "", sem_acentos(str(nome)))


def nomes_freguesias() -> dict[str, dict]:
    """Código da freguesia -> o nome mais completo, com acentos, e as maneiras de o escrever nos ficheiros.

    As folhas das legislativas e os ficheiros das europeias escrevem os nomes em maiúsculas, sem acentos e
    às vezes abreviados ("E STO ANTAO"); as das autárquicas escrevem-nos por inteiro ("Évora (Santo Antão)").
    Com o mesmo código e uma das grafias conhecidas, fica o nome por inteiro."""
    global _NOMES_FREG
    if _NOMES_FREG is not None:
        return _NOMES_FREG
    guardado = CACHE / "nomes_freguesias.json"
    fontes = sorted(CACHE.glob("resultados_eleicoes_AF_*.xlsx")) + sorted(CACHE.glob("PR_*.xlsx"))
    if guardado.exists() and guardado.stat().st_mtime >= max((f.stat().st_mtime for f in fontes), default=0):
        _NOMES_FREG = json.loads(guardado.read_text(encoding="utf-8"))
        return _NOMES_FREG
    nomes: dict[str, dict] = {}
    for f in fontes:
        for df in _folhas(f):
            cabecalho = next((i for i in range(min(12, len(df))) if _n(df.iloc[i, 0]).startswith("cod")), None)
            if cabecalho is None:
                continue
            for i in range(cabecalho + 1, len(df)):
                cod6, nome = _cod(df.iloc[i, 0]), re.sub(r"\s+", " ", str(df.iloc[i, 1])).strip()
                if not re.fullmatch(r"\d{6}", cod6) or _nivel(cod6) != "F" or nome in ("", "nan"):
                    continue
                x = nomes.setdefault(cod6, {"nome": "", "chaves": []})
                if _chave_freg(nome) not in x["chaves"]:
                    x["chaves"].append(_chave_freg(nome))
                if nome != nome.upper() and len(nome) > len(x["nome"]):
                    x["nome"] = nome
    _NOMES_FREG = {k: v for k, v in nomes.items() if v["nome"]}
    guardado.write_text(json.dumps(_NOMES_FREG, ensure_ascii=False, sort_keys=True), encoding="utf-8")
    return _NOMES_FREG


def _nome_freguesia(nome: str, cod6: str | None = None) -> str:
    nome = re.sub(r"\s+", " ", str(nome)).strip()
    if cod6:
        x = nomes_freguesias().get(cod6)
        k = _chave_freg(nome)
        # Alguns ficheiros trazem letras estragadas ("Sço Mateus"): basta uma grafia muito parecida
        if x and (k in x["chaves"] or max(SequenceMatcher(None, k, c).ratio() for c in x["chaves"]) >= 0.8):
            return x["nome"]
    if nome == nome.upper():
        pequenas = {"de", "da", "do", "das", "dos", "e", "a", "o"}
        nome = " ".join(p.lower() if p.lower() in pequenas and i else p.capitalize() for i, p in enumerate(nome.lower().split()))
    return nome


def _nivel(cod6: str) -> str:
    if cod6 in ("230000", "000000"):
        return "P"
    if cod6.endswith("0000"):
        return "R" if cod6[:2] in ("19", "20", "21", "22") else "D"
    if cod6.endswith("00"):
        return "C"
    return "F"


# --- Folhas de cálculo -------------------------------------------------------------------------------

def _folhas(caminho: Path) -> list:
    import pandas as pd

    return list(pd.read_excel(caminho, sheet_name=None, header=None, dtype=object).values())


# Colunas que vêm depois das contagens e não são listas nem candidatos
_NAO_LISTAS = {"mand", "mandatos", "total mandatos", "tot_mand", "t mand", "ano", "indicador", "num_listas"}


def _colunas(cab: list[str]) -> dict:
    """Os papéis das colunas de um cabeçalho: código, nível, nome, mensagem, contagens e candidaturas.

    Há três arrumações: as listas em grupos de colunas ("Sigla 1", "Votos 1", "Mand 1"...); uma coluna
    por candidato (presidenciais, depois de "votos validamente expressos"); uma coluna por lista, com o
    nome da lista no cabeçalho (2002 a 2005)."""
    col: dict = {"opcoes": [], "colunas": [], "candidatos": False}
    sinonimos = {"inscr": "inscritos", "em branco": "brancos", "em_branco": "brancos"}
    ultimo_fixo = -1
    for i, h in enumerate(cab):
        h = sinonimos.get(h, h)
        if h.startswith("cod") and "codigo" not in col:
            col["codigo"] = i
        elif h == "div admin":
            col["nivel"] = i
        elif (h.startswith("denomina") or h in ("nome do distrito/regiao autonoma", "distrito/regiao autonoma", "nome do concelho",
                                                 "concelho", "nome da freguesia", "freguesia")) and "nome" not in col:
            col["nome"] = i
        elif h in ("msg", "mensagem"):
            col["msg"] = i
        elif h in ("inscritos", "votantes", "brancos", "nulos") and h not in col:
            col[h] = i
            ultimo_fixo = i
        elif h == "votos validamente expressos":
            col["candidatos"] = True
            ultimo_fixo = i
        elif re.fullmatch(r"(sigla|opcao) \d+", h):
            col["opcoes"].append({"sigla": i})
        elif re.fullmatch(r"votos \d+", h) and col["opcoes"]:
            col["opcoes"][-1]["votos"] = i
        elif re.fullmatch(r"(mand|mandatos) \d+", h) and col["opcoes"]:
            col["opcoes"][-1]["mandatos"] = i
    if not col["opcoes"]:
        # Uma coluna por candidato ou por lista, depois das contagens (sem as percentagens)
        for i in range(ultimo_fixo + 1, len(cab)):
            h = cab[i]
            if h and h != "nan" and not h.startswith(("%", "perc")) and h not in _NAO_LISTAS:
                col["colunas"].append(i)
    return col


def _ler_linha(col: dict, cab_original: list, linha: list) -> tuple[str, str, str, dict] | None:
    cod6 = _cod(linha[col["codigo"]])
    if not re.fullmatch(r"\d{6}", cod6):
        return None
    msg = str(linha[col["msg"]]).strip()[:3] if "msg" in col else ""
    if msg in _SEM_RESULTADOS:
        return None
    nivel = str(linha[col["nivel"]]).strip() if "nivel" in col else _nivel(cod6)
    nome = str(linha[col["nome"]]).strip()
    inscritos, votantes = _int(linha[col["inscritos"]]), _int(linha[col["votantes"]])
    if not inscritos and not votantes:
        return None
    votos: dict = {}
    mandatos: dict = {}
    for o in col["opcoes"]:
        s = linha[o["sigla"]]
        if s is None or str(s).strip() in ("", "nan"):
            continue
        sigla = _sigla(str(s))
        votos[sigla] = votos.get(sigla, 0) + _int(linha[o.get("votos", o["sigla"] + 1)])
        if "mandatos" in o:
            mandatos[sigla] = mandatos.get(sigla, 0) + _int(linha[o["mandatos"]])
    for i in col["colunas"]:
        k = _candidato(cab_original[i]) if col["candidatos"] else _sigla(cab_original[i])
        votos[k] = votos.get(k, 0) + _int(linha[i])
    r = _resultado(inscritos, votantes, _int(linha[col["brancos"]]), _int(linha[col["nulos"]]), votos, mandatos)
    return cod6, nivel, nome, r


def _sigla(s: str) -> str:
    s = re.sub(r"\s+", " ", s.strip().strip("«»\"").strip())
    s = re.sub(r"^GR\.\s*([IVXL]+)$", r"\1", s)  # 1976: os grupos de cidadãos como "GR.I", depois só "I"
    s = re.sub(r"\s*-\s*", "-", s) if re.fullmatch(r"[A-Z0-9./ -]+", s) else s
    return _SIGLAS.get(s, s)


# A mesma candidatura escrita como nos sítios de resultados a partir de 1999
_SIGLAS = {"PCP/PEV": "PCP-PEV", "PSD/PPD": "PPD/PSD", "PCTP-MRPP": "PCTP/MRPP", "PCTP/ MRPP": "PCTP/MRPP"}


def _candidato(nome) -> str:
    nome = re.sub(r"\s+", " ", str(nome)).strip()
    if nome == nome.upper():
        pequenas = {"de", "da", "do", "das", "dos", "e"}
        nome = " ".join(p.lower() if p.lower() in pequenas and i else p.capitalize() for i, p in enumerate(nome.lower().split()))
    return nome


def ler_folhas(caminho: Path) -> Recolha:
    """Lê todas as folhas de um ficheiro (uma só com todos os níveis, ou uma por nível)."""
    rec = Recolha()
    folhas = []
    for df in _folhas(caminho):
        cabecalho = next((i for i in range(min(12, len(df))) if _n(df.iloc[i, 0]).startswith("cod")), None)
        if cabecalho is None:
            continue
        cab_n = [_n(v) for v in df.iloc[cabecalho].tolist()]
        if "num_listas" in cab_n:  # 2005: a mesma informação noutra arrumação, já lida nas outras folhas
            continue
        cab_o = [str(v) for v in df.iloc[cabecalho].tolist()]
        linhas = [df.iloc[i].tolist() for i in range(cabecalho + 1, len(df))]
        folhas.append((_colunas(cab_n), cab_o, linhas))
    # Primeiro os concelhos (para saber o concelho de cada freguesia), depois as linhas todas
    for col, _cab, linhas in folhas:
        for linha in linhas:
            cod6 = _cod(linha[col["codigo"]])
            if re.fullmatch(r"\d{6}", cod6) and _nivel(cod6) == "C":
                rec.registar_codigo(cod6, str(linha[col["nome"]]).strip())
    for col, cab_o, linhas in folhas:
        for linha in linhas:
            x = _ler_linha(col, cab_o, linha)
            if x:
                rec.linha(*x)
    return rec


# --- Europeias: ficheiros de texto de largura fixa ----------------------------------------------------

def _texto_87(linhas: list[str]) -> list[tuple[str, str, str, dict]]:
    """1987, 1989 e 1994: código (6), nome (30), mensagem (3), concelhos (3), freguesias (4), mandatos (3),
    inscritos, votantes, brancos e nulos (7 cada), depois as listas: sigla (9), votos (7), mandatos (3)."""
    out = []
    for l in linhas:
        if len(l) < 77 or not l[:6].isdigit():
            continue
        cod6, nome, msg = l[:6], l[6:36].strip(), l[36:39]
        if msg in _SEM_RESULTADOS:
            continue
        ins, vot, bra, nul = (_int(l[a:a + 7]) for a in (49, 56, 63, 70))
        votos, mand = {}, {}
        for a in range(77, len(l) - 18, 19):
            sigla = l[a:a + 9].strip()
            if not sigla:
                continue
            sigla = _sigla(sigla)
            votos[sigla] = _int(l[a + 9:a + 16])
            mand[sigla] = _int(l[a + 16:a + 19])
        if ins or vot:
            out.append((cod6, _nivel(cod6), nome, _resultado(ins, vot, bra, nul, votos, mand)))
    return out


def _texto_99(linhas: list[str]) -> list[tuple[str, str, str, dict]]:
    """1999 (registos de 820 caracteres): código (6), ano (2), nível (1), eleição (3), data (6), atividade (1),
    nome (40), mensagem (3), concelhos (3), freguesias (4), mandatos (3), por atribuir (3), inscritos (7),
    votantes (7), % (5), brancos (7), % (5), nulos (7), % (5), número de listas (2), e 20 listas: sigla (15),
    votos (7), % (5), mandatos (3), % mandatos (5). Os mandatos ainda estavam por atribuir neste ficheiro."""
    out = []
    for l in linhas:
        if len(l) < 120 or not l[:6].isdigit():
            continue
        cod6, nivel, nome, msg = l[:6], l[8], l[19:59].strip(), l[59:62]
        if msg in _SEM_RESULTADOS:
            continue
        p = 75
        ins = _int(l[p:p + 7]); vot = _int(l[p + 7:p + 14]); bra = _int(l[p + 19:p + 26]); nul = _int(l[p + 31:p + 38])
        n = _int(l[p + 43:p + 45])
        votos, mand = {}, {}
        a = p + 45
        for _ in range(n):
            sigla = l[a:a + 15].strip()
            if sigla:
                sigla = _sigla(sigla)
                votos[sigla] = _int(l[a + 15:a + 22])
                mand[sigla] = _int(l[a + 27:a + 30])
            a += 35
        if ins or vot:
            out.append((cod6, "R" if nivel == "R" else nivel, nome, _resultado(ins, vot, bra, nul, votos, mand)))
    return out


def ler_zip_europeias(caminho: Path) -> Recolha:
    rec = Recolha()
    with zipfile.ZipFile(caminho) as z:
        textos = {n: z.read(n).decode("latin-1").splitlines() for n in z.namelist() if not n.lower().endswith(".doc") and not n.endswith("/")}
    linhas: list[tuple] = []
    for nome, ls in textos.items():
        linhas += _texto_99(ls) if ls and len(ls[0]) >= 800 else _texto_87(ls)
    for cod6, nivel, nome, _r in linhas:
        if nivel == "C":
            rec.registar_codigo(cod6, nome)
    for x in linhas:
        rec.linha(*x)
    return rec
