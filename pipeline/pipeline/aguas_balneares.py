"""As águas balneares de cada concelho, pela classe de qualidade (INE, com dados da APA).

O INE publica, com os dados da Agência Portuguesa do Ambiente, o número de águas balneares por
município e por classe de qualidade da água (excelente, boa, aceitável, má, sem classificação),
no indicador 0013292. Aqui pede-se o ano mais recente: um pedido por classe, com o total dos tipos
de água balnear (costeiras, de transição e interiores), para todos os municípios.

Só contagens, tal como o INE as publica; os valores marcados como estimativa ficam de fora. Em cada
recolha pergunta-se ao INE se o indicador mudou, e só então se lê de novo.

Saída: data/autarquias/aguas-balneares.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .adapters import Contexto, obter_adaptador
from .adapters.ine import URL_META, _indicador, _periodos
from .mapas import codigo as codigo_area
from .rede import Cliente
from .resumos_ine import _categorias, categoria_por_omissao

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "autarquias" / "aguas-balneares.json"
CODIGO = "0013292"
URL = f"https://www.ine.pt/xurl/indx/{CODIGO}/PT"
HORAS = 2


def dimensoes(meta: dict) -> tuple[int, int]:
    """(dimensão do tipo de água balnear, dimensão das classes de qualidade), pelos nomes."""
    tipo = classe = None
    for d in (meta.get("Dimensoes") or {}).get("Descricao_Dim") or []:
        nome = str(d.get("abrv") or "").lower()
        num = int(d.get("dim_num") or 0)
        if "qualidade" in nome:
            classe = num
        elif "tipo" in nome:
            tipo = num
    if not tipo or not classe:
        raise ValueError("águas balneares: dimensões inesperadas")
    return tipo, classe


def ler(linhas, dim_classe: int, ano_bruto: str) -> tuple[dict, dict]:
    """(país, concelhos): {classe: n} no país e {dico: {classe: n}} por concelho."""
    pais: dict[str, float] = {}
    concelhos: dict[str, dict[str, float]] = {}
    chave = f"dim_{dim_classe}"
    for l in linhas:
        if l.valor is None or l.estimativa or str(l.periodo_bruto).strip() != ano_bruto:
            continue
        classe = str(l.dimensoes.get(chave, "")).strip()
        geo = str(l.dimensoes.get("geocod", "")).strip()
        if not classe:
            continue
        if geo == "PT":
            pais[classe] = l.valor
            continue
        cod = codigo_area(geo, "concelho")
        if cod:
            concelhos.setdefault(cod, {})[classe] = l.valor
    return pais, concelhos


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    agora = datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("lido"):
        lido = datetime.strptime(antigo["lido"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        if agora - lido < timedelta(hours=HORAS):
            print(f"Águas balneares: lidas há menos de {HORAS} horas.")
            return False
    cliente = cliente or Cliente(tempo_limite=120)
    meta = _indicador(cliente.obter(URL_META, params={"varcd": CODIGO, "lang": "PT"}))
    atualizado = str(meta.get("DataUltimaAtualizacao") or "")
    if not forcar and antigo.get("atualizado_ine") == atualizado and antigo.get("concelhos"):
        _gravar(SAIDA, {**antigo, "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ")})
        print("Águas balneares: sem alterações no INE.")
        return False
    dim_tipo, dim_classe = dimensoes(meta)
    cats = _categorias(meta)
    tipo_total = categoria_por_omissao(dim_tipo, cats[dim_tipo])
    total_classes = categoria_por_omissao(dim_classe, cats[dim_classe])
    classes = [c for c in cats[dim_classe] if str(c.get("categ_cod", "")).strip() != total_classes]
    periodo = _periodos(meta)[-1]
    ano_bruto = next((str(c.get("categ_dsg")) for c in cats.get(1, []) if c.get("categ_cod") == periodo), periodo[-4:])
    adaptador = obter_adaptador("ine")
    pais: dict[str, float] = {}
    concelhos: dict[str, dict[str, float]] = {}
    for cod in [total_classes] + [str(c["categ_cod"]).strip() for c in classes]:
        tabela = adaptador(cliente, {"varcd": CODIGO, "dimensoes": {"Dim1": periodo, f"Dim{dim_tipo}": tipo_total, f"Dim{dim_classe}": cod}},
                           Contexto(pasta_catalogo=RAIZ / "catalogo"))
        p, c = ler(tabela.linhas, dim_classe, ano_bruto)
        pais.update(p)
        for k, v in c.items():
            concelhos.setdefault(k, {}).update(v)
    if len(concelhos) < 100 or total_classes not in pais:
        raise ValueError(f"águas balneares: só {len(concelhos)} concelhos")
    # A soma das classes tem de dar o total do país (senão algo veio a meio)
    soma = sum(v for k, v in pais.items() if k != total_classes)
    if abs(soma - pais[total_classes]) > 0.5:
        raise ValueError(f"águas balneares: as classes somam {soma}, o total é {pais[total_classes]}")
    _gravar(SAIDA, {
        "ano": ano_bruto[-4:],
        "total": total_classes,
        "classes": [{"c": str(c["categ_cod"]).strip(), "n": str(c.get("categ_dsg") or "").strip()} for c in classes],
        "pais": {k: int(v) for k, v in pais.items()},
        "concelhos": {k: {c: int(v) for c, v in d.items()} for k, d in sorted(concelhos.items())},
        "fonte": "Instituto Nacional de Estatística, com dados da Agência Portuguesa do Ambiente (indicador 0013292)",
        "url": URL,
        "atualizado_ine": atualizado,
        "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    print(f"Águas balneares: {int(pais[total_classes])} no país, {len(concelhos)} concelhos.")
    return True
