"""Finanças das câmaras municipais: a dívida total e o prazo médio de pagamentos de cada município, como
a Direção-Geral das Autarquias Locais (DGAL) os publica no Portal Autárquico. O aviso legal do portal
permite usar a informação sem fins lucrativos, mencionando a fonte.

A DGAL só publica estes quadros em PDF, que se lêem aqui com o pypdf (texto com a disposição da página):

- Dívida total, um PDF por ano desde 2014 (prestação de contas): por município, o limite da dívida
  (art.º 52.º da Lei n.º 73/2013), a dívida total, as dívidas não orçamentais e exceções, a contribuição
  para o FAM e a dívida total que conta para o limite (5 = 2 − 3 − 4).
- Prazo médio de pagamentos (PMP), em dias: a lista anual com todos os municípios (os cinco fins de
  trimestre até dezembro), que se junta numa série trimestral desde 2019, e as listas de cada
  trimestre, só com os municípios acima de um limiar (60 ou 90 dias).

Os nomes dos municípios passam a códigos (DICO) pelos nomes do mapa do site; os dois concelhos chamados
Lagoa distinguem-se pela região. Cada PDF lê-se uma só vez: o endereço de cada um (que muda quando a DGAL
o substitui) fica guardado.

Saída: data/autarquias/financas.json.
"""

from __future__ import annotations

import html
import io
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from .eleicoes.comum import _chave_nome, concelhos_referencia
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "autarquias" / "financas.json"
BASE = "https://portalautarquico.dgal.gov.pt"
PAGINA_DIVIDA = BASE + "/pt-PT/financas-locais/endividamento/municipios/evolucao/"
PAGINA_PMP = BASE + "/pt-PT/financas-locais/endividamento/municipios/prazo-medio-de-pagamentos/"
TAMANHO = 30 * 1024 * 1024


def _texto_pdf(conteudo: bytes) -> list[str]:
    from pypdf import PdfReader

    linhas = []
    for p in PdfReader(io.BytesIO(conteudo)).pages:
        linhas += [x for x in p.extract_text(extraction_mode="layout").splitlines() if x.strip()]
    return linhas


def _num(t: str) -> int | None:
    t = t.strip()
    if not re.fullmatch(r"-?\d{1,3}(?:[ .]\d{3})*|-?\d+", t):
        return None
    return int(re.sub(r"[ .]", "", t))


class Municipios:
    """Nome da DGAL ("LAGOA (ALGARVE)", "VILA DA PRAIA DA VITÓRIA") → código do município."""

    def __init__(self) -> None:
        self.ref = concelhos_referencia()
        self.por_chave: dict[str, list[str]] = {}
        for c, n in self.ref.items():
            self.por_chave.setdefault(_chave_nome(n), []).append(c)

    def codigo(self, nome: str, regiao: str = "") -> str | None:
        # A região vem da coluna do distrito ou do que está entre parênteses ("LAGOA (SÃO MIGUEL)")
        par = re.search(r"\((.*?)\)", nome)
        onde = f"{par.group(1) if par else ''} {regiao}"
        acores = re.search(r"a[çc]ores|s[ãa]o miguel|terceira|faial|pico|flores|graciosa|jorge|corvo", onde, re.I)
        madeira = re.search(r"madeira|porto santo", onde, re.I)
        k = _chave_nome(re.sub(r"^vila (da )?(?=praia da vit)", "", nome, flags=re.I).title())
        cands = self.por_chave.get(k, [])
        if acores or madeira:
            ilha = (lambda c: c[0] == "4") if acores else (lambda c: c[:2] in ("31", "32"))
            # "CALHETA (SÃO JORGE)" é a Calheta de São Jorge
            cands = [c for c in cands if ilha(c)] or [c for c, n in self.ref.items() if ilha(c) and _chave_nome(n).startswith(k)]
        elif len(cands) > 1:
            cands = [c for c in cands if c[0] not in "34"]
        return cands[0] if len(cands) == 1 else None


def ler_divida(linhas: list[str], municipios: Municipios) -> dict[str, dict]:
    """{código: {limite, total, relevante}} de um PDF da dívida total (colunas 1, 2 e 5)."""
    res = {}
    for l in linhas:
        partes = [x for x in re.split(r"\s{2,}", l.strip()) if x]
        if len(partes) < 7:
            continue
        nums = [_num(x) for x in partes[2:7]]
        # Limite a zero: a câmara não entregou as contas desse ano («**» na lista) e não é uma dívida de 0 €
        if any(n is None for n in nums) or not nums[0]:
            continue
        c = municipios.codigo(partes[1], partes[0])
        if c:
            res[c] = {"limite": nums[0], "total": nums[1], "relevante": nums[4]}
    return res


def ler_pmp(linhas: list[str], municipios: Municipios) -> dict:
    """{datas: [AAAA-MM-DD × 5], limiar, universo, valores: {código: [dias|None × 5]}} de uma lista do PMP."""
    datas: list[str] = []
    valores: dict[str, list[int | None]] = {}
    limiar = universo = None
    for l in linhas:
        if not datas:
            d = re.findall(r"(\d{2})/(\d{2})/(\d{4})", l)
            if len(d) >= 4:
                datas = [f"{a}-{m}-{dd}" for dd, m, a in d]
        m = re.search(r"SUPERIOR A (\d+) DIAS", l, re.I)
        if m:
            limiar = int(m.group(1))
        m = re.search(r"Universo[^:]*:\s*(\d+)\s+munic", l, re.I)
        if m:
            universo = int(m.group(1))
        partes = [x for x in re.split(r"\s{2,}", l.strip()) if x]
        if len(partes) < 3 or not re.fullmatch(r"[A-ZÁÉÍÓÚÂÊÔÃÕÇÀ' .()\-]+", partes[0]):
            continue
        if not all(re.fullmatch(r"-?\d+|-|n\.?\s?d\.?|s/?i\.?", x, re.I) for x in partes[1:]):
            continue
        c = municipios.codigo(partes[0])
        if c:
            valores[c] = [int(x) if re.fullmatch(r"-?\d+", x) else None for x in partes[1:]]
    return {"datas": datas, "limiar": limiar, "universo": universo, "valores": valores}


def ligacoes(pagina: str) -> list[tuple[str, str]]:
    """(texto, endereço) das ligações para ficheiros numa página do Portal Autárquico."""
    res = []
    for m in re.finditer(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', pagina, flags=re.S):
        u = html.unescape(m.group(1))
        if "/ficheiros/" not in u:
            continue
        t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", m.group(2)))).strip()
        res.append((t, BASE + u if u.startswith("/") else u))
    return res


def juntar_pmp(serie: dict, lista: dict) -> dict:
    """A série trimestral de cada município com uma lista anual nova (os valores da lista nova valem)."""
    por_data: dict[str, dict[str, int]] = {}
    for k, d in enumerate(serie.get("datas") or []):
        for c, vs in (serie.get("municipios") or {}).items():
            if k < len(vs) and vs[k] is not None:
                por_data.setdefault(d, {})[c] = vs[k]
    for c, vs in lista["valores"].items():
        for d, v in zip(lista["datas"], vs):
            if v is not None:
                por_data.setdefault(d, {})[c] = v
    datas = sorted(por_data)
    cods = sorted({c for v in por_data.values() for c in v})
    return {"datas": datas, "municipios": {c: [por_data[d].get(c) for d in datas] for c in cods}}


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=300)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    lidos: dict[str, str] = {} if forcar else dict(antigo.get("recursos") or {})
    divida: dict[str, dict] = {} if forcar else {k: v for k, v in (antigo.get("divida_anos") or {}).items()}
    pmp: dict = {} if forcar else dict(antigo.get("pmp") or {})
    trimestrais: dict[str, dict] = {} if forcar else dict(antigo.get("pmp_trimestrais") or {})
    municipios = Municipios()
    mudou = False

    for texto, url in ligacoes(cliente.obter(PAGINA_DIVIDA).texto):
        m = re.fullmatch(r"Evolução endividamento total (\d{4})", texto)
        if not m or lidos.get(f"divida-{m.group(1)}") == url:
            continue
        valores = ler_divida(_texto_pdf(cliente.obter(url, tamanho_maximo=TAMANHO).conteudo), municipios)
        if len(valores) < 250:
            print(f"Finanças locais: dívida de {m.group(1)} com só {len(valores)} municípios; fica de fora.")
            continue
        divida[m.group(1)] = valores
        lidos[f"divida-{m.group(1)}"] = url
        mudou = True

    for texto, url in ligacoes(cliente.obter(PAGINA_PMP).texto):
        anual = re.fullmatch(r"(\d{4})", texto)
        trim = re.fullmatch(r"([1-4])T(\d{4})", texto)
        if not anual and not trim:
            continue
        if url in lidos.values():
            continue
        lista = ler_pmp(_texto_pdf(cliente.obter(url, tamanho_maximo=TAMANHO).conteudo), municipios)
        if len(lista["datas"]) < 4:
            continue
        if anual and len(lista["valores"]) >= 250:
            pmp = juntar_pmp(pmp, lista)
            lidos[f"pmp-{texto}"] = url
            mudou = True
        elif trim and lista["limiar"]:
            chave = f"{trim.group(2)}-{trim.group(1)}-{lista['limiar']}"
            trimestrais[chave] = {**lista, "trimestre": f"{trim.group(2)}-T{trim.group(1)}"}
            lidos[f"pmp-{chave}"] = url
            mudou = True

    if not mudou and antigo:
        print("Finanças locais: sem alterações.")
        return False
    if not divida or not pmp.get("datas"):
        raise ValueError("finanças locais: sem dívida ou sem prazo médio de pagamentos")
    # A lista trimestral mais recente, com o limiar mais baixo publicado nesse trimestre
    recente = None
    if trimestrais:
        ultimo = max(v["trimestre"] for v in trimestrais.values())
        recente = min((v for v in trimestrais.values() if v["trimestre"] == ultimo), key=lambda v: v["limiar"])
    anos = sorted(divida)
    _gravar(SAIDA, {
        "divida_anos": {a: divida[a] for a in anos},
        "pmp": pmp,
        "pmp_recente": recente,
        "pmp_trimestrais": trimestrais,
        "recursos": lidos,
        "fonte": "Direção-Geral das Autarquias Locais, Portal Autárquico",
        "url_divida": PAGINA_DIVIDA,
        "url_pmp": PAGINA_PMP,
        "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    print(f"Finanças locais: dívida {anos[0]}–{anos[-1]}, PMP até {pmp['datas'][-1]}.")
    return True
