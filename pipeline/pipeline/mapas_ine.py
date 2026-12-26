"""Valores por concelho, por distrito e por região de todos os indicadores do INE que o site mostra.

Para as secções Concelhos, Distritos e Regiões do site. As páginas próprias com valores por
território definidos no catálogo (catalogo/series.yaml) têm os ficheiros de mapas.py e distritos.py;
aqui entram todos os outros: os indicadores sem página própria, os de páginas que ainda não têm
território e os que são o mesmo indicador de um do Eurostat (ver territorioINE em
web/lib/catalogoIne.ts).

Que indicadores: os que o site publicado indica em /dados/ine-codigos.json: "territorio" (valores por
município ou por região NUTS) e "territorio_distritos" (publicados pelo INE por distrito).

Para cada um: os metadados (as categorias de cada dimensão) e, num pedido, os valores dos últimos
períodos (ULTIMOS) no país, nas regiões NUTS e, quando os há, nos municípios, com o total nas outras
dimensões (a escolha por omissão do site). Nada se estima: os valores entram tal como publicados, e
os que o INE assinala como estimativa ficam de fora. Grava:

    data/mapas/ine.<código>.json          o nível mais fino (concelho, NUTS III ou NUTS II), no
                                          formato de mapas.py; um período só entra com pelo menos
                                          90 % das áreas
    data/mapas/ine.<código>.regioes.json  nos indicadores por concelho, as regiões NUTS III (ou NUTS
                                          II) que o INE publica no mesmo indicador
    data/distritos/ine.<código>.json      os publicados pelo INE por distrito (método "direto"); e,
                                          nos indicadores anuais que são contagens (unidade N.º), a
                                          soma dos concelhos quando confere com o total do país
                                          (diferença ≤ 0,5 %), como o método soma_concelhos de
                                          distritos.py

Por ordem, até ao fim do tempo dado: os que ainda não têm ficheiro, os que o INE atualizou depois
(pela data do catálogo) e os de ficheiro mais antigo do que DIAS_ATE_RENOVAR.

    python -m pipeline mapas-ine --minutos 40
"""

from __future__ import annotations

import json
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .adapters import Contexto, RespostaInesperada, obter_adaptador
from .adapters.ine import URL_META, _AvariaINE, _indicador, _periodos
from .distritos import NOMES, REGIOES_DIRETO, TOLERANCIA, distrito_do_concelho
from .mapas import ESPERADOS, NUTS_VALIDOS
from .mapas import codigo as codigo_area
from .mapas import versao as versao_nuts
from .periodos import PeriodoInvalido, normalizar
from .rede import Cliente, FonteIndisponivel, PedidoInvalido
from .resumos_ine import URL_CODIGOS, _categorias, _gravar, _ler, categoria_por_omissao

DIAS_ATE_RENOVAR = 30
ULTIMOS = {"anual": 10, "letivo": 10, "trimestral": 12, "mensal": 12, "semestral": 10}
FREQUENCIAS = {"Anual": "anual", "Trimestral": "trimestral", "Mensal": "mensal", "Semestral": "semestral"}
COBERTURA = 0.9
# Valores por pedido ao INE (períodos × áreas); 12 meses dos 347 territórios são 4 164
LIMITE_VALORES = 6000
NIVEIS = ("concelho", "nuts3", "nuts2")
NIVEIS_REGIOES = ("nuts3", "nuts2")
# Áreas mínimas para contar como um nível do território (os 308 municípios; 7 regiões NUTS)
MINIMO_AREAS = {"concelho": 250, "nuts3": 7, "nuts2": 7}


# As abreviaturas do INE por extenso. Têm de ser iguais às de web/lib/ine.ts.
UNIDADES = {"€": "euros", "Ano": "anos", "Dia": "dias", "h": "horas", "min": "minutos", "t": "toneladas", "pp": "pontos percentuais",
            "1000 t": "milhares de toneladas", "Nm³": "m³ normais", "Kg": "kg", "N.º": ""}
POR = {"hab": "habitante", "cons": "consumidor", "€": "euro", "N.º": "beneficiário", "ETC": "trabalhador a tempo completo"}
# Indicadores em que o INE indica uma unidade ou uma escala que não corresponde aos valores
CORRECOES = json.loads((Path(__file__).resolve().parents[2] / "web" / "lib" / "ine-correcoes.json").read_text(encoding="utf-8"))


def unidade_do_site(unidade_ine: str, potencia: int, codigo: str | None = None) -> str:
    """Igual a unidadeDoSite em web/lib/ine.ts: "Percentagem (%)" → "%", "Euro (€)" → "euros"."""
    correcao = CORRECOES.get(codigo or "", {})
    if "unidade" in correcao:
        return correcao["unidade"]
    m = re.search(r"\(([^()]*)\)\s*$", unidade_ine)
    simbolo = (m.group(1) if m else unidade_ine).strip().replace("/ ", "/").rstrip(".")
    if simbolo in ("%", "‰"):
        return simbolo  # o INE indica às vezes a escala dos milhares numa percentagem: é um engano dos metadados
    escala = {3: "milhares", 6: "milhões", 9: "mil milhões"}.get(correcao.get("potencia", potencia), "")
    if simbolo in ("N.º", "-", ""):
        return escala
    cima, _, baixo = simbolo.partition("/")
    nome = UNIDADES.get(cima, cima)
    extenso = f"{nome} por {POR.get(baixo, baixo)}".strip() if baixo else nome
    return f"{escala} de {extenso}" if escala else extenso


def _numero(texto: object) -> float | None:
    try:
        return float(str(texto).strip())
    except (TypeError, ValueError):
        return None


def areas_do_nivel(geos: list[str], nivel: str) -> list[str]:
    return [g for g in geos if codigo_area(g, nivel) is not None and g != "PT"]


def nivel_mais_fino(geos: list[str]) -> str | None:
    """O nível mais fino com áreas suficientes para um mapa (a 2.ª dimensão tem de ser o território)."""
    if "PT" not in geos:
        return None
    for nivel in NIVEIS:
        if len(areas_do_nivel(geos, nivel)) >= MINIMO_AREAS[nivel]:
            return nivel
    return None


def _frequencia(meta: dict) -> str | None:
    """A frequência do site: nos anuais com anos letivos ("2013 / 2014"), "letivo" (conta o ano em que acaba)."""
    freq = FREQUENCIAS.get(str(meta.get("Periodic", "")).strip())
    if freq == "anual":
        rotulos = [str(c.get("categ_dsg", "")) for c in _categorias(meta).get(1, [])]
        if rotulos and all(re.match(r"^\d{4}\s*/\s*\d{4}$", r.strip()) for r in rotulos):
            return "letivo"
    return freq


def _periodo(texto: str, freq: str) -> str | None:
    try:
        return normalizar(texto, freq)
    except PeriodoInvalido:
        return None


def _comum(meta: dict, codigo: str, atualizado_catalogo: str, agora: datetime) -> tuple[dict, str]:
    unidade_ine = str(meta.get("UnidadeMedida", "")).strip()
    potencia = int(_numero(meta.get("Potencia10")) or 0)
    casas = int(_numero(meta.get("PrecisaoDecimal")) or 0)
    nome = str(meta.get("IndicadorNome", "")).split("; ")[0].strip()
    return {
        "unidade": unidade_do_site(unidade_ine, potencia, codigo),
        "casas": casas,
        "fonte": f"Instituto Nacional de Estatística, {nome} (indicador {codigo})",
        "url": f"https://www.ine.pt/xurl/indx/{codigo}/PT",
        "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "atualizado_catalogo": atualizado_catalogo,
    }, unidade_ine


def _pedir(cliente: Cliente, codigo: str, meta: dict, freq: str, n_areas: int, pasta_catalogo: Path):
    """Os valores dos últimos períodos em todo o território, com a escolha por omissão nas outras dimensões.

    Sem a lista das áreas (Dim2): com os 300 e tal códigos dos municípios o INE recusa o pedido
    (HTTP 400). Sem ela, devolve todas as áreas; nos indicadores por freguesia, que têm milhares,
    pedem-se menos períodos para o pedido não passar de LIMITE_VALORES."""
    categorias = _categorias(meta)
    n = max(1, min(ULTIMOS[freq], LIMITE_VALORES // max(1, n_areas)))
    dimensoes = {"Dim1": ",".join(_periodos(meta)[-n:])}
    for num, cats in categorias.items():
        if num >= 3 and cats:
            dimensoes[f"Dim{num}"] = categoria_por_omissao(num, cats)
    # O adaptador do INE (o mesmo dos mapas das páginas): períodos, provisórios e estimativas como no resto do site
    return obter_adaptador("ine")(cliente, {"varcd": codigo, "dimensoes": dimensoes}, Contexto(pasta_catalogo=pasta_catalogo))


def _mapa(codigo: str, nivel: str, freq: str, valores: dict, total: dict, comum: dict, sufixo: str = "") -> dict | None:
    """O mapa de um nível, só com os períodos em que há pelo menos COBERTURA das áreas."""
    do_nivel = {p: a for p, a in valores.items() if a}
    ver = versao_nuts({a for p in do_nivel.values() for a in p}, nivel)
    if nivel != "concelho" and ver is None:
        return None
    esperados = ESPERADOS[(nivel, ver)]
    validos = NUTS_VALIDOS.get((nivel, ver))
    completos = sorted(p for p, a in do_nivel.items() if (validos is None or set(a) <= validos) and len(a) >= COBERTURA * esperados)
    if not completos:
        return None
    return {
        "id": f"ine.{codigo}{sufixo}", "nivel": nivel, "nome": None, "versao": ver, "ambito": "pais", "frequencia": freq,
        **comum,
        "periodos": completos,
        "valores": {p: dict(sorted(do_nivel[p].items())) for p in completos},
        "total": {p: total[p] for p in completos if p in total},
    }


def por_territorio(cliente: Cliente, codigo: str, atualizado_catalogo: str, agora: datetime, pasta_catalogo: Path) -> dict:
    """Os ficheiros de um indicador com valores por município ou região: {"mapa", "regioes", "distritos"}
    (os que houver; vazio se o INE não tiver território neste indicador)."""
    meta = _indicador(cliente.obter(URL_META, params={"varcd": codigo, "lang": "PT"}))
    freq = _frequencia(meta)
    geos = [str(c.get("categ_cod", "")).strip() for c in _categorias(meta).get(2, [])]
    nivel = nivel_mais_fino(geos)
    if not freq or not nivel:
        return {}
    # O nível mais fino e, nos concelhos, também as regiões NUTS (vêm no mesmo pedido)
    niveis = [nivel] + ([n for n in NIVEIS_REGIOES if len(areas_do_nivel(geos, n)) >= MINIMO_AREAS[n]] if nivel == "concelho" else [])
    tabela = _pedir(cliente, codigo, meta, freq, len(geos), pasta_catalogo)

    valores: dict[str, dict[str, dict[str, float]]] = {n: {} for n in niveis}
    total: dict[str, float] = {}
    distritos: dict[str, dict[str, float]] = {}
    for l in tabela.linhas:
        if l.valor is None or l.estimativa:
            continue
        periodo = _periodo(l.periodo_bruto, freq)
        if periodo is None:
            continue
        geo = str(l.dimensoes.get("geocod", "")).strip()
        v = float(l.valor)
        if geo == "PT":
            total[periodo] = v
            continue
        for n in niveis:
            cod = codigo_area(geo, n)
            if cod is not None:
                valores[n].setdefault(periodo, {})[cod] = v
                break
        d = distrito_do_concelho(geo) if nivel == "concelho" else None
        if d:
            distritos.setdefault(periodo, {})[d] = distritos.get(periodo, {}).get(d, 0.0) + v

    comum, unidade_ine = _comum(meta, codigo, atualizado_catalogo, agora)
    r: dict[str, dict] = {}
    mapa = _mapa(codigo, nivel, freq, valores[nivel], total, comum)
    if mapa is None:
        return r
    r["mapa"] = mapa
    # Regiões: as NUTS III; sem elas completas, as NUTS II
    for n in niveis[1:]:
        regioes = _mapa(codigo, n, freq, valores[n], total, comum, ".regioes")
        if regioes:
            r["regioes"] = regioes
            break

    # Distritos: só contagens anuais, com todos os distritos e a soma igual ao total do país
    contagem = re.search(r"\(N\.º\)\s*$", unidade_ine) is not None
    if nivel == "concelho" and freq in ("anual", "letivo") and contagem:
        bons = [
            p for p in mapa["periodos"]
            if len(mapa["valores"][p]) == ESPERADOS[("concelho", None)] and set(distritos.get(p, {})) == set(NOMES) and p in total
            and abs(sum(distritos[p].values()) - total[p]) <= max(1e-9, abs(total[p]) * TOLERANCIA)
        ]
        if bons:
            r["distritos"] = {
                "id": f"ine.{codigo}", "metodo": "soma_concelhos", "ambito": "pais", "frequencia": freq,
                **comum,
                "periodos": bons,
                "distritos": [{"codigo": c, "nome": n, "valores": {p: round(distritos[p][c], 6) for p in bons}} for c, n in NOMES.items()],
                "total": {p: total[p] for p in bons},
            }
    return r


def por_distrito_direto(cliente: Cliente, codigo: str, atualizado_catalogo: str, agora: datetime, pasta_catalogo: Path) -> dict:
    """Os indicadores que o INE publica por distrito (e pelas regiões autónomas): {"distritos"} ou vazio."""
    meta = _indicador(cliente.obter(URL_META, params={"varcd": codigo, "lang": "PT"}))
    freq = _frequencia(meta)
    geos = [str(c.get("categ_cod", "")).strip() for c in _categorias(meta).get(2, [])]
    areas = [g for g in geos if REGIOES_DIRETO.get(g, g) in NOMES]
    # Só anuais (ou anos letivos), como os outros valores por distrito do site
    if freq not in ("anual", "letivo") or "PT" not in geos or len({REGIOES_DIRETO.get(g, g) for g in areas}) < len(NOMES):
        return {}
    tabela = _pedir(cliente, codigo, meta, freq, len(geos), pasta_catalogo)
    valores: dict[str, dict[str, float]] = {}
    total: dict[str, float] = {}
    for l in tabela.linhas:
        if l.valor is None or l.estimativa:
            continue
        periodo = _periodo(l.periodo_bruto, freq)
        if periodo is None:
            continue
        geo = str(l.dimensoes.get("geocod", "")).strip()
        if geo == "PT":
            total[periodo] = float(l.valor)
        elif REGIOES_DIRETO.get(geo, geo) in NOMES:
            valores.setdefault(periodo, {})[REGIOES_DIRETO.get(geo, geo)] = float(l.valor)
    bons = sorted(p for p, a in valores.items() if set(a) == set(NOMES))
    if not bons:
        return {}
    comum, _ = _comum(meta, codigo, atualizado_catalogo, agora)
    return {"distritos": {
        "id": f"ine.{codigo}", "metodo": "direto", "ambito": "pais", "frequencia": freq,
        **comum,
        "periodos": bons,
        "distritos": [{"codigo": c, "nome": n, "valores": {p: valores[p][c] for p in bons}} for c, n in NOMES.items()],
        "total": {p: total[p] for p in bons if p in total},
    }}


def tarefas(lista: list[str], datas: dict[str, str], pasta: Path, hoje: datetime) -> list[str]:
    sem_ficheiro, atualizados, antigos = [], [], []
    for codigo in lista:
        g = _ler(pasta / f"ine.{codigo}.json")
        if not g:
            sem_ficheiro.append(codigo)
            continue
        lido = datetime.fromisoformat(str(g.get("lido", "1970-01-01T00:00:00+00:00")).replace("Z", "+00:00"))
        if datas.get(codigo, "") > str(g.get("atualizado_catalogo", "")):
            atualizados.append(codigo)
        elif hoje - lido > timedelta(days=DIAS_ATE_RENOVAR):
            antigos.append((lido, codigo))
    return sem_ficheiro + atualizados + [c for _, c in sorted(antigos)]


def codigos_com_territorio(cliente_fabrica=Cliente) -> tuple[list[str], list[str]] | None:
    """Os códigos dos campos "territorio" e "territorio_distritos" de /dados/ine-codigos.json no site
    publicado (None sem resposta)."""
    try:
        with cliente_fabrica() as cliente:
            dados = json.loads(cliente.obter(URL_CODIGOS).texto)
        return [str(c) for c in dados.get("territorio", [])], [str(c) for c in dados.get("territorio_distritos", [])]
    except Exception:  # noqa: BLE001 — o site em baixo não deve parar a recolha
        return None


def _destinos(raiz: Path, codigo: str) -> dict[str, Path]:
    return {
        "mapa": raiz / "data" / "mapas" / f"ine.{codigo}.json",
        "regioes": raiz / "data" / "mapas" / f"ine.{codigo}.regioes.json",
        "distritos": raiz / "data" / "distritos" / f"ine.{codigo}.json",
    }


def atualizar(raiz: Path, minutos: float, cliente_fabrica=Cliente, codigos: list[str] | None = None,
              codigos_distritos: list[str] | None = None) -> dict:
    """Pede ao INE os valores por território em falta ou antigos até acabar o tempo; devolve as contas."""
    catalogo = json.loads((raiz / "catalogo" / "ine-indicadores.json").read_text(encoding="utf-8"))
    datas = {i[0]: str(i[6]) for i in catalogo["indicadores"]}
    if codigos is None:
        listas = codigos_com_territorio(cliente_fabrica)
        if listas is None:
            return {"pedidos": 0, "mapas": 0, "regioes": 0, "distritos": 0, "sem_territorio": 0, "sem_resposta": 0, "erros": 0, "retirados": 0}
        codigos, codigos_distritos = listas
    codigos_distritos = codigos_distritos or []
    contas = {"pedidos": 0, "mapas": 0, "regioes": 0, "distritos": 0, "sem_territorio": 0, "sem_resposta": 0, "erros": 0, "retirados": 0}
    mapas, distritos = raiz / "data" / "mapas", raiz / "data" / "distritos"
    # Indicadores que deixaram de estar no site: saem os ficheiros
    no_site = set(codigos) | set(codigos_distritos)
    for pasta in (mapas, distritos):
        for f in pasta.glob("ine.*.json") if pasta.exists() else []:
            if f.name.split(".")[1] not in no_site:
                f.unlink()
                contas["retirados"] += 1
    # O ficheiro que guarda a data da leitura: o do mapa; nos publicados por distrito, o dos distritos
    hoje = datetime.now(timezone.utc)
    fila = [(c, False) for c in tarefas(codigos, datas, mapas, hoje)] + [(c, True) for c in tarefas(codigos_distritos, datas, distritos, hoje)]
    # Os que ainda não têm ficheiro primeiro, sejam de que tipo forem
    fila.sort(key=lambda x: (_ler((distritos if x[1] else mapas) / f"ine.{x[0]}.json") is not None))
    contas["pedidos"] = len(fila)
    fim = time.monotonic() + minutos * 60
    with cliente_fabrica() as cliente:
        for codigo, por_distrito in fila:
            if time.monotonic() >= fim:
                break
            agora = datetime.now(timezone.utc)
            destinos = _destinos(raiz, codigo)
            try:
                fazer = por_distrito_direto if por_distrito else por_territorio
                ficheiros = fazer(cliente, codigo, datas.get(codigo, ""), agora, raiz / "catalogo")
            except PedidoInvalido:
                ficheiros = {}
            except (FonteIndisponivel, _AvariaINE, RespostaInesperada):
                contas["sem_resposta"] += 1
                continue
            except Exception as e:  # noqa: BLE001 — um indicador estranho não pode parar os outros
                print(f"Valores por território do INE: {codigo} falhou ({type(e).__name__}: {e})")
                contas["erros"] += 1
                continue
            if not ficheiros:
                # Sem território (ou sem períodos completos): fica um ficheiro curto, para não se repetir já
                for d in destinos.values():
                    d.unlink(missing_ok=True)
                _gravar(destinos["distritos" if por_distrito else "mapa"], {
                    "id": f"ine.{codigo}", "sem_territorio": True,
                    "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), "atualizado_catalogo": datas.get(codigo, ""),
                })
                contas["sem_territorio"] += 1
                continue
            for tipo, destino in destinos.items():
                if tipo in ficheiros:
                    _gravar(destino, ficheiros[tipo])
                    contas["mapas" if tipo == "mapa" else tipo] += 1
                else:
                    destino.unlink(missing_ok=True)
    return contas
