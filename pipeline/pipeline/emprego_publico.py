"""Quem trabalha para o Estado (página /emprego-publico): quantos são, em que carreiras, homens e mulheres, quanto ganham e quem entra e sai.

DGAEP, Síntese Estatística do Emprego Público (SIEP): um Excel por trimestre, com toda a série desde 31 de dezembro de 2011. O endereço muda a cada
edição e lê‑se na página da DGAEP. Contam‑se postos de trabalho no setor das administrações públicas em contas nacionais (central, regional, local e
Segurança Social), que inclui hospitais e outras empresas públicas reclassificadas, mas não a banca nem as restantes empresas públicas.
Saída: data/temas/emprego-publico.json.
"""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .folhas import Livro
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "emprego-publico.json"
PAGINA = "https://www.dgaep.gov.pt/index.cfm?OBJID=ECA5D4CB-42B8-4692-A96C-8AAD63010A54"
MES = {"mar": "03", "jun": "06", "set": "09", "dez": "12"}
MES_SALARIO = {"janeiro": "01", "abril": "04", "julho": "07", "outubro": "10"}

# id: (começo do nome no Excel, nome no site, família). As carreiras que o Excel já traz somadas noutra (os graus dos dirigentes) ficam de fora.
CARREIRAS = {
    "professores": ("educ infancia e doc ens basico", "Professores e educadores", "educacao"), "universidade": ("docente ensino universitario", "Docentes universitários", "educacao"), "politecnico": ("docente ensino superior politecnico", "Docentes do politécnico", "educacao"),
    "investigacao": ("pessoal de investigacao", "Investigadores", "educacao"), "medicos": ("medico", "Médicos", "saude"), "enfermeiros": ("enfermeiro", "Enfermeiros", "saude"), "diagnostico": ("tecnico diagnostico", "Técnicos de diagnóstico e terapêutica", "saude"),
    "saude-ts": ("tecnico superior de saude", "Técnicos superiores de saúde", "saude"), "forcas-armadas": ("forcas armadas", "Forças Armadas", "seguranca"), "psp": ("policia de seguranca publica", "PSP", "seguranca"), "gnr": ("guarda nacional republicana", "GNR", "seguranca"),
    "pj": ("policia judiciaria", "Polícia Judiciária", "seguranca"), "sef": ("servico estrangeiros", "SEF", "seguranca"), "prisoes": ("guarda prisional", "Guardas prisionais", "seguranca"), "bombeiros": ("bombeiro", "Bombeiros", "seguranca"),
    "policia-municipal": ("policia municipal", "Polícia municipal", "seguranca"), "seguranca-outros": ("outro pessoal de seguranca", "Outro pessoal de segurança", "seguranca"), "magistrados": ("magistrado", "Juízes e procuradores", "justica"),
    "oficiais-justica": ("oficial de justica", "Oficiais de justiça", "justica"), "registos": ("oficial dos registos", "Oficiais dos registos", "justica"), "conservadores": ("conservador", "Conservadores e notários", "justica"),
    "tecnicos-superiores": ("tecnico superior", "Técnicos superiores", "servicos"), "assistentes-tecnicos": ("assistente tecnico", "Assistentes técnicos", "servicos"), "assistentes-operacionais": ("assist operacional", "Assistentes operacionais", "servicos"),
    "informaticos": ("informatico", "Informáticos", "servicos"), "financas": ("administracao tributaria", "Autoridade Tributária", "servicos"), "inspecao": ("pessoal de inspecao", "Inspetores", "servicos"), "diplomatas": ("diplomata", "Diplomatas", "servicos"),
    "dirigentes-superiores": ("dirigente superior", "Dirigentes superiores", "direcao"), "dirigentes-intermedios": ("dirigente intermedio", "Dirigentes intermédios", "direcao"), "eleitos": ("representantes do poder", "Eleitos e membros de gabinetes", "direcao"),
}
SUBSETORES = {"total": "administracoes publicas", "central": "administracao central", "acores": "administracao regional dos acores", "madeira": "administracao regional da madeira", "local": "administracao local", "seguranca-social": "fundos de seguranca social",
              "municipios": "municipios", "freguesias": "freguesias"}


def simples(t) -> str:
    s = unicodedata.normalize("NFD", str(t or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", re.sub(r"\([a-z]{1,4}\)", " ", s)).strip()


def ligacao(html: str) -> str:
    x = [u for u in re.findall(r'href="([^"]+siep_\d{4}_t\d_\d{8}\.xlsx)"', html, re.I)]
    if not x:
        raise ValueError("DGAEP: a página não tem a ligação para o Excel da síntese do emprego público")
    return max(x, key=lambda u: re.search(r"(\d{8})\.xlsx", u, re.I)[1]).replace("//DIOEP", "/DIOEP")


def folha(livro: Livro, nome: str) -> list[list]:
    alvo = next((n for n in livro.folhas if n.strip() == nome), None)
    if alvo is None:
        raise ValueError(f"DGAEP: falta o quadro {nome}")
    return list(livro.linhas(alvo))


def colunas(linhas: list[list], meses: dict[str, str]) -> dict[int, str]:
    """Coluna → AAAA‑MM, no primeiro bloco do quadro: a linha dos meses e, por cima, a dos anos."""
    for i, r in enumerate(linhas[:14]):
        achados = [(j, m) for j, x in enumerate(r) if x is not None for m in [next((n for k, n in meses.items() if re.search(rf"\b{k}", simples(x))), None)] if m]
        if len(achados) < 8:
            continue
        saida, ano = {}, None
        anos = {j: int(float(x)) for j, x in enumerate(linhas[i - 1]) if x is not None and re.fullmatch(r"20\d\d(\.0)?", str(x).strip())}
        for j, m in achados:
            ano = anos.get(j, ano)
            p = f"{ano}-{m}"
            if saida and p <= list(saida.values())[-1]:
                break  # começou o bloco seguinte (a estrutura ou o ganho)
            saida[j] = p
        return saida
    raise ValueError("DGAEP: não se encontrou a linha dos meses")


def valor(r: list, j: int) -> float | None:
    x = r[j] if j < len(r) else None
    return float(x) if isinstance(x, (int, float)) else None


def rotulo(r: list) -> str:
    """O nome da linha: o último texto das primeiras colunas, antes dos números."""
    t = [x for x in r[:4] if isinstance(x, str) and x.strip()]
    return simples(t[-1]) if t else ""


def inteiros(r: list, cols) -> list[int | None]:
    return [None if (v := valor(r, j)) is None else round(v) for j in cols]


def bloco_ap(linhas: list[list]) -> list[list]:
    """As linhas do conjunto das administrações públicas: do primeiro «Total» até começar a administração central."""
    ini = next(i for i, r in enumerate(linhas) if any(simples(x).startswith("administracoes publicas") for x in r[:4]) and any(isinstance(x, (int, float)) for x in r))
    fim = next(i for i in range(ini + 1, len(linhas)) if any(simples(x).startswith("administracao central") for x in linhas[i][:4]))
    return linhas[ini:fim]


def por_carreira(linhas: list[list]) -> dict[str, list]:
    bloco, saida = bloco_ap(linhas), {}
    for k, (inicio, _, _) in CARREIRAS.items():
        achadas = [r for r in bloco if rotulo(r).startswith(inicio) and not re.search(r"\bgrau", rotulo(r)) and not (inicio == "tecnico superior" and "saude" in rotulo(r)) and not (inicio == "medico" and rotulo(r) != "medico")]
        if len(achadas) != 1:
            raise ValueError(f"DGAEP: a carreira {k} aparece {len(achadas)} vezes")
        saida[k] = achadas[0]
    return saida


def subsetores(linhas: list[list]) -> tuple[list[str], dict, list]:
    cols = colunas(linhas, MES)
    sub = {}
    for k, inicio in SUBSETORES.items():
        r = next((r for r in linhas[9:] if rotulo(r).startswith(inicio) and valor(r, next(iter(cols))) is not None), None)
        if r is None:
            raise ValueError(f"DGAEP: falta o subsetor {k}")
        sub[k] = inteiros(r, cols)
    # As áreas governativas mudam de nome com os governos: leem‑se as que lá estiverem, sem as linhas «do qual»
    a = next(i for i, r in enumerate(linhas) if rotulo(r).startswith("orgaos de soberania"))
    b = next(i for i, r in enumerate(linhas) if rotulo(r).startswith("administracao regional e local"))
    areas = [[re.sub(r"\s*\([ivx]+\)", "", str(next(x for x in r[:4] if isinstance(x, str) and x.strip()))).strip(), inteiros(r, cols)] for r in linhas[a:b] if rotulo(r) and not rotulo(r).startswith(("do qual", "dos quais"))]
    return list(cols.values()), sub, areas


def sexos(linhas: list[list], trimestres: list[str]) -> dict[str, dict]:
    """Homens e mulheres por carreira. Cada trimestre tem três colunas: H, M e T."""
    cab = next(i for i, r in enumerate(linhas[:14]) if sum(str(x or "").strip() == "H" for x in r) > 20)
    hs = [j for j, x in enumerate(linhas[cab]) if str(x or "").strip() == "H"][:len(trimestres)]
    if len(hs) < len(trimestres):
        raise ValueError("DGAEP: faltam trimestres no quadro dos homens e das mulheres")
    bloco = {**por_carreira(linhas), "total": bloco_ap(linhas)[0]}
    # Os subsetores repetem as carreiras: serve a primeira linha («Total») de cada um
    for k in ("central", "acores", "madeira", "local", "seguranca-social"):
        bloco[k] = next(r for r in linhas if len(r) > hs[-1] and any(simples(x).startswith(SUBSETORES[k]) for x in r[1:3]) and simples(r[3]) == "total")
    return {k: {"h": [round(valor(r, j) or 0) for j in hs], "m": [round(valor(r, j + 1) or 0) for j in hs]} for k, r in bloco.items()}


def salarios(linhas: list[list]) -> tuple[list[str], dict[str, dict]]:
    cols = colunas(linhas, MES_SALARIO)
    js, n = list(cols), len(cols)
    cab = next(i for i, r in enumerate(linhas[:14]) if any(simples(x).startswith("ganho") for x in r))
    ganho = next(j for j, x in enumerate(linhas[cab]) if simples(x).startswith("ganho"))
    bloco = {**por_carreira(linhas), "total": bloco_ap(linhas)[0]}
    dois = lambda r, l: [None if (v := valor(r, j)) is None or v == 0 else round(v, 2) for j in l]  # noqa: E731
    return list(cols.values()), {k: {"base": dois(r, js), "ganho": dois(r, range(ganho, ganho + n))} for k, r in bloco.items()}


def fluxos(livro: Livro) -> list[dict]:
    """Por ano completo: novos recrutamentos, saídas definitivas (e as que são reformas) e o saldo de tudo."""
    saida = []
    for nome in livro.folhas:
        if not re.match(r"Q1\.8\.\d+", nome.strip()):
            continue
        linhas = list(livro.linhas(nome))
        texto = " ".join(str(x) for r in linhas[:7] for x in r if x)
        m = re.search(r"\bAno (20\d\d)\b", texto, re.I)
        if not m or re.search(r"trimestres? de", texto):
            continue
        r = next(r for r in linhas if rotulo(r).startswith("administracoes publicas") and valor(r, 2) is not None)
        saida.append({"ano": int(m[1]), "recrutados": round(valor(r, 2)), "entradas": round(valor(r, 4)), "definitivas": round(valor(r, 6)), "reformas": round(valor(r, 7)), "saidas": round(valor(r, 10)), "saldo": round(valor(r, 14))})
    return sorted(saida, key=lambda x: x["ano"])


def empresas(linhas: list[list]) -> list[int]:
    """Quem trabalha nas empresas públicas que não entram nas administrações públicas, no último trimestre: do Estado, das regiões e dos municípios."""
    cols = colunas(linhas, MES)
    u = list(cols)[-1]
    return [round(valor(r, u)) for r in linhas if rotulo(r).startswith("empresas e demais entid") and valor(r, u) is not None][:3]


def salario_minimo(livro: Livro, ano: str) -> float:
    """O salário mínimo do ano, que a DGAEP escreve nas notas dos quadros das remunerações."""
    nome = next(n for n in livro.folhas if simples(n).startswith("notas remun"))
    texto = " ".join(str(x) for r in livro.linhas(nome) for x in r if x)
    achados = dict(re.findall(r"1 de janeiro de (20\d\d), o valor da RMMG foi (?:fixado em|atualizado para) (\d{3,4},\d\d)\s*€", texto))
    return float(achados[ano].replace(",", "."))


def ler(conteudo: bytes) -> dict:
    livro = Livro(conteudo)
    trimestres, sub, areas = subsetores(folha(livro, "Q1.1"))
    cq = folha(livro, "Q1.5")
    cols = colunas(cq, MES)
    totais = por_carreira(cq)
    sx = sexos(folha(livro, "Q1.6"), trimestres)
    meses, sal = salarios(folha(livro, "Q1.12"))
    return {
        "trimestres": trimestres, "subsetores": sub, "areas": areas, "sexo": sx["total"], "sexoSubsetor": {k: sx[k] for k in ("central", "acores", "madeira", "local", "seguranca-social")}, "salarios": meses, "salario": sal["total"], "salarioMinimo": salario_minimo(livro, meses[-1][:4]),
        "carreiras": [{"id": k, "nome": nome, "familia": fam, "v": inteiros(totais[k], cols), **sx[k], **sal[k]} for k, (_, nome, fam) in CARREIRAS.items()],
        "fluxos": fluxos(livro), "empresas": empresas(folha(livro, "Q2.1")),
    }


def conferir(d: dict) -> None:
    n = len(d["trimestres"])
    if n < 60 or d["trimestres"][0] != "2011-12":
        raise ValueError(f"DGAEP: {n} trimestres, a começar em {d['trimestres'][0]}")
    s = d["subsetores"]
    for i in range(n):
        soma = sum(s[k][i] for k in ("central", "acores", "madeira", "local", "seguranca-social"))
        carreiras = sum(c["v"][i] or 0 for c in d["carreiras"])
        areas = sum(v[i] or 0 for _, v in d["areas"])
        sexo = sum(x["h"][i] + x["m"][i] for x in d["sexoSubsetor"].values())
        if abs(sexo - s["total"][i]) > 3 or abs(soma - s["total"][i]) > 3 or abs(carreiras - s["total"][i]) > 3 or abs(areas - s["central"][i]) > 3:
            raise ValueError(f"DGAEP: em {d['trimestres'][i]} as partes não dão o total ({soma}, {carreiras}, {areas}, {s['total'][i]})")
    if len(d["areas"]) < 10 or any(abs((c["h"][-1] + c["m"][-1]) - (c["v"][-1] or 0)) > 2 for c in d["carreiras"]):
        raise ValueError("DGAEP: faltam áreas ou os sexos não dão o total")
    if len(d["fluxos"]) < 14 or len(d["empresas"]) != 3 or not d["salarioMinimo"] < d["salario"]["base"][-1] < 5000:
        raise ValueError("DGAEP: entradas, empresas ou salários fora do esperado")


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.strptime(antes["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=3):
        return False
    http = cliente or Cliente(tempo_limite=90)
    url = ligacao(http.obter(PAGINA, tamanho_maximo=5_000_000).texto)
    d = {"fonte": "DGAEP, Síntese Estatística do Emprego Público", "pagina": PAGINA, "excel": url, "edicao": datetime.strptime(re.search(r"(\d{8})\.xlsx", url, re.I)[1], "%Y%m%d").date().isoformat(), "atualizado": agora.strftime("%Y-%m-%dT%H:%MZ")}
    if antes.get("excel") == url and not forcar:
        d = {**antes, "atualizado": d["atualizado"]}
    else:
        d.update(ler(http.obter(url, tamanho_maximo=30_000_000).conteudo))
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
