"""Quem passou pelos Governos desde 2015 (do XXI Governo Constitucional em diante), a partir do Portal do Governo.

O portal guarda, para cada um destes Governos, uma página por cargo, com quem o ocupou e as datas; as dos Governos anteriores estão num
arquivo à parte. A leitura das páginas é a de governo.py. Um Governo que já acabou lê-se uma só vez. Guardam-se factos (nome, cargo, datas,
sexo) e a ligação à página do cargo.
Saída: data/parlamento/governos.json.
"""

from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from .governo import BASE, SITEMAP, TAMANHO_PAGINA, TAMANHO_SITEMAP, _dados_da_pagina, _data, _sexo, _valor, membros_da_pagina, paginas_do_governo
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "parlamento" / "governos.json"
PRIMEIRO = 21
# Erros do portal, corrigidos com outra fonte oficial: (governo, nome, cargo) → o que muda
CORRECOES: dict[tuple[str, str, str], dict[str, str]] = {
    # Decreto do Presidente da República n.º 88/2021, de 4 de dezembro (o portal diz 2019)
    ("gc22", "Eduardo Cabrita", "Ministro da Administração Interna"): {"fim": "2021-12-04"},
}
# Secretárias de Estado que o portal tem como homens
MULHERES = frozenset({"Ana Paula Zacarias", "Célia Ramos", "Isabel Botelho Leal"})
# Cargos que faltam no portal
EM_FALTA: dict[str, list[dict]] = {
    # portugal.gov.pt/gc21/comunicacao/noticias/novo-ministro-do-ambiente-e-da-transicao-energetica: ministro do Ambiente desde a posse do Governo
    "gc21": [{"nome": "João Pedro Matos Fernandes", "sexo": "M", "tipo": "ministro", "cargo": "Ministro do Ambiente", "area": "ambiente", "inicio": "2015-11-26", "fim": "2018-10-15",
              "url": f"{BASE}/pt/gc21/comunicacao/noticias/novo-ministro-do-ambiente-e-da-transicao-energetica"}],
}


def limpar_cargo(cargo: str, sexo: str | None) -> str:
    """Tira as repetições do portal («Ministro Ministro Adjunto»), completa os adjuntos e concorda o cargo com a pessoa."""
    c = re.sub(r"\s+", " ", cargo).strip()
    c = re.sub(r"^Ministr[oa](?: Adjunt[oa])? (?=Ministr[oa]\b)", "", c)
    c = re.sub(r"^(Secretári[oa] de Estado) (?=e d)", r"\1 Adjunto ", c)
    c = c.replace("Primeiro Ministro", "Primeiro-Ministro")
    c = re.sub(r"\bpara (?=Cidadania|Integração|Transição)", "para a ", c).replace("da Cidadania e a Igualdade", "para a Cidadania e a Igualdade")
    if sexo in ("F", "M"):
        o = "a" if sexo == "F" else "o"
        c = re.sub(r"^Secretári[oa]", f"Secretári{o}", c)
        c = re.sub(r"^Ministr[oa]", f"Ministr{o}", c)
        c = re.sub(r"^((?:Secretári[oa] de Estado|Ministr[oa]) )Adjunt[oa]\b", rf"\1Adjunt{o}", c)
    return c


def juntar(membros: list[dict]) -> list[dict]:
    """Junta períodos seguidos (até três dias de intervalo) da mesma pessoa no mesmo cargo."""
    fora: list[dict] = []
    for m in sorted(membros, key=lambda m: (m["nome"], m["cargo"], m["inicio"])):
        a = fora[-1] if fora else None
        if a and (a["nome"], a["cargo"]) == (m["nome"], m["cargo"]) and a["fim"] and date.fromisoformat(m["inicio"]) - date.fromisoformat(a["fim"]) <= timedelta(days=3):
            a["fim"] = m["fim"]
        else:
            fora.append(dict(m))
    return sorted(fora, key=lambda m: ({"pm": 0, "ministro": 1, "se": 2}[m["tipo"]], m["area"], m["inicio"], m["cargo"]))


def primeiro_ministro(dados: dict) -> tuple[str, str | None]:
    """O nome e o sexo de quem chefia o Governo, da página do primeiro-ministro."""
    oficial = _valor(dados, "props", "pageProps", "layoutData", "sitecore", "route", "fields", "Official") or {}
    nome = _valor(oficial, "fields", "FullName", "value")
    if not nome:
        # No Governo em funções o portal mostra outra página, com o nome no bloco de pesquisa: lê-se como em governo.py
        if m := membros_da_pagina(dados, "pm", "primeiro-ministro", ""):
            return m[0]["nome"], m[0]["sexo"]
        raise ValueError("Governos: a página do primeiro-ministro não tem o nome")
    return nome.strip(), _sexo(oficial)


def ler_governo(sitemap: str, gc: str, obter) -> dict:
    membros, ctx = [], {}
    for tipo, area, caminho in paginas_do_governo(sitemap, gc):
        dados = _dados_da_pagina(obter(f"{BASE}/pt/{caminho}"))
        ctx = dados["props"]["pageProps"]["layoutData"]["sitecore"]["context"].get("governmentContext") or ctx
        if tipo == "pm":
            nome, sexo = primeiro_ministro(dados)
            membros.append({"nome": nome, "sexo": sexo, "tipo": "pm", "cargo": "Primeira-Ministra" if sexo == "F" else "Primeiro-Ministro", "area": "primeiro-ministro",
                            "inicio": _data(ctx.get("startDate")), "fim": _data(ctx.get("endDate")), "url": f"{BASE}/pt/{caminho}"})
            continue
        for m in membros_da_pagina(dados, tipo, area, caminho):
            sexo = "F" if m["nome"] in MULHERES else m["sexo"]
            membros.append({"nome": m["nome"], "sexo": sexo, "tipo": tipo, "cargo": limpar_cargo(m["cargo"], sexo), "area": area, "inicio": m["inicio"], "fim": m["fim"], "url": m["url"]})
    inicio, fim = _data(ctx.get("startDate")), _data(ctx.get("endDate"))
    return montar(gc, ctx.get("governmentName") or gc.upper(), inicio, fim, membros)


def montar(gc: str, nome: str, inicio: str | None, fim: str | None, membros: list[dict]) -> dict:
    membros = [{**m, **CORRECOES.get((gc, m["nome"], m["cargo"]), {})} for m in membros] + EM_FALTA.get(gc, [])
    membros = juntar(membros)
    if not inicio or sum(m["tipo"] == "pm" for m in membros) != 1 or sum(m["tipo"] == "ministro" for m in membros) < 10 or sum(m["tipo"] == "se" for m in membros) < 20:
        raise ValueError(f"Governos: composição inesperada do {nome} ({len(membros)} cargos)")
    for m in membros:
        if not m["inicio"] or m["inicio"] < inicio or (fim and (not m["fim"] or m["fim"] > fim)) or (m["fim"] and m["fim"] < m["inicio"]):
            raise ValueError(f"Governos: datas estranhas em {m['nome']}, {m['cargo']} ({nome})")
    return {"codigo": gc, "nome": nome, "inicio": inicio, "fim": fim, "membros": membros}


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    agora = agora or datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text("utf-8")) if SAIDA.exists() else None
    if antes and not forcar and agora - datetime.fromisoformat(antes["atualizado"]) < timedelta(days=7):
        return False
    c = cliente or Cliente()
    sitemap = c.obter(SITEMAP, tamanho_maximo=TAMANHO_SITEMAP).texto
    feitos = {g["codigo"]: g for g in (antes or {}).get("governos", []) if g["fim"]}
    nums = sorted({int(n) for n in re.findall(r"<loc>https://portugal\.gov\.pt/gc(\d+)/area-de-governo/", sitemap)})
    governos = [feitos.get(f"gc{n}") or ler_governo(sitemap, f"gc{n}", lambda u: c.obter(u, tamanho_maximo=TAMANHO_PAGINA).texto) for n in nums if n >= PRIMEIRO]
    if antes and len(governos) < len(antes["governos"]):
        raise ValueError("Governos: o portal deixou de listar um dos Governos")
    SAIDA.write_text(json.dumps({"atualizado": agora.isoformat(timespec="seconds"), "governos": governos}, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    return True
