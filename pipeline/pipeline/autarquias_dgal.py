"""Mais dados das câmaras municipais publicados pela DGAL no Portal Autárquico, todos em Excel:

- Trabalhadores dos serviços municipais, por município e sexo, desde 2016 (folha «Serviços_municipais»;
  a linha «Total Geral» é o total que a DGAL publica).
- Contas de gerência (SNC-AP, desde 2020): a receita cobrada líquida e a despesa paga líquida de cada
  município, pelas rubricas da classificação económica (capítulos e os impostos municipais).
- Fundo de Financiamento da Descentralização (FFD): o que o Estado transfere para cada município do
  continente pelas competências descentralizadas (educação, saúde, cultura e ação social), por ano. O
  valor de cada área é a soma das rubricas anuais do ficheiro (sem os duodécimos). Os montantes globais
  do ano corrente vêm do texto da página (Lei do Orçamento do Estado).

O aviso legal do Portal Autárquico permite usar a informação sem fins lucrativos, mencionando a fonte.
Os ficheiros só se descarregam de novo quando o endereço muda (a DGAL muda-o ao substituí-los).

Saída: data/autarquias/trabalhadores.json, contas.json e ffd.json.
"""

from __future__ import annotations

import json
import re
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from .financas_locais import BASE, Municipios, ligacoes
from .fundos import linhas_xlsx
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "autarquias"
DETALHE = {"r": "contas_receita.json", "d": "contas_despesa.json"}
PAGINA_RH = BASE + "/pt-PT/subsetor-da-administracao-local/recursos-humanos/"
PAGINA_CONTAS = BASE + "/pt-PT/financas-locais/dados-financeiros/contas-de-gerencia/"
PAGINA_FFD = BASE + "/pt-PT/transferencia-de-competencias/fundo-de-financiamento-da-descentralizacao/"
TAMANHO = 40 * 1024 * 1024
PRIMEIRO_ANO_CONTAS = 2020  # SNC-AP; antes, o POCAL tem outra classificação

# Rubricas da classificação económica guardadas (capítulos e os impostos municipais)
RECEITAS = {
    "impostos_diretos": "0100000000", "imi": "0102020000", "iuc": "0102030000", "imt": "0102040000", "derrama": "0102050000",
    "impostos_indiretos": "0200000000", "contribuicoes": "0300000000", "taxas": "0400000000", "rendimentos": "0500000000",
    "transf_correntes": "0600000000", "vendas": "0700000000", "outras_correntes": "0800000000", "venda_investimento": "0900000000",
    "transf_capital": "1000000000", "ativos": "1100000000", "passivos": "1200000000", "outras_capital": "1300000000",
    "recursos_comunitarios": "1400000000", "reposicoes": "1500000000",
}
DESPESAS = {
    "pessoal": "0100000000", "bens_servicos": "0200000000", "juros": "0300000000", "transf_correntes": "0400000000",
    "subsidios": "0500000000", "outras_correntes": "0600000000", "investimento": "0700000000", "transf_capital": "0800000000",
    "ativos": "0900000000", "passivos": "1000000000", "outras_capital": "1100000000",
}
AREAS_FFD = {"educa": "Educação", "sa": "Saúde", "cultura": "Cultura", "social": "Ação social"}


def _num(v) -> float | None:
    try:
        x = float(str(v).replace(" ", "").replace(",", "."))
    except (TypeError, ValueError):
        return None
    return x if x == x else None


def _ler(cliente: Cliente, url: str, pasta: Path, nome: str) -> Path:
    destino = pasta / nome
    destino.write_bytes(cliente.obter(url, tamanho_maximo=TAMANHO).conteudo or b"")
    with zipfile.ZipFile(destino) as z:  # a DGAL marca alguns Excel como «pdf»; confirma-se que é XLSX
        if not any(n.startswith("xl/") for n in z.namelist()):
            raise ValueError(f"{nome}: não é um ficheiro XLSX")
    return destino


# ---------------------------------------------------------------- trabalhadores

def ler_trabalhadores(linhas, municipios: Municipios) -> dict:
    linhas = list(linhas)
    k = next(i for i, l in enumerate(linhas) if l and str(l[0] or "").strip().upper().startswith("MUNIC"))
    anos = {i: int(v) for i, v in enumerate(linhas[k]) if v and re.fullmatch(r"\d{4}", str(v).strip())}
    cols = sorted(anos)
    res: dict[str, list] = {}
    total = None
    for l in linhas[k + 2:]:
        nome = str(l[0] or "").strip() if l else ""
        if not nome:
            continue
        valores = []
        for i in cols:
            h, m = _num(l[i] if i < len(l) else None), _num(l[i + 1] if i + 1 < len(l) else None)
            valores.append([int(h), int(m)] if h is not None and m is not None else None)
        if nome.lower().startswith("total"):
            total = valores
            continue
        c = municipios.codigo(nome)
        if c:
            res[c] = valores
    if len(res) < 300:
        raise ValueError(f"trabalhadores: só {len(res)} municípios")
    return {"anos": [anos[i] for i in cols], "municipios": dict(sorted(res.items())), "total": total}


# ---------------------------------------------------------------- contas de gerência

def ler_conta(linhas, rubricas: dict[str, str], municipios: Municipios) -> dict[str, list[int | None]]:
    """{código: [valor de cada rubrica]} de uma demonstração de execução orçamental (receita ou despesa)."""
    linhas = list(linhas)
    k = next(i for i, l in enumerate(linhas) if l and "0100000000" in [str(x) for x in l])
    posicao = {str(c): i for i, c in enumerate(linhas[k]) if c}
    falta = [r for r in rubricas.values() if r not in posicao]
    if falta:
        raise ValueError(f"rubricas em falta: {falta}")
    res = {}
    for l in linhas[k + 1:]:
        j = next((i for i, x in enumerate(l[:8]) if x and re.fullmatch(r"\d{9}", str(x).strip())), None)
        if j is None:
            continue
        nome = next((str(x).strip() for x in reversed(l[:j]) if x and str(x).strip()), "")
        c = municipios.codigo(nome)
        if not c:
            continue
        vs = []
        for r in rubricas.values():
            i = posicao[r]
            v = _num(l[i]) if i < len(l) else None
            vs.append(round(v) if v is not None else None)
        res[c] = vs
    if len(res) < 290:
        raise ValueError(f"contas: só {len(res)} municípios")
    return dict(sorted(res.items()))


def ler_detalhe(linhas, municipios: Municipios) -> tuple[dict[str, str], dict[str, dict[str, int]]]:
    """A classificação económica completa de uma demonstração: ({rubrica: nome}, {município: {rubrica: valor}}),
    só com os valores diferentes de zero. As rubricas têm 10 algarismos (capítulo, grupo, artigo, subartigo,
    alínea, dois algarismos cada) e a linha seguinte tem o nome de cada uma."""
    linhas = list(linhas)
    k = next(i for i, l in enumerate(linhas) if l and "0100000000" in [str(x) for x in l])
    posicao = {i: str(c).strip() for i, c in enumerate(linhas[k]) if c and re.fullmatch(r"\d{10}", str(c).strip())}
    nomes = {c: re.sub(r"\s+", " ", str(linhas[k + 1][i] if i < len(linhas[k + 1]) else "")).strip() for i, c in posicao.items()}
    res: dict[str, dict[str, int]] = {}
    for l in linhas[k + 1:]:
        j = next((i for i, x in enumerate(l[:8]) if x and re.fullmatch(r"\d{9}", str(x).strip())), None)
        if j is None:
            continue
        nome = next((str(x).strip() for x in reversed(l[:j]) if x and str(x).strip()), "")
        c = municipios.codigo(nome)
        if not c:
            continue
        vs = {}
        for i, r in posicao.items():
            v = _num(l[i]) if i < len(l) else None
            if v:
                vs[r] = round(v)
        res[c] = vs
    if len(res) < 290:
        raise ValueError(f"contas (detalhe): só {len(res)} municípios")
    return nomes, dict(sorted(res.items()))


def gravar_detalhe(pasta: Path, nomes: dict[str, dict[str, str]], anos: dict[str, dict[str, dict[str, dict[str, int]]]], recursos: dict, extra: dict) -> None:
    """Guarda o detalhe por município, num ficheiro para a receita e outro para a despesa (cada um bem abaixo
    do tamanho máximo dos dados): {"camaras": {município: {rubrica: [valor de cada ano]}}, "nomes": ...}."""
    lista = sorted(anos)
    for lado, nome in DETALHE.items():
        camaras: dict[str, dict[str, list[int | None]]] = {}
        for i, a in enumerate(lista):
            for c, vs in anos[a].get(lado, {}).items():
                destino = camaras.setdefault(c, {})
                for r, v in vs.items():
                    destino.setdefault(r, [None] * len(lista))[i] = v
        usadas = {r for c in camaras.values() for r in c}
        (pasta / nome).write_text(json.dumps({
            "anos": lista,
            "nomes": {r: n for r, n in sorted(nomes[lado].items()) if r in usadas},
            "camaras": {c: dict(sorted(v.items())) for c, v in sorted(camaras.items())},
            "recursos": recursos, **extra,
        }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def ler_detalhe_gravado(pasta: Path) -> tuple[dict[str, dict[str, str]], dict[str, dict], dict]:
    """O inverso de gravar_detalhe: (nomes, {ano: {"r": {município: {rubrica: valor}}, "d": ...}}, recursos).
    Sem os dois ficheiros, começa do zero (e lê-se tudo de novo)."""
    nomes: dict[str, dict[str, str]] = {"r": {}, "d": {}}
    anos: dict[str, dict] = {}
    recursos: dict = {}
    if not all((pasta / f).exists() for f in DETALHE.values()):
        return nomes, anos, recursos
    for lado, f in DETALHE.items():
        d = json.loads((pasta / f).read_text(encoding="utf-8"))
        nomes[lado] = d["nomes"]
        recursos = d.get("recursos", {}) if lado == "r" else {a: u for a, u in recursos.items() if d.get("recursos", {}).get(a) == u}
        for c, rubricas in d["camaras"].items():
            for r, vs in rubricas.items():
                for a, v in zip(d["anos"], vs):
                    if v is not None:
                        anos.setdefault(a, {"r": {}, "d": {}})[lado].setdefault(c, {})[r] = v
    return nomes, anos, recursos


def ligacoes_contas(pagina: str) -> dict[int, dict[str, str]]:
    """{ano: {"receita": url, "despesa": url}}: o primeiro ficheiro de cada demonstração (o Excel)."""
    res: dict[int, dict[str, str]] = {}
    blocos = re.split(r"Contas de Gerência (\d{4})(?:\s|\xa0|&nbsp;|<[^>]+>)*\(", pagina)
    for k in range(1, len(blocos) - 1, 2):
        ano = int(blocos[k])
        if ano < PRIMEIRO_ANO_CONTAS:
            continue
        for texto, url in ligacoes(blocos[k + 1]):
            tipo = "receita" if "Receita" in texto else "despesa" if "Despesa" in texto else None
            if tipo and tipo not in res.setdefault(ano, {}):
                res[ano][tipo] = url
    return {a: v for a, v in res.items() if len(v) == 2}


# ---------------------------------------------------------------- FFD

def area_ffd(texto: str) -> str | None:
    t = texto.lower()
    for chave, nome in AREAS_FFD.items():
        if chave in t:
            return nome
    return None


def ler_ffd(linhas, municipios: Municipios) -> dict[str, int]:
    """{código: valor anual da área} (soma das rubricas do bloco anual, antes dos duodécimos)."""
    linhas = list(linhas)
    k = next(i for i, l in enumerate(linhas) if l and str(l[0] or "").strip().lower().startswith("munic"))
    cab = linhas[k]
    inicio = next(i for i, v in enumerate(cab) if i > 0 and v and re.search(r"\d{4}", str(v)))
    fim = next((i for i, v in enumerate(cab) if i > inicio and v and str(v).strip()), len(cab))
    res = {}
    for l in linhas[k + 2:]:
        nome = str(l[0] or "").strip() if l else ""
        if not nome or nome.lower().startswith("total"):
            continue
        c = municipios.codigo(nome)
        if not c:
            continue
        vs = [_num(l[i]) for i in range(inicio, min(fim, len(l)))]
        if any(v is not None for v in vs):
            res[c] = round(sum(v for v in vs if v is not None))
    return dict(sorted(res.items()))


def globais_ffd(texto_pagina: str) -> dict:
    """Montantes globais do ano corrente, do texto da página (fixados na Lei do Orçamento do Estado)."""
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", texto_pagina))
    m = re.search(r"Em (\d{4}) ?, o montante global do FFD [^€]*€ ([\d ]+\d)", t)
    if not m:
        return {}
    res = {"ano": int(m.group(1)), "total": int(m.group(2).replace(" ", "")), "areas": {}}
    for nome in AREAS_FFD.values():
        a = re.search(rf"- {nome}, até ao valor de € ([\d ]+\d)", t, flags=re.I)
        if a:
            res["areas"][nome] = int(a.group(1).replace(" ", ""))
    return res


# ---------------------------------------------------------------- recolha

def _antigo(nome: str) -> dict:
    f = PASTA / nome
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=300)
    municipios = Municipios()
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    mudou = False
    with tempfile.TemporaryDirectory() as tmp:
        pasta = Path(tmp)

        # Trabalhadores
        try:
            antigo = _antigo("trabalhadores.json")
            url = next(u for t, u in ligacoes(cliente.obter(PAGINA_RH).texto) if "xls" in t.lower())
            if forcar or antigo.get("recurso") != url:
                d = ler_trabalhadores(linhas_xlsx(_ler(cliente, url, pasta, "rh.xlsx")), municipios)
                _gravar(PASTA / "trabalhadores.json", {**d, "recurso": url, "url": PAGINA_RH, "fonte": "DGAL", "atualizado": agora})
                mudou = True
                print(f"DGAL: trabalhadores {d['anos'][0]}–{d['anos'][-1]}.")
        except Exception as e:  # noqa: BLE001 - cada parte é independente
            print(f"DGAL (trabalhadores): não foi possível atualizar ({str(e)[:200]}).")

        # Contas de gerência
        try:
            antigo = _antigo("contas.json")
            anos = dict(antigo.get("anos") or {}) if not forcar else {}
            recursos = dict(antigo.get("recursos") or {}) if not forcar else {}
            nomes_det, anos_det, recursos_det = ler_detalhe_gravado(PASTA) if not forcar else ({"r": {}, "d": {}}, {}, {})
            novos = novos_det = False
            for ano, urls in sorted(ligacoes_contas(cliente.obter(PAGINA_CONTAS).texto).items()):
                a = str(ano)
                if recursos.get(a) == urls and recursos_det.get(a) == urls:
                    continue
                fr = _ler(cliente, urls["receita"], pasta, f"r{ano}.xlsx")
                fd = _ler(cliente, urls["despesa"], pasta, f"d{ano}.xlsx")
                if recursos.get(a) != urls:
                    rec = ler_conta(linhas_xlsx(fr), RECEITAS, municipios)
                    desp = ler_conta(linhas_xlsx(fd), DESPESAS, municipios)
                    anos[a] = {"receitas": rec, "despesas": desp}
                    recursos[a] = urls
                    novos = True
                if recursos_det.get(a) != urls:
                    nr, vr = ler_detalhe(linhas_xlsx(fr), municipios)
                    nd, vd = ler_detalhe(linhas_xlsx(fd), municipios)
                    nomes_det["r"].update(nr)
                    nomes_det["d"].update(nd)
                    anos_det[a] = {"r": vr, "d": vd}
                    recursos_det[a] = urls
                    novos_det = True
            if novos_det:
                gravar_detalhe(PASTA, nomes_det, anos_det, recursos_det, {"url": PAGINA_CONTAS, "fonte": "DGAL", "atualizado": agora})
                mudou = True
                print(f"DGAL: classificação económica completa {min(anos_det)}–{max(anos_det)}.")
            if novos:
                _gravar(PASTA / "contas.json", {
                    "receitas": list(RECEITAS), "despesas": list(DESPESAS),
                    "anos": dict(sorted(anos.items())), "recursos": recursos,
                    "url": PAGINA_CONTAS, "fonte": "DGAL", "atualizado": agora,
                })
                mudou = True
                print(f"DGAL: contas de gerência {min(anos)}–{max(anos)}.")
        except Exception as e:  # noqa: BLE001
            print(f"DGAL (contas de gerência): não foi possível atualizar ({str(e)[:200]}).")

        # Fundo de Financiamento da Descentralização
        try:
            antigo = _antigo("ffd.json")
            pagina = cliente.obter(PAGINA_FFD).texto
            valores = {} if forcar else {a: dict(v) for a, v in (antigo.get("anos") or {}).items()}
            recursos = {} if forcar else dict(antigo.get("recursos") or {})
            novos = False
            escolhidos: dict[tuple[str, str], tuple[str, str]] = {}
            for texto, url in ligacoes(pagina):
                ano = re.search(r"(20\d{2})", texto)
                area = area_ffd(texto)
                if not ano or not area or "abril" in texto.lower():
                    continue
                chave = (ano.group(1), area)
                # Os ficheiros dos duodécimos existem para todos os anos; o anual sozinho é a alternativa
                if chave not in escolhidos or ("duod" in texto.lower() and "duod" not in escolhidos[chave][0].lower()):
                    escolhidos[chave] = (texto, url)
            for (ano, area), (texto, url) in sorted(escolhidos.items()):
                if recursos.get(f"{ano}-{area}") == url:
                    continue
                try:
                    v = ler_ffd(linhas_xlsx(_ler(cliente, url, pasta, "ffd.xlsx")), municipios)
                except zipfile.BadZipFile:
                    continue  # os .ods não se leem aqui; há sempre um .xlsx com o mesmo nome
                if len(v) < 15:
                    continue
                valores.setdefault(ano, {})[area] = v
                recursos[f"{ano}-{area}"] = url
                novos = True
            globais = globais_ffd(pagina) or antigo.get("globais") or {}
            if novos or globais != antigo.get("globais"):
                _gravar(PASTA / "ffd.json", {
                    "areas": list(AREAS_FFD.values()), "anos": dict(sorted(valores.items())), "globais": globais,
                    "recursos": recursos, "url": PAGINA_FFD, "fonte": "DGAL", "atualizado": agora,
                })
                mudou = True
                print(f"DGAL: FFD {', '.join(sorted(valores))}.")
        except Exception as e:  # noqa: BLE001
            print(f"DGAL (FFD): não foi possível atualizar ({str(e)[:200]}).")
    if not mudou:
        print("DGAL (trabalhadores, contas e FFD): sem alterações.")
    return mudou
