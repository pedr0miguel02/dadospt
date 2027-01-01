"""Os sinais de alerta de cada entidade pública, ao lado das semelhantes (a ficha de «Análise de contratos públicos»).

São só das entidades, por decisão: quem escolhe o procedimento, quem convida e quem publica é a entidade, e não a empresa. Os contratos
que fazem um sinal não levam o nome da empresa.

Um sinal não é uma irregularidade: é um número fora do comum, ou um caso em que a lei impõe um limite, que merece uma segunda leitura.
Não há nota final nem soma de sinais com pesos: cada um lê-se sozinho, com a regra, o número de contratos em que assenta e a comparação.

Há dois tipos:
- «habitual»: uma percentagem comparada com as entidades do mesmo tipo (municípios com municípios, escolas com escolas). Fica assinalado quando está entre os 10 % mais altos do grupo E a
  diferença não se explica pelo acaso: nas percentagens de contratos, o limite inferior do intervalo de confiança de 95 % (Wilson) tem
  de ser superior à mediana do grupo, e são precisos pelo menos três casos.
- «casos»: o número de casos em que os registos do BASE passam um limite da lei ou repetem um padrão conhecido (as mesmas convidadas e
  sempre a mesma vencedora). Fica assinalado a partir de um caso.

Com poucos contratos não se calcula (MINIMO). Um grupo com menos de 30 comparáveis é comparado com o conjunto de todos.

Lê lupa-entidades.json, fundo.json (contratos_fundo.py), prazos.json (contratos_anuncios.py) e alteracoes-*.json;
escreve sinais.json.
"""

from __future__ import annotations

import json
import math
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

GRUPO_MINIMO = 30
TOPO = 90
CASOS_MINIMOS = 3
BARRAS = 24
SUBIDA_LEI = 1.5  # artigo 312.º, n.º 1, alíneas c) e d), do CCP: as modificações não podem exceder 50 % do preço inicial

# O tipo da entidade, pelo nome com que se regista no BASE. A ordem conta: a primeira regra que servir é a que fica.
TIPOS = (
    ("municipio", r"^(MUNICIPIO|CAMARA MUNICIPAL)\b(?!.*(SERVICOS|SMAS|ASSOCIACAO))"),
    ("freguesia", r"^(JUNTA (DE )?|UNIAO D[AE]S? |U\.?F\.? )?FREGUESIAS?\b"),
    ("intermunicipal", r"SERVICOS? (INTER)?MUNICIPALIZADOS?|^SMAS\b|COMUNIDADE INTERMUNICIPAL|AREA METROPOLITANA|ASSOCIACAO (DE |INTERMUNICIPAL )?(MUNICIPIOS|FREGUESIAS)"),
    ("saude", r"UNIDADE LOCAL (DE |DO )?SAUDE|UNIDADE DE SAUDE D[AEO] ILHA|^HOSPITA(L|IS)\b|CENTRO HOSPITALAR|PORTUGUES DE ONCOLOGIA|ADMINISTRACAO REGIONAL DE SAUDE|^SERVICO DE SAUDE"),
    ("superior", r"^(.* - )?UNIVERSIDADE\b|INSTITUTO POLITECNICO|^FACULDADE|^(.* - )?ISCTE - |^INSTITUTO SUPERIOR|^ESCOLA SUPERIOR|SERVICOS DE ACC?AO SOCIAL D[AO] (UNIV|INST)"),
    ("escola", r"AGRUPAMENTO (DE |VERTICAL |ESC)|^(.* - )?ESCOLAS? (SECUNDARIA|BASICA|PROF|ARTISTICA|TECNICA|PORTUGUESA|DE HOTELARIA|COOPERATIVA|E\.?B|EB|ES\b)|COLEGIO|^EXTERNATO|CONSERVATORIO"),
    ("empresa", r"(\b|,|-)(S\.? ?A|E\.? ?P\.? ?E|E\.? ?E\.? ?M|E\.? ?I\.? ?M|E\.? ?M|LDA|UNIPESSOAL|SGPS)\.?(,|$| )|EMPRESA MUNICIPAL"),
    ("estado", r"^(MDN - )?(SECRETARIA|DIREC?CAO|INSPEC?CAO|GABINETE|MINISTERIO|PRESIDENCIA|VICE-PRESIDENCIA|ESTADO|EXERCITO|MARINHA|FORCA AEREA|GUARDA NACIONAL|POLICIA|AUTORIDADE|TRIBUNAL|SUPREMO|CONSELHO|COMISSAO (DE COORDENACAO|NACIONAL|PARA|DO MERCADO|DE PROTECAO)|ASSEMBLEIA|PROCURADORIA|PROVEDOR|SERVICOS? |ESTRUTURA DE MISSAO|ENTIDADE |ACC?AO GOVERNATIVA|INSTITUTO D)|\bI\.? ?P\.?( ?-? ?R\.?A\.?M?)?( |$|,|-)|INSTITUTO PUBLICO"),
    ("associacao", r"MISERICORDIA|CENTRO SOCIAL|BOMBEIROS|FUNDACAO|\bASS(OC)?(IACAO|\.| )|COOPERATIVA|\bCERCI|C\.? ?R\.? ?L\b|CRUZ VERMELHA|CARITAS|IRMANDADE|CASA DO POVO|PAROQUIAL|^LIGA |FEDERACAO|CONFRARIA|ORDEM D|ASSISTENCIA|CLUBE|MUTUALIDADES"),
)
_TIPOS = tuple((k, re.compile(r)) for k, r in TIPOS)

# Quantos registos são precisos para o número querer dizer alguma coisa
MINIMO = {"sc": 30, "ur": 30, "pe": 20, "pq": 20, "um": 20, "cu": 20, "pb": 20, "ma": 30, "au": 30, "cf": 20, "pz": 30, "dp": 30}
HABITUAL = ("sc", "ur", "pe", "pq", "um", "cu", "pb", "ma", "au", "cf", "pz", "dp")
CASOS = ("sg", "rp", "mc", "nr", "a5")
# Abaixo disto, a percentagem não fica assinalada, mesmo que seja das mais altas do grupo: nas urgências, metade dos municípios não tem nenhuma
RELEVANTE = {"ur": 5}
# As percentagens de contratos (num de den); as outras são partes de um valor em euros, ou dias
CONTAGENS = ("pe", "pq", "um", "cu", "pb", "au", "cf", "pz", "dp")


def limpo(nome: str) -> str:
    return re.sub(r"\s+", " ", "".join(c for c in unicodedata.normalize("NFD", nome) if not unicodedata.combining(c)).upper()).strip()


def tipo(nome: str) -> str:
    n = limpo(nome)
    return next((k for k, r in _TIPOS if r.search(n)), "outra")


def wilson(num: float, den: float, z: float = 1.96) -> float:
    """O limite inferior do intervalo de confiança de 95 % de uma percentagem (0 a 100)."""
    if den <= 0:
        return 0.0
    p, z2 = num / den, z * z
    return max(100 * (p + z2 / (2 * den) - z * math.sqrt(p * (1 - p) / den + z2 / (4 * den * den))) / (1 + z2 / den), 0.0) if num > 0 else 0.0


def quantil(ordenados: list[float], q: float) -> float:
    if not ordenados:
        return 0.0
    k = (len(ordenados) - 1) * q
    a, b = math.floor(k), math.ceil(k)
    return ordenados[a] + (ordenados[b] - ordenados[a]) * (k - a)


def alteracoes(pasta: Path, desde: str) -> dict[str, dict]:
    """Os contratos celebrados desde `desde` que ficaram com um preço superior ao inicial: {NIF: {"n", "casos"}}.
    O preço é o da última alteração; um contrato com algum preço por confirmar fica de fora."""
    contratos: dict[str, list] = {}
    for f in sorted(pasta.glob("alteracoes-20*-t*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        for r in d["linhas"]:
            cel = d["celebrados"].get(r[0]) or ""
            if cel < desde:
                continue
            c = contratos.setdefault(r[0], [None, False])
            c[1] = c[1] or bool(r[17])
            if c[0] is None or (r[11], r[1]) >= (c[0]["ordem"], c[0]["dia"]):
                c[0] = {"ordem": r[11], "dia": r[1], "ent": d["nomes"][r[3]][0], "objeto": r[5], "antes": r[6], "depois": r[8], "motivo": d["fundamentos"][r[12]][1]}
    res: dict[str, dict] = {}
    for ident, (c, duvida) in contratos.items():
        if duvida or not c["ent"] or c["antes"] <= 0 or c["depois"] <= c["antes"] * 1.0005:
            continue
        x = res.setdefault(c["ent"], {"n": 0, "casos": []})
        x["n"] += 1
        if c["depois"] > c["antes"] * SUBIDA_LEI:
            x["casos"].append([ident, c["dia"], round(c["antes"]), round(c["depois"]), c["objeto"], c["motivo"]])
    for x in res.values():
        x["casos"].sort(key=lambda c: (c[2] - c[3], c[0]))
    return res


def medidas(f: dict, alt: dict | None, fundo: dict | None = None, prazos: list | None = None) -> dict[str, tuple[float, float, float]]:
    """{sinal: (valor, numerador, denominador)} de uma ficha. Os que não têm registos suficientes não entram."""
    n, total = f["t"]
    subiram = (alt or {}).get("n", 0)
    r: dict[str, tuple[float, float, float]] = {}
    if n >= MINIMO["sc"] and total > 0:
        sem = sum(f["g"].get(k, [0, 0])[1] for k in ("a", "c"))
        r["sc"] = (100 * sem / total, sem, total)
        if maiores := f.get("p"):
            r["ma"] = (min(100 * maiores[0][3] / total, 100.0), maiores[0][3], total)
        # Um contrato alterado pode ter sido celebrado depois do último ficheiro lido: a percentagem nunca passa de 100
        r["au"] = (100 * min(subiram, n) / n, min(subiram, n), n)
    fundo = fundo or {}
    contados = {k: fundo[k] for k in ("cu", "pb", "pz", "dp") if k in fundo} | {"um": f["c"], "pe": f["l"], "cf": f["f"]} | ({"pq": prazos} if prazos else {})
    if "ur" in fundo and n >= MINIMO["ur"] and fundo["ur"][1] > 0:
        r["ur"] = (100 * fundo["ur"][0] / fundo["ur"][1], fundo["ur"][0], fundo["ur"][1])
    for k, (a, b) in contados.items():
        if b >= MINIMO[k]:
            r[k] = (100 * a / b, a, b)
    casos = {"sg": f["s"], "rp": f["r"]} | {k: len(fundo.get(k) or []) for k in ("mc", "nr") if fundo}
    for k, q in casos.items():
        r[k] = (q, q, 0)
    r["a5"] = (len((alt or {}).get("casos", [])), len((alt or {}).get("casos", [])), subiram)
    return r


def distribuicao(valores: list[float]) -> dict:
    """O histograma do grupo, do zero ao percentil 98 (a última barra junta o que passa daí), a mediana e o percentil 90."""
    v = sorted(valores)
    alto = quantil(v, 0.98)
    maximo = next((m for m in (1, 2, 5, 10, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 300, 400) if alto <= m), math.ceil(alto))
    barras = [0] * BARRAS
    for x in v:
        barras[min(int(x / maximo * BARRAS), BARRAS - 1)] += 1
    return {"n": len(v), "max": maximo, "h": barras, "q": [round(quantil(v, q), 1) for q in (0.25, 0.5, 0.75, 0.9)]}


def comparar(fichas: dict[str, dict], grupo_de: dict[str, str], alt: dict[str, dict], fundo: dict[str, dict] | None = None, prazos: dict[str, list] | None = None) -> tuple[dict, dict]:
    """Os sinais de cada ficha e as distribuições de cada grupo."""
    tudo = {k: medidas(f, alt.get(k), (fundo or {}).get(k), (prazos or {}).get(k)) for k, f in fichas.items()}
    por_grupo: dict[str, dict[str, list[float]]] = defaultdict(lambda: defaultdict(list))
    for k, m in tudo.items():
        for s in HABITUAL:
            if s in m:
                por_grupo[grupo_de[k]][s].append(m[s][0])
                por_grupo["*"][s].append(m[s][0])
    dist = {g: {s: distribuicao(v) for s, v in d.items() if len(v) >= GRUPO_MINIMO} for g, d in por_grupo.items()}
    ordenados = {(g, s): sorted(v) for g, d in por_grupo.items() for s, v in d.items()}
    res = {}
    for k, m in tudo.items():
        g, linha = grupo_de[k], {}
        for s, (valor, num, den) in m.items():
            if s in CASOS:
                linha[s] = [round(valor), round(num), round(den), None, int(valor > 0)]
                continue
            com = g if g != "outra" and s in dist.get(g, {}) else "*"
            pares = ordenados[(com, s)]
            abaixo = sum(1 for x in pares if x < valor - 1e-9)
            pos = math.floor(100 * abaixo / max(len(pares) - 1, 1))
            # Um ou dois casos não fazem um padrão
            seguro = (wilson(num, den) if num >= CASOS_MINIMOS else 0) if s in CONTAGENS else valor
            linha[s] = [round(valor, 1), round(num), round(den), min(pos, 99), int(pos >= TOPO and seguro > quantil(pares, 0.5) and valor >= RELEVANTE.get(s, 0))] + (["*"] if com == "*" else [])
        res[k] = {"g": g, "s": linha, **({"a": alt[k]["casos"][:12]} if alt.get(k, {}).get("casos") else {})}
    return res, {g: d for g, d in dist.items() if d and g != "outra"}


def calcular(entidades: dict[str, dict], alt: dict[str, dict], fundo: dict | None = None, prazos: dict[str, list] | None = None) -> dict:
    e, grupos = comparar(entidades, {k: tipo(f["n"]) for k, f in entidades.items()}, alt, (fundo or {}).get("e"), prazos)
    return {"grupos": grupos, "e": e}


def gravar(pasta: Path) -> dict:
    from . import contratos_fundo
    from .parlamento import _gravar

    ent = json.loads((pasta / "lupa-entidades.json").read_text(encoding="utf-8"))
    janela = json.loads((pasta / "lupa.json").read_text(encoding="utf-8"))["janela"]
    d = {k: ent[k] for k in ("fonte", "url", "atualizado")} | {"de": janela["de"], "ate": str(janela["ano"])}
    prazos = json.loads((pasta / "prazos.json").read_text(encoding="utf-8"))["entidades"] if (pasta / "prazos.json").exists() else None
    d |= calcular(ent["entidades"], alteracoes(pasta, f"{janela['de']}-01-01"), contratos_fundo.ler(pasta), prazos)
    _gravar(pasta / "sinais.json", d)
    return d
