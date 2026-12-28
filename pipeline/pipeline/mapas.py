"""Valores por concelho ou por região NUTS, para as secções «Por concelho» e «Por região».

O INE publica muitos indicadores com o detalhe de cada concelho (NUTS 2024 ou 2013, com os
municípios) ou só por região NUTS III ou NUTS II. O campo `mapa` de cada série diz qual o
indicador e o nível; os valores entram tal como publicados (nada se soma nem se calcula).

    concelho   código do município (DICO, os últimos quatro algarismos do código do INE)
    nuts3      código da sub-região NUTS III (três carateres, ex.: "11A")
    nuts2      código da região NUTS II (dois carateres, ex.: "1D")

As NUTS mudaram em 2024 (ex.: a Área Metropolitana de Lisboa deu lugar à Grande Lisboa e à
Península de Setúbal): a versão de cada indicador sai dos próprios códigos e o site usa o mapa
dessa versão. Com `continente: true` ficam só as regiões do continente.

Nos mapas por concelho, `anteriores` lista versões anteriores do mesmo indicador (outra versão
das NUTS, mesmos municípios): a versão atual vale nos períodos que tem e das anteriores só entram
os que lhe faltam. Só se juntam versões que coincidem nos anos em comum.

Grava data/mapas/<id da série>.json com os últimos `anos` períodos (por omissão, os de
PERIODOS_POR_FREQUENCIA: 30 anos, 40 trimestres ou 36 meses).
"""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

from .adapters import Contexto, obter_adaptador
from .armazenamento import escrever_json
from .modelos import PERIODOS_POR_FREQUENCIA, Definicao
from .periodos import normalizar
from .rede import Cliente

# Quantas áreas tem cada nível (com as regiões autónomas), para saber se um período está completo
ESPERADOS = {
    ("concelho", None): 308, ("nuts3", "2024"): 26, ("nuts3", "2013"): 25,
    ("nuts2", "2024"): 9, ("nuts2", "2013"): 7,
}
# Os códigos das regiões de cada versão das NUTS que o site sabe desenhar (web/lib/mapaNuts.ts, com as
# regiões autónomas). Um indicador com outros códigos (ex.: as NUTS de 2002) não tem mapa por região.
NUTS_VALIDOS = {
    ("nuts3", "2013"): {"111", "112", "119", "11A", "11B", "11C", "11D", "11E", "150", "16B", "16D", "16E", "16F", "16G",
                        "16H", "16I", "16J", "170", "181", "184", "185", "186", "187", "200", "300"},
    ("nuts3", "2024"): {"111", "112", "119", "11A", "11B", "11C", "11D", "11E", "150", "191", "192", "193", "194", "195",
                        "196", "1A0", "1B0", "1C1", "1C2", "1C3", "1C4", "1D1", "1D2", "1D3", "200", "300"},
    ("nuts2", "2013"): {"11", "15", "16", "17", "18", "20", "30"},
    ("nuts2", "2024"): {"11", "15", "19", "1A", "1B", "1C", "1D", "20", "30"},
}
NUTS2013 = ("16", "17", "18")
NUTS2024 = ("19", "1A", "1B", "1C", "1D")


def codigo(geocod: str, nivel: str) -> str | None:
    if nivel == "concelho":
        # NUTS com o município (7 carateres) ou só o código do município (4 algarismos)
        c = geocod[-4:]
        if len(geocod) not in (4, 7) or not c.isdigit():
            return None
        # «0000» e «9999» são residência ignorada e estrangeiro: não são concelhos e não contam para a posição
        return c if "01" <= c[:2] <= "18" or c[:2] in ("31", "32") or "41" <= c[:2] <= "49" else None
    if nivel == "nuts3":
        return geocod if len(geocod) == 3 else None
    return geocod if len(geocod) == 2 and geocod != "PT" else None


def regiao_autonoma(cod: str, nivel: str) -> bool:
    if nivel == "concelho":
        return cod[:2] in ("31", "32") or "41" <= cod[:2] <= "49"
    return cod[0] in ("2", "3")


def versao(codigos: set[str], nivel: str) -> str | None:
    if nivel == "concelho":
        return None
    if any(c[:2] in NUTS2024 for c in codigos):
        return "2024"
    if any(c[:2] in NUTS2013 for c in codigos):
        return "2013"
    return None


def por_area(d: Definicao, cliente: Cliente, pasta_catalogo: Path) -> dict | None:
    cfg = d.mapa
    if cfg is None:
        return None
    if cfg.anteriores and cfg.nivel != "concelho":
        raise ValueError(f"{d.id}: versões anteriores só em mapas por concelho")
    versoes = [(cfg.varcd, dict(cfg.dimensoes))] + [(v.varcd, dict(v.dimensoes)) for v in cfg.anteriores]
    tabelas = [obter_adaptador("ine")(cliente, {"varcd": v, "dimensoes": dims}, Contexto(pasta_catalogo=pasta_catalogo))
               for v, dims in versoes]
    freq = cfg.frequencia or d.frequencia
    if freq not in ("anual", "letivo", "trimestral", "mensal", "semestral"):
        freq = "anual"
    geo_total = "1" if cfg.continente else "PT"
    lidas = [_ler(t, cfg, freq, geo_total) for t in tabelas]
    todos = {a for v_, _ in lidas for areas in v_.values() for a in areas}
    ver = versao(todos, cfg.nivel)
    if cfg.nivel != "concelho" and ver is None:
        return None
    esperados = ESPERADOS[(cfg.nivel, ver)]
    if cfg.continente:
        esperados -= 30 if cfg.nivel == "concelho" else 2
    valores: dict[str, dict[str, float]] = {}
    total: dict[str, float] = {}
    for v_, t_ in lidas:   # a versão atual primeiro: das anteriores só os períodos que faltam
        for p, areas in v_.items():
            if p not in valores and len(areas) >= cfg.cobertura * esperados:
                valores[p] = areas
                if p in t_:
                    total[p] = t_[p]
    limite = cfg.anos or PERIODOS_POR_FREQUENCIA.get(freq, 30)
    periodos = sorted(valores)[-limite:]
    if not periodos:
        return None
    return _resultado(d, cfg, ver, freq, periodos, valores, total)


def regioes_de_concelhos(d: Definicao, cliente: Cliente, pasta_catalogo: Path) -> dict | None:
    """Nos mapas por concelho, as regiões NUTS III (ou, sem elas, NUTS II) que o INE publica no mesmo
    indicador, para a secção Regiões. Só a versão atual (as NUTS mudam entre versões)."""
    cfg = d.mapa
    if cfg is None or cfg.nivel != "concelho" or cfg.continente:
        return None
    tabela = obter_adaptador("ine")(cliente, {"varcd": cfg.varcd, "dimensoes": dict(cfg.dimensoes)}, Contexto(pasta_catalogo=pasta_catalogo))
    freq = cfg.frequencia or d.frequencia
    if freq not in ("anual", "letivo", "trimestral", "mensal", "semestral"):
        freq = "anual"
    for nivel in ("nuts3", "nuts2"):
        regiao = cfg.model_copy(update={"nivel": nivel, "anteriores": []})
        valores, total = _ler(tabela, regiao, freq, "PT")
        ver = versao({a for areas in valores.values() for a in areas}, nivel)
        if ver is None:
            continue
        esperados = ESPERADOS[(nivel, ver)]
        validos = NUTS_VALIDOS[(nivel, ver)]
        completos = {p: a for p, a in valores.items() if set(a) <= validos and len(a) >= cfg.cobertura * esperados}
        periodos = sorted(completos)[-(cfg.anos or PERIODOS_POR_FREQUENCIA.get(freq, 30)):]
        if periodos:
            r = _resultado(d, regiao, ver, freq, periodos, completos, total)
            return {**r, "id": f"{d.id}.regioes"}
    return None


def datas_do_catalogo(pasta_catalogo: Path) -> dict[str, str]:
    """Data da última atualização de cada indicador no catálogo do INE (catalogo/ine-indicadores.json)."""
    try:
        c = json.loads((pasta_catalogo / "ine-indicadores.json").read_text(encoding="utf-8"))
        return {str(i[0]): str(i[6]) for i in c["indicadores"]}
    except (OSError, ValueError, KeyError, IndexError):
        return {}


def desatualizado(destino: Path, varcd: str, datas: dict[str, str]) -> bool:
    """O INE atualizou o indicador (data do catálogo) depois da leitura gravada no ficheiro."""
    try:
        gravado = json.loads(destino.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return True
    data = datas.get(varcd, "")
    return bool(data) and data > str(gravado.get("atualizado_catalogo", ""))


def _ler(tabela, cfg, freq, geo_total):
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
        cod = codigo(geo, cfg.nivel)
        if cod is None or (cfg.continente and regiao_autonoma(cod, cfg.nivel)):
            continue
        valores[periodo][cod] = v
    return valores, total


def _resultado(d, cfg, ver, freq, periodos, valores, total):
    return {
        "id": d.id,
        "nivel": cfg.nivel,
        "nome": cfg.nome,
        "versao": ver,
        "ambito": "continente" if cfg.continente else "pais",
        "frequencia": freq,
        "unidade": cfg.unidade or d.unidade,
        "casas": cfg.casas if cfg.casas is not None else d.casas,
        "fonte": cfg.citacao,
        "url": f"https://www.ine.pt/xurl/indx/{cfg.varcd}/PT",
        "periodos": periodos,
        "valores": {p: dict(sorted(valores[p].items())) for p in periodos},
        "total": {p: total[p] for p in periodos if p in total},
    }


def atualizar(definicoes: list[Definicao], ids: set[str], pasta_dados: Path, pasta_catalogo: Path, cliente: Cliente) -> list[str]:
    """Refaz os ficheiros das séries em `ids` (as verificadas nesta execução), das que ainda não têm
    ficheiro e das que o INE atualizou depois da última leitura (pela data do catálogo do INE: o
    indicador por concelho pode sair noutro dia que o valor nacional). Uma falha não para a
    execução: fica o ficheiro anterior."""
    alterados = []
    pasta = pasta_dados / "mapas"
    datas = datas_do_catalogo(pasta_catalogo)
    for d in definicoes:
        # Só as páginas (as variantes de uma página herdam o campo, mas o mapa é o da página)
        if d.mapa is None or not d.slug:
            continue
        destino = pasta / f"{d.id}.json"
        destino_regioes = pasta / f"{d.id}.regioes.json"
        com_regioes = d.mapa.nivel == "concelho" and not d.mapa.continente
        if (d.id not in ids and destino.exists() and not desatualizado(destino, d.mapa.varcd, datas)
                and (not com_regioes or destino_regioes.exists())):
            continue
        marca = {"atualizado_catalogo": datas.get(d.mapa.varcd, "")}
        try:
            dados = por_area(d, cliente, pasta_catalogo)
        except Exception:  # noqa: BLE001 - os mapas são um extra: nunca param a recolha
            continue
        if dados is None:
            continue
        pasta.mkdir(parents=True, exist_ok=True)
        if escrever_json(destino, {**dados, **marca}):
            alterados.append(f"data/mapas/{d.id}.json")
        if com_regioes:
            try:
                regioes = regioes_de_concelhos(d, cliente, pasta_catalogo)
            except Exception:  # noqa: BLE001
                regioes = None
            if regioes and escrever_json(destino_regioes, {**regioes, **marca}):
                alterados.append(f"data/mapas/{d.id}.regioes.json")
    return alterados