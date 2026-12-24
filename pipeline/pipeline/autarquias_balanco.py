"""Mais das contas das câmaras municipais, da DGAL (Portal Autárquico):

- Balanço e demonstração dos resultados (SNC-AP, desde 2020), de cada município e ano, com todas as linhas publicadas:
  o ativo, o património líquido, o passivo e os rendimentos e gastos. Leem-se do ODS que acompanha cada Excel (o balanço
  tem duas folhas: ativo; património líquido e passivo).
- Transferências do Orçamento do Estado do ano corrente (Mapa 12 da Lei do Orçamento), que a DGAL publica em PDF: Fundo de
  Equilíbrio Financeiro, Fundo Social Municipal, participação no IRS e no IVA e o excedente do artigo 35.º.

Conferências: o ativo tem de ser igual ao património líquido mais o passivo e a linha do resultado líquido tem de ser a
mesma nos dois mapas (as exceções são ditas na saída, e os valores ficam como a DGAL os publica); no Mapa 12, a soma dos
municípios tem de dar o total da Lei do Orçamento que está na página, quando lá está.

Os ficheiros só se descarregam de novo quando o endereço muda.

Saída: data/autarquias/balanco.json e transferencias_oe.json.
"""

from __future__ import annotations

import html
import json
import re
import zipfile
from datetime import datetime, timezone

from .autarquias_dgal import PAGINA_CONTAS, PASTA, PRIMEIRO_ANO_CONTAS, TAMANHO
from .contas_historico import _numero, folhas_ods
from .financas_locais import BASE, Municipios, _texto_pdf, ligacoes
from .rede import Cliente

SAIDA_BALANCO = PASTA / "balanco.json"
SAIDA_OE = PASTA / "transferencias_oe.json"
PAGINA_OE = BASE + "/pt-PT/financas-locais/transferencias/municipios/"
CODIGO = re.compile(r"(?:B|AT|PL|P|DRX?)\d+(?:P1)?")

# As colunas do Mapa 12, pela ordem em que aparecem (o total do ano; a seguir vêm os duodécimos)
FUNDOS_OE = ["fef_corrente", "fef_capital", "fsm", "irs", "excedente_corrente", "excedente_capital", "iva"]


# ---------------------------------------------------------------- balanço e resultados

def ler_mapa(conteudo: bytes, municipios: Municipios) -> tuple[dict[str, str], dict[str, dict[str, int]]]:
    """({código da linha: nome}, {município: {código: valor em euros}}) de um balanço ou de uma demonstração de resultados."""
    nomes: dict[str, str] = {}
    res: dict[str, dict[str, int]] = {}
    for folha in folhas_ods(conteudo):
        k = next((i for i, l in enumerate(folha) if sum(1 for x in l if x and CODIGO.fullmatch(str(x).strip())) > 8), None)
        if k is None:
            continue
        cods = {j: str(x).strip() for j, x in enumerate(folha[k]) if x and CODIGO.fullmatch(str(x).strip())}
        for j, c in cods.items():
            nomes[c] = re.sub(r"\s+", " ", str((folha[k - 1][j] if k and j < len(folha[k - 1]) else None) or c)).strip()
        lidos = 0
        for l in folha[k + 1:]:
            n = next((i for i, x in enumerate(l[:8]) if x and re.fullmatch(r"\d{9}", str(x).strip().split(".")[0])), None)
            if n is None:
                continue
            c = municipios.codigo(next((str(x).strip() for x in reversed(l[:n]) if x and str(x).strip()), ""))
            if not c:
                continue
            lidos += 1
            alvo = res.setdefault(c, {})
            for j, cod in cods.items():
                v = _numero(l[j]) if j < len(l) else None
                if v and round(v):
                    alvo[cod] = round(v)
        if lidos < 290:
            raise ValueError(f"balanço ou resultados: folha com só {lidos} municípios")
    if not res:
        raise ValueError("balanço ou resultados: nenhuma folha com códigos")
    return nomes, res


def ligacoes_balanco(pagina: str) -> dict[int, dict[str, list[str]]]:
    """{ano: {"balanco": [endereços], "resultados": [endereços]}}, do Excel e do ODS de cada mapa."""
    res: dict[int, dict[str, list[str]]] = {}
    blocos = re.split(r"Contas? de [Gg]er[êe]ncia (\d{4})", html.unescape(pagina))
    for k in range(1, len(blocos) - 1, 2):
        ano = int(blocos[k])
        if ano < PRIMEIRO_ANO_CONTAS:
            continue
        for texto, url in ligacoes(blocos[k + 1]):
            tipo = "balanco" if texto.strip().lower().startswith("balan") else "resultados" if "Resultados" in texto else None
            if tipo:
                res.setdefault(ano, {}).setdefault(tipo, []).append(url)
    return {a: v for a, v in res.items() if len(v) == 2}


def conferir(ano: int, valores: dict[str, dict[str, int]]) -> list[str]:
    avisos = []
    for c, v in sorted(valores.items()):
        if abs(v.get("AT1", 0) - v.get("PL1P1", 0)) > 5:
            avisos.append(f"{ano} {c}: ativo {v.get('AT1', 0)} e património mais passivo {v.get('PL1P1', 0)}")
        if abs(v.get("B33", 0) - v.get("DRX04", 0)) > 5:
            avisos.append(f"{ano} {c}: resultado líquido {v.get('B33', 0)} no balanço e {v.get('DRX04', 0)} nos resultados")
    return avisos


def _atualizar_balanco(cliente: Cliente, municipios: Municipios, forcar: bool, agora: str) -> bool:
    antigo = json.loads(SAIDA_BALANCO.read_text(encoding="utf-8")) if SAIDA_BALANCO.exists() and not forcar else {}
    recursos = dict(antigo.get("recursos") or {})
    nomes = dict(antigo.get("nomes") or {})
    por_ano: dict[str, dict[str, dict[str, int]]] = {}
    for c, linhas in (antigo.get("camaras") or {}).items():
        for cod, vs in linhas.items():
            for a, v in zip(antigo["anos"], vs):
                if v is not None:
                    por_ano.setdefault(a, {}).setdefault(c, {})[cod] = v
    novos = False
    for ano, urls in sorted(ligacoes_balanco(cliente.obter(PAGINA_CONTAS).texto).items()):
        if recursos.get(str(ano)) == urls:
            continue
        juntos: dict[str, dict[str, int]] = {}
        for tipo in ("balanco", "resultados"):
            for url in urls[tipo]:
                try:
                    ns, vs = ler_mapa(cliente.obter(url, tamanho_maximo=TAMANHO).conteudo or b"", municipios)
                except (KeyError, zipfile.BadZipFile):
                    continue  # o Excel: o mesmo mapa vem a seguir em ODS
                nomes.update(ns)
                for c, v in vs.items():
                    juntos.setdefault(c, {}).update(v)
                break
            else:
                raise ValueError(f"{ano}: sem ODS de {tipo}")
        for a in conferir(ano, juntos):
            print(f"  DGAL (balanço): {a}")
        por_ano[str(ano)] = juntos
        recursos[str(ano)] = urls
        novos = True
    if not novos:
        return False
    anos = sorted(por_ano)
    camaras: dict[str, dict[str, list[int | None]]] = {}
    for i, a in enumerate(anos):
        for c, v in por_ano[a].items():
            for cod, x in v.items():
                camaras.setdefault(c, {}).setdefault(cod, [None] * len(anos))[i] = x
    ordem = list(nomes)
    SAIDA_BALANCO.write_text(json.dumps({
        "anos": anos, "nomes": nomes,
        "camaras": {c: {k: v[k] for k in ordem if k in v} for c, v in sorted(camaras.items())},
        "recursos": recursos, "url": PAGINA_CONTAS, "fonte": "DGAL", "atualizado": agora,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"DGAL: balanço e resultados {anos[0]}–{anos[-1]}, {len(camaras)} câmaras.")
    return True


# ---------------------------------------------------------------- Orçamento do Estado (Mapa 12)

def ler_mapa12(linhas: list[str], municipios: Municipios) -> dict[str, list[int]]:
    """{município: [valor do ano em cada fundo]} das linhas de texto do PDF."""
    res: dict[str, list[int]] = {}
    for l in linhas:
        m = re.match(r"\s*([A-ZÀ-Ü][A-ZÀ-Ü'’\-().\s]+?)\s{2,}(\d.*)$", l)
        if not m:
            continue
        valores = [int(re.sub(r"[ .]", "", x)) for x in re.findall(r"(\d{1,3}(?:[ .]\d{3})*),\d{2}", m.group(2))]
        c = municipios.codigo(m.group(1).strip())
        if c and len(valores) >= len(FUNDOS_OE):
            res[c] = valores[: len(FUNDOS_OE)]
    return dict(sorted(res.items()))


def totais_pagina(pagina: str) -> dict[str, int]:
    """Os montantes globais que a página cita da Lei do Orçamento: {"fef": …, "fsm": …, "irs": …, "iva": …}."""
    t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", pagina)))
    padroes = {
        "fef": r"Fundo de Equil[íi]brio Financeiro: € ?([\d ]+\d)",
        "fsm": r"Fundo Social Municipal: € ?([\d ]+\d)",
        "irs": r"participa[çc][ãa]o vari[áa]vel no IRS: € ?([\d ]+\d)",
        "iva": r"7,5 ?% na receita do IVA: € ?([\d ]+\d)",
    }
    return {k: int(m.group(1).replace(" ", "")) for k, p in padroes.items() if (m := re.search(p, t))}


def _atualizar_oe(cliente: Cliente, municipios: Municipios, forcar: bool, agora: str) -> bool:
    antigo = json.loads(SAIDA_OE.read_text(encoding="utf-8")) if SAIDA_OE.exists() and not forcar else {}
    pagina = cliente.obter(PAGINA_OE).texto
    anos = dict(antigo.get("anos") or {})
    recursos = dict(antigo.get("recursos") or {})
    totais = dict(antigo.get("totais") or {})
    novos = False
    for texto, url in ligacoes(pagina):
        m = re.search(r"Mapa 12 .*?(20\d{2})", texto)
        if not m or recursos.get(m.group(1)) == url:
            continue
        ano = m.group(1)
        linhas = _texto_pdf(cliente.obter(url, tamanho_maximo=TAMANHO).conteudo or b"")
        if not any(f"OE/{ano}" in l for l in linhas):
            raise ValueError(f"o Mapa 12 não diz que é do OE de {ano}")
        v = ler_mapa12(linhas, municipios)
        if len(v) != len(municipios.ref):
            raise ValueError(f"Mapa 12 de {ano}: {len(v)} municípios de {len(municipios.ref)}")
        soma = [sum(x[i] for x in v.values()) for i in range(len(FUNDOS_OE))]
        lei = totais_pagina(pagina)
        # (na lei, o Fundo de Equilíbrio Financeiro inclui o excedente do artigo 35.º)
        lido = {"fef": soma[0] + soma[1] + soma[4] + soma[5], "fsm": soma[2], "irs": soma[3], "iva": soma[6]}
        for k, t in lei.items():
            if abs(lido[k] - t) > 400:  # cada município vem arredondado ao euro
                raise ValueError(f"Mapa 12 de {ano}: {k} soma {lido[k]} e a lei diz {t}")
        anos[ano] = v
        totais[ano] = dict(zip(FUNDOS_OE, soma))
        recursos[ano] = url
        novos = True
        print(f"DGAL: transferências do Orçamento do Estado de {ano}, {sum(soma) / 1e6:.0f} M€ para {len(v)} municípios.")
    if not novos:
        return False
    SAIDA_OE.write_text(json.dumps({
        "fundos": FUNDOS_OE, "anos": dict(sorted(anos.items())), "totais": totais, "recursos": recursos,
        "url": PAGINA_OE, "fonte": "DGAL", "atualizado": agora,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    cliente = cliente or Cliente(tempo_limite=300)
    municipios = Municipios()
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    mudou = False
    for nome, parte in (("balanço e resultados", _atualizar_balanco), ("Orçamento do Estado", _atualizar_oe)):
        try:
            mudou = parte(cliente, municipios, forcar, agora) or mudou
        except Exception as e:  # noqa: BLE001 - cada parte é independente
            print(f"DGAL ({nome}): não foi possível atualizar ({str(e)[:200]}).")
    if not mudou:
        print("DGAL (balanço, resultados e Orçamento do Estado): sem alterações.")
    return mudou
