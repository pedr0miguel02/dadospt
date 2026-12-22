"""Escolas do Continente: quem conclui cada ciclo no tempo esperado e o que seria de esperar (DGEEC, portal InfoEscolas).

O portal publica uma vez por ano um XLSX por ciclo, por escola e por município. A medida principal é a percentagem de alunos que acabam o
ciclo no número de anos previsto, ao lado da média nacional dos alunos com um perfil semelhante (idade, ação social escolar, habilitação
da mãe e natureza da escola), calculada pela DGEEC. Quando a amostra é pequena, a fonte esconde os valores («*»): ficam em falta.

Saída: data/temas/escolas.json.
"""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

from .folhas import Livro
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "escolas.json"
BASE = "https://infoescolas.medu.pt/"
# nível → (nome no ficheiro, folha da conclusão por escola e por região, 1.ª coluna de cada ano, anos letivos com valores, colunas da população por ano)
NIVEIS = {
    "b1": ("1Ciclo", "ConclusãoTempoEsperado", "ConclusãoTempoEsperado(CTE)", 3, 4),
    "b2": ("2Ciclo", "ConclusãoTempoEsperado", "ConclusãoTempoEsperado(CTE)", 3, 2),
    "b3": ("3Ciclo", "ConclusãoTempoEsperado", "ConclusãoTempoEsperado", 3, 3),
    "sc": ("Secundario_CH", "ConclusãoTempoEsperado", "ConclusãoTempoEsperado(CTE)", 3, 3),
    "sp": ("Secundario_Profissional", "ConclusãoTempoEsperado", "ConclusãoTempoEsperado", 9, 1),
}


def pc(x: object) -> float | None:
    """Uma proporção da folha em percentagem; «*», «N/A» e «-» ficam em falta."""
    try:
        v = float(str(x).replace(",", "."))
    except (TypeError, ValueError):
        return None
    return round(v * 100, 1)


def inteiro(x: object) -> int | None:
    try:
        return int(float(str(x)))
    except (TypeError, ValueError):
        return None


def folha(livro: Livro, nome: str) -> list[list]:
    certa = next((f for f in livro.folhas if f.strip() == nome), None)
    if certa is None:
        raise ValueError(f"falta a folha «{nome}»: há {list(livro.folhas)}")
    return [r for r in livro.linhas(certa) if any(c is not None for c in r)]


def anos_de(linhas: list[list], passo: int) -> list[str]:
    """Os anos letivos do cabeçalho («2020/2021», «Alunos em 2020/21»), um por grupo de colunas."""
    for r in linhas[:8]:
        a = [m.group(1) + "/" + m.group(2)[-2:] for c in r if c is not None and (m := re.search(r"(20\d\d)/(\d{2,4})", str(c)))]
        if len(a) >= 2 and str(r[0]).startswith(("Código", "Codigo")):
            return a
    raise ValueError("cabeçalho sem anos letivos")


def celula(r: list, i: int) -> object:
    return r[i] if i < len(r) else None


def conclusao(r: list, passo: int, n: int) -> list[list]:
    """Por ano: alunos na amostra, % que concluiu no tempo esperado e % do país com um perfil semelhante."""
    out = []
    for i in range(n):
        k = 3 + i * passo
        out.append([inteiro(celula(r, k)), pc(celula(r, k + 1)), pc(celula(r, k + (5 if passo == 9 else 2)))])
    return out


def limpo(t: object) -> str:
    return re.sub(r"\s+", " ", str(t or "")).strip()


def chave(t: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode().lower()).strip()


def concelhos_do_site() -> dict[str, str]:
    """Nome normalizado → código do concelho (Continente)."""
    d = json.loads((RAIZ / "data" / "autarquias" / "concelhos.json").read_text(encoding="utf-8")) if (RAIZ / "data" / "autarquias" / "concelhos.json").exists() else None
    if d is None:
        t = (RAIZ / "web" / "lib" / "mapaConcelhos.ts").read_text(encoding="utf-8")
        return {chave(n): c for c, n in re.findall(r'codigo: "(\d{4})", nome: "([^"]+)"', t) if c < "2000"}
    return {chave(x["nome"]): x["codigo"] for x in d if x["codigo"] < "2000"}


def montar(por_escola: dict[str, Livro], por_regiao: dict[str, Livro]) -> dict:
    codigos = concelhos_do_site()
    escolas: dict[str, dict] = {}
    pais: dict[str, dict] = {}
    concelhos: dict[str, dict] = {}
    anos: dict[str, list[str]] = {}
    anos_pop: list[str] = []
    for nivel, (_, f_esc, f_reg, passo, cols) in NIVEIS.items():
        linhas = folha(por_escola[nivel], f_esc)
        anos[nivel] = anos_de(linhas, passo)
        n = len(anos[nivel])

        def ficha(r: list) -> dict | None:
            cod, nome, mun = str(inteiro(r[0]) or ""), limpo(celula(r, 1)), limpo(celula(r, 2))
            if not cod.isdigit():
                return None
            if cod in escolas or not mun:  # há linhas soltas sem município: só contam se a escola já é conhecida
                return escolas.get(cod)
            c = codigos.get(chave(mun))
            if c is None:
                raise ValueError(f"município desconhecido: {mun}")
            # O nome repete a localidade e o município no fim: fica só o que distingue a escola
            curto = re.sub(rf",\s*{re.escape(mun)}\s*$", "", nome)
            return escolas.setdefault(cod, {"id": cod, "nome": curto, "c": c, "n": {}})

        for r in linhas:
            if str(r[0]).startswith("TOTALPT"):
                pais.setdefault(nivel, {})["cte"] = [x[:2] for x in conclusao(r, passo, n)]
            elif (e := ficha(r)) is not None:
                v = conclusao(r, passo, n)
                e["n"].setdefault(nivel, {})["cte"] = v
        pop = folha(por_escola[nivel], "Populacao")
        a_pop = anos_de(pop, cols)
        anos_pop = anos_pop or a_pop
        for r in pop:
            soma = []
            for i in range(len(a_pop)):
                g = [inteiro(celula(r, 3 + i * cols + j)) for j in range(cols)]
                soma.append(sum(x or 0 for x in g) if any(x is not None for x in g) else None)
            if str(r[0]).startswith("TOTALPT"):
                pais.setdefault(nivel, {})["alunos"] = soma
            elif (e := ficha(r)) is not None:
                e["n"].setdefault(nivel, {})["alunos"] = soma
        if nivel == "b3":
            for r in folha(por_escola[nivel], "PercursosDiretosSucesso"):
                v = [[inteiro(celula(r, k)), pc(celula(r, k + 1)), pc(celula(r, k + 2))] for k in (3, 8)]
                if str(r[0]).startswith("TOTALPT"):
                    pais[nivel]["pds"] = [x[:2] for x in v]
                elif (e := ficha(r)) is not None and any(x[1] is not None for x in v):
                    e["n"].setdefault(nivel, {})["pds"] = v
        # Por município, e no país: com e sem ação social escolar, portugueses e estrangeiros
        reg = por_regiao[nivel]
        L_reg = folha(reg, f_reg)
        a_reg = anos_de(L_reg, passo)  # esta folha pode começar noutro ano: os valores arrumam-se pelo nome do ano
        for r in L_reg:
            if limpo(celula(r, 2)).startswith("Munic"):
                c = codigos.get(chave(limpo(r[1])))
                if c:
                    v = dict(zip(a_reg, conclusao(r, passo, len(a_reg))))
                    concelhos.setdefault(c, {})[nivel] = [v.get(a, [None, None, None]) for a in anos[nivel]]
        larg = {"b1": 4, "b2": 4, "b3": 4, "sc": 4}.get(nivel)
        if larg:
            for nome, destino, inicio, salto in (("CTEcomASEeEquidade", "ase", 3, 4), ("CTE_SEM_ASE", "sem_ase", 3, 3), ("CTE_Nacionalidade", "pt", 3, 6), ("CTE_Nacionalidade", "fora", 6, 6)):
                L = folha(reg, nome)
                a = anos_de(L, salto)
                t = next(r for r in L if str(r[0]).startswith("TOTALPT"))
                pais[nivel][destino] = {"anos": a, "v": [[inteiro(celula(t, inicio + i * salto)), pc(celula(t, inicio + i * salto + 1))] for i in range(len(a))]}
    return {"anos": anos, "anos_alunos": anos_pop, "pais": pais, "concelhos": concelhos, "escolas": sorted(escolas.values(), key=lambda e: (e["c"], e["nome"]))}


def conferir(d: dict) -> None:
    com = {n: sum(1 for e in d["escolas"] if e["n"].get(n, {}).get("cte") and e["n"][n]["cte"][-1][1] is not None) for n in NIVEIS}
    minimo = {"b1": 1500, "b2": 700, "b3": 900, "sc": 400, "sp": 350}
    if any(com[n] < minimo[n] for n in NIVEIS):
        raise ValueError(f"escolas com valores a menos: {com}")
    if any(sum(1 for v in d["concelhos"].values() if v.get(n) and v[n][-1][1] is not None) < 150 for n in NIVEIS):
        raise ValueError("concelhos sem valores no último ano")
    if len(d["concelhos"]) < 270:
        raise ValueError(f"só {len(d['concelhos'])} concelhos")
    for n in NIVEIS:
        if not 50 < d["pais"][n]["cte"][-1][1] <= 100:
            raise ValueError(f"total nacional estranho em {n}: {d['pais'][n]['cte']}")


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=180)
    pagina = http.obter(BASE + "bds.asp").conteudo.decode("latin-1")
    ano = max(int(a) for a in re.findall(r"docs/(20\d\d)/InfoEscolas\d{4}_1Ciclo_DadosPorEscola\.xlsx", pagina))
    m = re.search(r"Dados Infoescolas em (\w+\W*\w* de 20\d\d)", re.sub(r"<[^>]+>|\s+", " ", pagina), re.I)
    marca = m.group(1) if m else str(ano)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes.get("edicao") == marca and not forcar:
        print("Escolas: sem edição nova.")
        return False
    livro = lambda f, q: Livro(http.obter(f"{BASE}docs/{ano}/InfoEscolas{ano}_{f}_DadosPor{q}.xlsx").conteudo)  # noqa: E731
    dados = montar({n: livro(v[0], "Escola") for n, v in NIVEIS.items()}, {n: livro(v[0], "Regiao") for n, v in NIVEIS.items()})
    conferir(dados)
    dados = {"edicao": marca, "fonte": "DGEEC, InfoEscolas", "url": BASE + "bds.asp", "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **dados}
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Escolas: {len(dados['escolas'])} escolas, {len(dados['concelhos'])} concelhos, edição de {marca}.")
    return True
