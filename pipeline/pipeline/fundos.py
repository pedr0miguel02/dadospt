"""Fundos europeus: o Plano de Recuperação e Resiliência (PRR) e o Portugal 2030, como as entidades que
os gerem os publicam em dados.gov.pt.

- PRR (Estrutura de Missão Recuperar Portugal, atualizado todos os dias): a lista de projetos, com o
  montante aprovado e o montante pago de cada um; a repartição geográfica, com a percentagem do
  valor aprovado de cada projeto que cabe a cada concelho e a percentagem já paga nesse concelho;
  a lista dos contratos com os beneficiários intermediários; e a lista dos investimentos, só para os
  nomes das componentes e dos investimentos.
- Portugal 2030 (Agência para o Desenvolvimento e Coesão, atualizado todos os meses): a lista de
  operações, com o fundo aprovado, executado e pago, e as operações regionalizadas, já com o valor
  de cada concelho.

Guardam-se só totais: por componente e investimento (PRR), por programa e fundo (Portugal 2030) e
por concelho (os dois). Não sai daqui o nome de nenhum beneficiário. Nos concelhos do PRR, o valor de
cada projeto reparte-se pelas percentagens publicadas na repartição geográfica; os projetos sem
concelho (de âmbito nacional ou regional) contam à parte.

Os ficheiros vêm em Excel (XLSX). Lêem-se aqui com a biblioteca-padrão do Python (zipfile e XML),
linha a linha, sem carregar a folha inteira em memória.

Saída: data/fundos/fundos.json.
"""

from __future__ import annotations

import json
import re
import tempfile
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from xml.etree.ElementTree import iterparse

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "fundos" / "fundos.json"
API = "https://dados.gov.pt/api/1/datasets/{}/"
PAGINA = "https://dados.gov.pt/pt/datasets/{}/"
TAMANHO = 200 * 1024 * 1024
TOPO = 15

CONJUNTOS = {
    "prr_projetos": "dataset-estrutura-de-missao-prr-projetos-2",
    "prr_localizacoes": "dataset-estrutura-de-missao-prr-localizacoes-1",
    "prr_contratos": "dataset-estrutura-de-missao-prr-contratualizacao-1",
    "prr_investimentos": "dataset-estrutura-de-missao-prr-investimentos",
    "pt2030_operacoes": "datasets-pt2030-03-lista-de-operacoes-pt2030",
    "pt2030_regioes": "dataset-pt2030-04-operacoes-regionalizadas",
}

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


# ---------------------------------------------------------------- leitura de XLSX (biblioteca-padrão)

def _coluna(ref: str) -> int:
    """ "C12" → 2 (a coluna, a contar do zero)."""
    n = 0
    for ch in ref:
        if not ch.isalpha():
            break
        n = n * 26 + (ord(ch.upper()) - 64)
    return n - 1


def _texto_si(el) -> str:
    return "".join(t.text or "" for t in el.iter(f"{NS}t"))


def linhas_xlsx(caminho: Path):
    """As linhas da primeira folha de um XLSX, como listas de textos (None nas células vazias)."""
    with zipfile.ZipFile(caminho) as z:
        nomes = z.namelist()
        partilhados: list[str] = []
        if "xl/sharedStrings.xml" in nomes:
            with z.open("xl/sharedStrings.xml") as f:
                for _, el in iterparse(f):
                    if el.tag == f"{NS}si":
                        partilhados.append(_texto_si(el))
                        el.clear()
        folhas = sorted(n for n in nomes if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", n))
        if not folhas:
            raise ValueError(f"{caminho.name}: sem folhas")
        primeira = "xl/worksheets/sheet1.xml" if "xl/worksheets/sheet1.xml" in folhas else folhas[0]
        with z.open(primeira) as f:
            for _, el in iterparse(f):
                if el.tag != f"{NS}row":
                    continue
                linha: list[str | None] = []
                for k, c in enumerate(el.iter(f"{NS}c")):
                    ref = c.get("r")
                    i = _coluna(ref) if ref else k
                    tipo = c.get("t")
                    if tipo == "inlineStr":
                        v = _texto_si(c)
                    else:
                        ve = c.find(f"{NS}v")
                        v = ve.text if ve is not None else None
                        if tipo == "s" and v is not None:
                            v = partilhados[int(v)]
                    while len(linha) < i:
                        linha.append(None)
                    linha.append(v)
                el.clear()
                yield linha


def tabela(caminho: Path):
    """As linhas de um XLSX como dicionários, pelos nomes da primeira linha."""
    it = linhas_xlsx(caminho)
    cab = [(c or "").strip() for c in next(it)]
    for linha in it:
        if any(v not in (None, "") for v in linha):
            yield {k: (linha[i] if i < len(linha) else None) for i, k in enumerate(cab) if k}


def _num(v) -> float:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return 0.0
    return x if x == x and abs(x) < 1e13 else 0.0


def _data(v) -> str | None:
    m = re.match(r"(\d{4}-\d{2}-\d{2})", str(v or ""))
    if m:
        return m.group(1)
    # datas do Excel em número de dias (1900)
    x = _num(v)
    if 30000 < x < 80000:
        from datetime import date, timedelta
        return (date(1899, 12, 30) + timedelta(days=int(x))).isoformat()
    return None


def _dico(distrito, concelho) -> str | None:
    """O código do concelho (DICO, 4 algarismos) a partir dos códigos do distrito e do concelho."""
    c = re.sub(r"\D", "", str(concelho or ""))
    if len(c) == 4:
        return c
    d = re.sub(r"\D", "", str(distrito or ""))
    if len(d) in (1, 2) and len(c) in (1, 2):
        return d.zfill(2) + c.zfill(2)
    return None


def _r(x: float) -> float:
    return round(x, 2)


# ---------------------------------------------------------------- PRR

def _codigo_investimento(c: str) -> str:
    """ "RE-C01-i01" e "C01-i01.02-RAA" → "C01-i01"."""
    m = re.search(r"(C\d{2})-?(i\d{2}|r\d{2})?", c or "", flags=re.I)
    if not m:
        return (c or "").strip()
    return m.group(1).upper() + (f"-{m.group(2).lower()}" if m.group(2) else "")


def nomes_investimentos(linhas) -> tuple[dict[str, str], dict[str, str]]:
    """{componente: nome} e {investimento: nome} da lista de investimentos do PRR."""
    comp, inv = {}, {}
    for r in linhas:
        cc = (r.get("Código da Componente") or "").strip().upper()
        if re.fullmatch(r"C\d{2}", cc) and r.get("Designação da Componente"):
            comp[cc] = r["Designação da Componente"].strip()
        ci = _codigo_investimento(r.get("Código do Investimento") or "")
        if ci and r.get("Designação do Investimento") and ci not in inv:
            inv[ci] = re.sub(r"\s+", " ", r["Designação do Investimento"]).strip()
    return comp, inv


def resumir_prr(projetos, localizacoes, contratos, componentes: dict[str, str], investimentos: dict[str, str]) -> dict:
    proj: dict[str, tuple[float, float]] = {}
    por_comp = defaultdict(lambda: [0, 0.0, 0.0])
    por_inv = defaultdict(lambda: [0, 0.0, 0.0])
    datas = set()
    concluidos = 0
    for r in projetos:
        cod = (r.get("cd_projeto") or "").strip()
        if not cod:
            continue
        a, p = _num(r.get("valor_aprovado")), _num(r.get("valor_pago"))
        proj[cod] = (a, p)
        ci = _codigo_investimento(r.get("cd_investimento") or "")
        for t, k in ((por_comp, ci[:3]), (por_inv, ci)):
            t[k][0] += 1
            t[k][1] += a
            t[k][2] += p
        if r.get("dt_efetiva_conclusao"):
            concluidos += 1
        d = _data(r.get("dt_referencia"))
        if d:
            datas.add(d)
    if len(proj) < 1000:
        raise ValueError(f"PRR: só {len(proj)} projetos")

    conc = defaultdict(lambda: [set(), 0.0, 0.0])
    sem = [set(), 0.0, 0.0]
    for r in localizacoes:
        cod = (r.get("cd_projeto") or "").strip()
        if cod not in proj:
            continue
        a, _ = proj[cod]
        pa, pp = _num(r.get("perc_valor_aprovado")), _num(r.get("perc_valor_pago"))
        k = _dico(r.get("cd_distrito"), r.get("cd_concelho"))
        alvo = conc[k] if k else sem
        alvo[0].add(cod)
        alvo[1] += a * pa / 100
        alvo[2] += a * pa / 100 * pp / 100

    tot_a = sum(v[1] for v in por_comp.values())
    tot_p = sum(v[2] for v in por_comp.values())
    lista_contratos = [r for r in contratos if (r.get("Código do Contrato") or "").strip()]
    return {
        "data": max(datas) if datas else None,
        "projetos": len(proj),
        "concluidos": concluidos,
        "aprovado": _r(tot_a),
        "pago": _r(tot_p),
        "contratualizado": {
            "contratos": len(lista_contratos),
            "montante": _r(sum(_num(r.get("Montante Contratualizado")) for r in lista_contratos)),
            "subvencoes": _r(sum(_num(r.get("Montante Subvenção")) for r in lista_contratos)),
            "emprestimos": _r(sum(_num(r.get("Montante Empréstimos")) for r in lista_contratos)),
            "transferido": _r(sum(_num(r.get("Valor Transferido")) for r in lista_contratos)),
        },
        "componentes": sorted(
            ({"codigo": k, "nome": componentes.get(k, k), "projetos": v[0], "aprovado": _r(v[1]), "pago": _r(v[2])}
             for k, v in por_comp.items() if re.fullmatch(r"C\d{2}", k)),
            key=lambda x: -x["aprovado"],
        ),
        "investimentos": sorted(
            ({"codigo": k, "nome": investimentos.get(k, k), "componente": k[:3], "projetos": v[0], "aprovado": _r(v[1]), "pago": _r(v[2])}
             for k, v in por_inv.items() if k in investimentos),
            key=lambda x: -x["aprovado"],
        )[:TOPO],
        "concelhos": {k: {"projetos": len(v[0]), "aprovado": _r(v[1]), "pago": _r(v[2])} for k, v in sorted(conc.items())},
        "sem_concelho": {"projetos": len(sem[0]), "aprovado": _r(sem[1]), "pago": _r(sem[2])},
    }


# ---------------------------------------------------------------- Portugal 2030

def resumir_pt2030(operacoes, regioes) -> dict:
    por_prog = defaultdict(lambda: [0, 0.0, 0.0, 0.0])
    por_fundo = defaultdict(lambda: [0, 0.0, 0.0, 0.0])
    por_area = defaultdict(lambda: [0, 0.0, 0.0, 0.0])
    estados = defaultdict(int)
    nomes_fundo = {}
    datas = set()
    n = 0
    for r in operacoes:
        if not (r.get("Código da Operação") or "").strip():
            continue
        n += 1
        a = _num(r.get("Fundo Aprovado"))
        e = _num(r.get("Fundo Executado"))
        p = _num(r.get("Fundo Pago"))
        sig = (r.get("Sigla do Fundo") or "").strip()
        nomes_fundo[sig] = (r.get("Designação do Fundo") or sig).strip()
        for t, k in ((por_prog, (r.get("Designação do Programa") or "").strip()), (por_fundo, sig),
                     (por_area, re.sub(r"\s+", " ", r.get("Área Temática") or "").strip())):
            t[k][0] += 1
            t[k][1] += a
            t[k][2] += e
            t[k][3] += p
        estados[(r.get("Designação do estado da Operação") or "").strip()] += 1
        d = _data(r.get("Data"))
        if d:
            datas.add(d)
    if n < 1000:
        raise ValueError(f"Portugal 2030: só {n} operações")

    conc = defaultdict(lambda: [set(), 0.0, 0.0, 0.0])
    for r in regioes:
        k = _dico(r.get("Código do Distrito da Operação"), r.get("Código do Concelho da Operação"))
        if not k:
            continue
        c = conc[k]
        c[0].add((r.get("Código da Operação") or "").strip())
        c[1] += _num(r.get("Fundo Aprovado"))
        c[2] += _num(r.get("Fundo Executado"))
        c[3] += _num(r.get("Fundo Pago"))

    def lista(t, chave="nome", extra=None):
        return sorted(
            ({chave: k, **(extra(k) if extra else {}), "operacoes": v[0], "aprovado": _r(v[1]), "executado": _r(v[2]), "pago": _r(v[3])}
             for k, v in t.items() if k),
            key=lambda x: -x["aprovado"],
        )

    return {
        "data": max(datas) if datas else None,
        "operacoes": n,
        "aprovado": _r(sum(v[1] for v in por_prog.values())),
        "executado": _r(sum(v[2] for v in por_prog.values())),
        "pago": _r(sum(v[3] for v in por_prog.values())),
        "estados": dict(sorted(estados.items(), key=lambda x: -x[1])),
        "programas": lista(por_prog),
        "fundos": lista(por_fundo, "sigla", lambda k: {"nome": nomes_fundo.get(k, k)}),
        "areas": lista(por_area),
        "concelhos": {k: {"operacoes": len(v[0]), "aprovado": _r(v[1]), "executado": _r(v[2]), "pago": _r(v[3])}
                      for k, v in sorted(conc.items())},
    }


# ---------------------------------------------------------------- recolha

def recurso(cliente: Cliente, conjunto: str) -> dict:
    """O ficheiro XLSX mais recente de um conjunto de dados.gov.pt: {url, atualizado}."""
    d = json.loads(cliente.obter(API.format(conjunto)).texto)
    xs = [r for r in d.get("resources") or []
          if (r.get("format") or "").lower() == "xlsx" and (r.get("url") or "").startswith("https://dados.gov.pt/")]
    if not xs:
        raise ValueError(f"{conjunto}: sem ficheiro XLSX")
    r = max(xs, key=lambda r: r.get("last_modified") or r.get("created_at") or "")
    return {"url": r["url"], "atualizado": r.get("last_modified")}


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    """Atualiza data/fundos/fundos.json; cada programa só se lê de novo se os ficheiros mudaram."""
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=900)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    lidos = antigo.get("recursos") or {}
    rec = {k: recurso(cliente, c) for k, c in CONJUNTOS.items()}
    saida = {k: antigo.get(k) for k in ("prr", "pt2030")}
    mudou = False

    def ler(chaves: list[str], funcao):
        with tempfile.TemporaryDirectory() as tmp:
            caminhos = {}
            for k in chaves:
                destino = Path(tmp) / f"{k}.xlsx"
                destino.write_bytes(cliente.obter(rec[k]["url"], tamanho_maximo=TAMANHO).conteudo or b"")
                caminhos[k] = destino
            return funcao(caminhos)

    grupos = {
        "prr": (["prr_projetos", "prr_localizacoes", "prr_contratos", "prr_investimentos"], lambda c: resumir_prr(
            tabela(c["prr_projetos"]), tabela(c["prr_localizacoes"]), tabela(c["prr_contratos"]),
            *nomes_investimentos(tabela(c["prr_investimentos"])))),
        "pt2030": (["pt2030_operacoes", "pt2030_regioes"], lambda c: resumir_pt2030(
            tabela(c["pt2030_operacoes"]), tabela(c["pt2030_regioes"]))),
    }
    for nome, (chaves, funcao) in grupos.items():
        if not forcar and saida.get(nome) and all(lidos.get(k) == rec[k] for k in chaves):
            continue
        try:
            saida[nome] = ler(chaves, funcao)
        except Exception as e:  # noqa: BLE001 - o outro programa continua
            print(f"Fundos ({nome}): não foi possível atualizar ({str(e)[:200]}); fica a versão anterior.")
            continue
        for k in chaves:
            lidos[k] = rec[k]
        mudou = True
        print(f"Fundos ({nome}): atualizado com dados de {saida[nome]['data']}.")
    if not mudou:
        print("Fundos: sem alterações.")
        return False
    if not saida.get("prr") or not saida.get("pt2030"):
        raise ValueError("fundos: falta um dos programas")
    _gravar(SAIDA, {
        **saida,
        "fontes": {
            "prr": {"nome": "Estrutura de Missão Recuperar Portugal (dados.gov.pt)", "url": PAGINA.format(CONJUNTOS["prr_projetos"])},
            "pt2030": {"nome": "Agência para o Desenvolvimento e Coesão (dados.gov.pt)", "url": PAGINA.format(CONJUNTOS["pt2030_operacoes"])},
        },
        "recursos": lidos,
        "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    return True
