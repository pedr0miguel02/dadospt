"""Leitura do catálogo de séries (catalogo/series.yaml)."""

from __future__ import annotations

from pathlib import Path

import yaml
from pydantic import ValidationError

from .modelos import ORDEM_FREQ, Definicao, Fonte, GrupoComparacao, OutraFrequencia


class CatalogoInvalido(ValueError):
    pass


def carregar(caminho: Path) -> list[Definicao]:
    try:
        bruto = yaml.safe_load(caminho.read_text(encoding="utf-8")) or {}
    except yaml.YAMLError as e:
        raise CatalogoInvalido(f"{caminho.name}: YAML inválido — {e}") from e

    entradas = bruto.get("series") or []
    definicoes: list[Definicao] = []
    problemas: list[str] = []
    grupos: dict[str, GrupoComparacao] = {}
    for i, entrada in enumerate(entradas, start=1):
        try:
            d = Definicao.model_validate(entrada)
        except ValidationError as e:
            nome = (entrada or {}).get("id", f"entrada {i}")
            detalhes = "; ".join(f"{'.'.join(map(str, err['loc']))}: {err['msg']}" for err in e.errors())
            problemas.append(f"{nome}: {detalhes}")
            continue
        if d.variantes is None:
            definicoes.append(d)
            continue
        variantes = _expandir(d)
        grupos[d.id] = GrupoComparacao(titulo=d.variantes.titulo, ids=[v.id for v in variantes], parte_do_total=d.variantes.parte_do_total)
        if d.variantes.incluir_base:
            base = d.model_copy(update={"comparar_com": [d.id, *d.comparar_com]})
            if d.fonte.adaptador == "derivada":
                # Na base (Portugal), "{v}" desaparece dos ids das séries de origem.
                base = base.model_copy(update={"fonte": d.fonte.model_copy(update={"parametros": _com_variante(d.fonte.parametros, "", "")})})
            definicoes.append(base)
        definicoes.extend(variantes)

    # Resolver os grupos de comparação de cada série.
    for i, d in enumerate(definicoes):
        resolvidos = []
        for g in d.comparar_com:
            if g not in grupos:
                problemas.append(f"{d.id}: comparar_com refere um grupo inexistente '{g}'")
                continue
            ids = [x for x in grupos[g].ids if x != d.id and x not in d.comparar_sem]
            resolvidos.append(GrupoComparacao(titulo=grupos[g].titulo, ids=ids, parte_do_total=grupos[g].parte_do_total))
        # (As variantes de cada país herdam `comparar_sem` mas não têm grupos: nada a verificar.)
        for x in (d.comparar_sem if d.comparar_com else []):
            if not any(x in grupos[g].ids for g in d.comparar_com if g in grupos):
                problemas.append(f"{d.id}: comparar_sem refere '{x}', que não está em nenhum grupo de comparar_com")
        if resolvidos:
            extra = [x for g in resolvidos for x in g.ids if x not in d.comparacoes]
            definicoes[i] = d.model_copy(update={"grupos_comparacao": resolvidos, "comparacoes": [*d.comparacoes, *extra]})

    # Séries oficiais noutras frequências: numa variante (ex.: Espanha), uma série que é um
    # grupo de variantes passa a ser a variante com o mesmo código (ex.: <grupo>.es).
    for i, d in enumerate(definicoes):
        if not d.frequencias or d.grupo is None:
            continue
        codigo = d.id[len(d.grupo) + 1:]
        novas = {}
        for f, v in d.frequencias.items():
            if v is not False and v.serie in grupos and v.serie != d.grupo:
                v = v.model_copy(update={"serie": f"{v.serie}.{codigo}"})
            novas[f] = v
        definicoes[i] = d.model_copy(update={"frequencias": novas})

    for campo in ("id", "slug"):
        vistos: set[str] = set()
        for d in definicoes:
            valor = getattr(d, campo)
            if valor is None:
                continue
            if valor in vistos:
                problemas.append(f"{campo} repetido: {valor}")
            vistos.add(valor)

    ids = {d.id for d in definicoes}
    por_id = {d.id: d for d in definicoes}
    for d in definicoes:
        if d.slug and not d.pergunta:
            problemas.append(f"{d.id}: uma série com página própria (slug) precisa de 'pergunta'")
        for outra in d.comparacoes:
            if outra not in ids:
                problemas.append(f"{d.id}: comparação com série inexistente '{outra}'")
        for v in d.vistas:
            if v.serie not in ids:
                problemas.append(f"{d.id}: vista com série inexistente '{v.serie}'")
        problemas.extend(_verificar_frequencias(d, por_id))

    if problemas:
        raise CatalogoInvalido("catálogo com problemas:\n- " + "\n- ".join(problemas))
    return definicoes


def _verificar_frequencias(d: Definicao, por_id: dict[str, Definicao]) -> list[str]:
    """A série indicada para outra frequência existe e tem essa frequência (ou uma mais alta,
    com o método para a juntar)."""
    problemas = []
    for f, v in d.frequencias.items():
        if v is False or v.serie is None:
            continue
        outra = por_id.get(v.serie)
        if outra is None:
            problemas.append(f"{d.id}: frequencias.{f} refere uma série inexistente '{v.serie}'")
            continue
        if outra.frequencia == f:
            if v.metodo is not None:
                problemas.append(f"{d.id}: frequencias.{f}: a série '{v.serie}' já é {f}; retire o 'metodo'")
        elif outra.frequencia in ORDEM_FREQ and ORDEM_FREQ.index(outra.frequencia) < ORDEM_FREQ.index(f):
            if v.metodo is None:
                problemas.append(f"{d.id}: frequencias.{f}: a série '{v.serie}' é {outra.frequencia}; indique o 'metodo'")
        else:
            problemas.append(f"{d.id}: frequencias.{f}: a série '{v.serie}' tem frequência {outra.frequencia}")
    return problemas


def _com_variante(valor, codigo: str, separador: str = "."):
    """"{v}" nos parâmetros de uma derivada → ".<código da variante>" (ou nada, na base)."""
    if isinstance(valor, str):
        return valor.replace("{v}", f"{separador}{codigo}" if codigo else "")
    if isinstance(valor, list):
        return [_com_variante(x, codigo, separador) for x in valor]
    if isinstance(valor, dict):
        return {k: _com_variante(x, codigo, separador) for k, x in valor.items()}
    return valor


def _expandir(d: Definicao) -> list[Definicao]:
    """Uma Definicao por valor da dimensão das variantes (ver modelos.Variantes)."""
    v = d.variantes
    assert v is not None
    resultado = []
    for codigo, rotulo in v.valores.items():
        sufixo = v.sufixos.get(codigo, codigo).lower()
        derivada = d.fonte.adaptador == "derivada"
        if d.fonte.adaptador == "bpstat" and v.dimensao == "serie":
            # No BPstat cada país ou categoria é uma série com o seu número: a variante
            # muda o número da série pedida (e a citação e a ligação passam a ser dela).
            fonte = d.fonte.model_copy(update={
                "parametros": {**d.fonte.parametros, "serie": codigo},
                "citacao": f"{d.fonte.citacao} ({rotulo}, série {codigo})" if d.fonte.citacao else None,
                "url_publica": f"https://bpstat.bportugal.pt/serie/{codigo}",
            })
        else:
            fonte = d.fonte.model_copy(update={
                # As derivadas não têm dimensões: a variante escolhe-se pelos ids das séries de origem.
                "seletor": d.fonte.seletor if derivada else {**d.fonte.seletor, v.dimensao: codigo},
                "citacao": f"{d.fonte.citacao} ({rotulo})" if d.fonte.citacao else None,
                # Nas séries derivadas, "{v}" nos parâmetros é o código da variante.
                "parametros": _com_variante(d.fonte.parametros, sufixo) if derivada else d.fonte.parametros,
                "aceitar_estimativas": codigo in v.com_estimativas,
            })
        nome = v.nome.replace("{rotulo}", rotulo) if v.nome else f"{d.nome} ({rotulo})"
        resultado.append(_variante(d, codigo, rotulo, sufixo, fonte, codigo in v.descontinuadas, nome))
    return resultado


def _variante(d: Definicao, codigo: str, rotulo: str, sufixo: str, fonte: Fonte, descontinuada: bool = False, nome: str | None = None) -> Definicao:
    """A Definicao de uma variante: herda tudo da entrada, com outro id, rótulo e fonte."""
    return d.model_copy(update={
        "descontinuada": d.descontinuada or descontinuada,
        "id": f"{d.id}.{sufixo}",
        "slug": None,
        "pergunta": None,
        "rotulo": rotulo,
        "rotulo_categoria": None,
        "nome": nome or f"{d.nome} ({rotulo})",
        "fonte": fonte,
        "variantes": None,
        "comparar_com": [],
        "comparacoes": [],
        "vistas": [],
        "grupo": d.id,
    })
