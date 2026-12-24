"""Valores por distrito (e pelas duas regiões autónomas), para a secção «Por distrito».

Dois métodos, escolhidos no catálogo (campo `distritos` de cada série):

    direto
        O INE publica o indicador por distrito (ex.: população residente, 0004163).
        Os valores entram tal como publicados.
    soma_concelhos
        O INE publica o indicador por concelho (NUTS 2024, com os municípios). Cada
        distrito é a soma dos seus concelhos: uma agregação exata, que só se faz com
        contagens (pessoas, incêndios, hectares, hectolitros) e que se confere com o total
        nacional publicado (diferença ≤ 0,5 %); um ano que não confira não entra.

O distrito de cada concelho vem do código do município (DICO, os últimos quatro algarismos
do código geográfico do INE): os dois primeiros são o distrito (01 Aveiro … 18 Viseu); os
concelhos da Madeira (31, 32) e dos Açores (41 a 49) juntam-se na sua região autónoma.

Com `continente: true` ficam só os 18 distritos do continente, conferidos com o total do
continente, para coincidir com o valor principal do indicador.

Na soma de concelhos, `anteriores` lista versões anteriores do mesmo indicador por concelho
(os códigos dos municípios não mudam): entram só os anos que a versão atual não tem, e cada um
confere com o total do país dessa versão.

Grava data/distritos/<id da série>.json com os últimos `anos` períodos (por omissão, os de
PERIODOS_POR_FREQUENCIA).
"""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

from .adapters import Contexto, obter_adaptador
from .armazenamento import escrever_json
from .mapas import datas_do_catalogo, desatualizado
from .modelos import PERIODOS_POR_FREQUENCIA, Definicao
from .periodos import normalizar
from .rede import Cliente

NOMES = {
    "01": "Aveiro", "02": "Beja", "03": "Braga", "04": "Bragança", "05": "Castelo Branco", "06": "Coimbra",
    "07": "Évora", "08": "Faro", "09": "Guarda", "10": "Leiria", "11": "Lisboa", "12": "Portalegre",
    "13": "Porto", "14": "Santarém", "15": "Setúbal", "16": "Viana do Castelo", "17": "Vila Real",
    "18": "Viseu", "20": "Região Autónoma dos Açores", "30": "Região Autónoma da Madeira",
}
# Códigos do INE para as regiões autónomas nos indicadores por distrito
REGIOES_DIRETO = {"2": "20", "3": "30"}
TOLERANCIA = 0.005


def distrito_do_concelho(geocod: str) -> str | None:
    """'1111601' (Arcos de Valdevez) → '16'; concelhos dos Açores → '20', da Madeira → '30'."""
    # O código tem a sub-região NUTS III (três carateres, ex.: "1A0") e o DICO (quatro algarismos).
    if len(geocod) != 7 or not geocod[-4:].isdigit():
        return None
    d = geocod[-4:-2]
    if d in ("31", "32"):
        return "30"
    if "41" <= d <= "49":
        return "20"
    return d if d in NOMES else None


def _ler(tabela, cfg, freq: str, nomes: dict, geo_total: str) -> tuple[dict, dict]:
    valores: dict[str, dict[str, float]] = defaultdict(dict)
    total: dict[str, float] = {}
    for l in tabela.linhas:
        if l.valor is None or l.estimativa:
            continue
        geo = str(l.dimensoes.get("geocod", ""))
        periodo = normalizar(l.periodo_bruto, freq)
        v = l.valor if cfg.escala == 1.0 else float(f"{l.valor * cfg.escala:.12g}")  # sem restos de vírgula flutuante
        if geo == geo_total:
            total[periodo] = v
            continue
        if cfg.metodo == "direto":
            cod = REGIOES_DIRETO.get(geo, geo)
            if cod in nomes:
                valores[periodo][cod] = v
        else:
            cod = distrito_do_concelho(geo)
            if cod in nomes:
                valores[periodo][cod] = valores[periodo].get(cod, 0.0) + v
    return valores, total


def _completo(cfg, nomes: dict, vals: dict, t: float | None) -> bool:
    """Todos os distritos e, na soma de concelhos, a soma igual ao total do país (ou do continente)."""
    if len(vals) != len(nomes):
        return False
    if cfg.metodo == "soma_concelhos":
        soma = sum(vals.values())
        if t is None or abs(soma - t) > max(1e-9, abs(t) * TOLERANCIA):
            return False
    return True


def por_distrito(d: Definicao, cliente: Cliente, pasta_catalogo: Path) -> dict | None:
    cfg = d.distritos
    if cfg is None:
        return None
    if cfg.anteriores and cfg.metodo != "soma_concelhos":
        raise ValueError(f"{d.id}: versões anteriores só com o método soma_concelhos")
    freq = cfg.frequencia or (d.frequencia if d.frequencia in ("anual", "letivo") else "anual")
    nomes = {c: n for c, n in NOMES.items() if not (cfg.continente and c in ("20", "30"))}
    geo_total = "1" if cfg.continente else "PT"
    valores: dict[str, dict[str, float]] = {}   # periodo -> distrito -> valor
    total: dict[str, float] = {}
    # A versão atual primeiro; das anteriores só se usam os anos que as mais recentes não têm
    for versao in [cfg, *cfg.anteriores]:
        params = {"varcd": versao.varcd, "dimensoes": dict(versao.dimensoes)}
        tabela = obter_adaptador("ine")(cliente, params, Contexto(pasta_catalogo=pasta_catalogo))
        vals, tot = _ler(tabela, cfg, freq, nomes, geo_total)
        for p in sorted(vals):
            if p in valores or not _completo(cfg, nomes, vals[p], tot.get(p)):
                continue
            valores[p] = vals[p]
            if p in tot:
                total[p] = tot[p]
    periodos = sorted(valores)
    periodos = periodos[-(cfg.anos or PERIODOS_POR_FREQUENCIA.get(freq, 30)):]
    if not periodos:
        return None
    return {
        "id": d.id,
        "metodo": cfg.metodo,
        "ambito": "continente" if cfg.continente else "pais",
        "frequencia": freq,
        "unidade": cfg.unidade or d.unidade,
        "casas": cfg.casas if cfg.casas is not None else d.casas,
        "fonte": cfg.citacao,
        "url": f"https://www.ine.pt/xurl/indx/{cfg.varcd}/PT",
        "periodos": periodos,
        "distritos": [
            {"codigo": c, "nome": n, "valores": {p: valores[p][c] for p in periodos}}
            for c, n in nomes.items()
        ],
        "total": {p: total[p] for p in periodos if p in total},
    }


def atualizar(definicoes: list[Definicao], ids: set[str], pasta_dados: Path, pasta_catalogo: Path, cliente: Cliente) -> list[str]:
    """Refaz os ficheiros por distrito das séries em `ids` (as verificadas nesta execução)
    e das que ainda não têm ficheiro ou que o INE atualizou depois da última leitura. Uma falha
    não para a execução: fica o ficheiro anterior."""
    alterados = []
    pasta = pasta_dados / "distritos"
    datas = datas_do_catalogo(pasta_catalogo)
    for d in definicoes:
        if d.distritos is None:
            continue
        destino = pasta / f"{d.id}.json"
        # Também quando o INE atualizou o indicador por concelho ou distrito (data do catálogo do INE)
        if d.id not in ids and destino.exists() and not desatualizado(destino, d.distritos.varcd, datas):
            continue
        try:
            dados = por_distrito(d, cliente, pasta_catalogo)
        except Exception:  # noqa: BLE001 - os distritos são um extra: nunca param a recolha
            continue
        if dados is None:
            continue
        pasta.mkdir(parents=True, exist_ok=True)
        if escrever_json(destino, {**dados, "atualizado_catalogo": datas.get(d.distritos.varcd, "")}):
            alterados.append(f"data/distritos/{d.id}.json")
    return alterados


def ler(pasta_dados: Path, serie_id: str) -> dict | None:
    f = pasta_dados / "distritos" / f"{serie_id}.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None
