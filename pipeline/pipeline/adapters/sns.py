"""SNS — Portal da Transparência do SNS (plataforma Opendatasoft), exportação em JSON.

Documentação: https://transparencia.sns.gov.pt/api/explore/v2.1/console
Pedido: https://transparencia.sns.gov.pt/api/explore/v2.1/catalog/datasets/<conjunto>/exports/json

O portal publica quase tudo por unidade (ULS, hospital, entidade ou região) e não publica um
total nacional. Este adaptador devolve os valores de cada unidade como publicados e, à parte,
a soma de todas as unidades de cada período (Portugal continental). A soma é a única conta
feita aqui, decidida indicador a indicador e explicada na página de cada um.

Parâmetros no catálogo:
    conjuntos: lista, por ordem cronológica, de
        {id, campo | campos, unidade?, chave?, data?, anual?, desde?, ate?}
        id: identificador do conjunto de dados no portal
        campo: o campo a ler (ex.: "inscritos_em_csp_elegiveis_s_mdf_atribuido")
        campos: vários campos do mesmo conjunto, lidos num só pedido; cada linha leva a
            dimensão "medida" com o nome do campo
        unidade: o campo com o nome da unidade ("aces", "uls", "instituicao", "entidade",
            "regiao"). Sem unidade, o conjunto já traz valores nacionais e não se soma nada.
        chave: num conjunto em formato longo (uma linha por indicador), o campo que diz qual
            é o indicador; passa a dimensão com o mesmo nome (ex.: "indicador")
        data: o campo com o mês (por omissão "periodo"; nos dados hospitalares é "tempo")
        anual: os valores são acumulados desde janeiro; usa-se só dezembro, que é o total
            do ano tal como publicado, e o período passa a ser o ano
        desde / ate: primeiro e último mês a usar desse conjunto (AAAA-MM)
        diario: conjunto com um valor por dia e por região, em formato longo (ex.: a
            monitorização sazonal das urgências); cada linha leva as dimensões "regiao" e a
            chave. Os nomes dos campos da data e da região, se não forem dados ("data",
            "regiao"), reconhecem-se pelos valores (AAAA-MM-DD e "Portugal Continental").
            Não se soma nada: o portal publica o valor do continente e o de cada região.
    nomes: opcional, nomes de unidades escritos de outra forma → nome a usar

Dimensões das linhas: uls (o nome da unidade, sem prefixos como "Unidade Local de Saúde de"
ou "CSP da ULS" e sem ", EPE"; "Continente" na soma), medida (com "campos") e a chave, se houver.
"""

from __future__ import annotations

import json
import re
from collections import defaultdict

from ..rede import Cliente, PedidoInvalido
from . import Contexto, Linha, RespostaInesperada, Tabela

BASE = "https://transparencia.sns.gov.pt/api/explore/v2.1/catalog/datasets"
TOTAL = "Continente"
RE_MES = re.compile(r"^(\d{4})-(\d{2})")
RE_PREFIXO_ULS = re.compile(r"^(Área dos )?(CSP da )?ULS\s+", re.I)
RE_PREFIXO_LONGO = re.compile(r"^Unidade Local de Saúde\s+(d[aoe]s?\s+)?", re.I)
RE_SUFIXO = re.compile(r",\s*(E\.?\s?P\.?\s?E\.?|PPP|I\.?\s?P\.?)\s*$", re.I)
RE_ID = re.compile(r"^[a-z0-9_-]+$")
RE_CAMPO = re.compile(r"^[a-z0-9_]+$")


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    conjuntos = parametros.get("conjuntos")
    if not isinstance(conjuntos, list) or not conjuntos:
        raise PedidoInvalido("parâmetro 'conjuntos' é obrigatório (lista)")
    nomes: dict[str, str] = parametros.get("nomes") or {}

    linhas: list[Linha] = []
    urls: list[str] = []
    for c in conjuntos:
        ident = c.get("id", "")
        if c.get("diario"):
            linhas += _diario(cliente, c, ident, urls)
            continue
        campos = c.get("campos") or ([c["campo"]] if c.get("campo") else [])
        unidade, chave, data = c.get("unidade"), c.get("chave"), c.get("data") or "periodo"
        nomes_campos = [x for x in (data, unidade, chave) if x] + list(campos)
        if not RE_ID.match(ident) or not campos or not all(isinstance(x, str) and RE_CAMPO.match(x) for x in nomes_campos):
            raise PedidoInvalido(f"conjunto mal definido no catálogo: {c!r}")
        r = cliente.obter(f"{BASE}/{ident}/exports/json", params={"select": ",".join(nomes_campos)})
        urls.append(r.url)
        try:
            registos = json.loads(r.texto)
        except json.JSONDecodeError as e:
            raise RespostaInesperada(f"o Portal da Transparência do SNS não devolveu JSON ({ident})") from e
        if not isinstance(registos, list) or not registos:
            raise RespostaInesperada(f"o conjunto {ident} veio vazio")
        linhas += _linhas(registos, c, campos, nomes, ident)
    return Tabela(linhas=linhas, url=urls[-1])


def nome_unidade(nome: str, nomes: dict[str, str]) -> str:
    """O nome curto da unidade: "Unidade Local de Saúde de Braga, EPE" → "Braga"."""
    n = re.sub(r"\s+", " ", nome).strip()
    n = RE_SUFIXO.sub("", n)
    n = RE_PREFIXO_ULS.sub("", n)
    n = RE_PREFIXO_LONGO.sub("", n)
    return nomes.get(n, n)


def _linhas(registos: list, c: dict, campos: list[str], nomes: dict[str, str], ident: str) -> list[Linha]:
    unidade, chave, data = c.get("unidade"), c.get("chave"), c.get("data") or "periodo"
    desde, ate, anual = c.get("desde"), c.get("ate"), bool(c.get("anual"))
    varios = bool(c.get("campos"))
    # (período, medida, chave) → unidade → valor
    grupos: dict[tuple[str, str, str], dict[str, float]] = defaultdict(dict)
    for reg in registos:
        if not isinstance(reg, dict) or any(x not in reg for x in [data, *campos] + [y for y in (unidade, chave) if y]):
            em_falta = ", ".join(f"'{x}'" for x in [data, *campos, unidade, chave] if x)
            raise RespostaInesperada(f"o conjunto {ident} já não tem os campos {em_falta}")
        m = RE_MES.match(str(reg.get(data) or ""))
        if not m:
            continue
        mes = f"{m.group(1)}-{m.group(2)}"
        if (desde and mes < desde) or (ate and mes > ate):
            continue
        if anual and m.group(2) != "12":
            continue
        periodo = m.group(1) if anual else mes
        nome = str(reg.get(unidade) or "").strip() if unidade else ""
        if unidade and not nome:
            continue
        k = str(reg.get(chave) or "").strip() if chave else ""
        for campo in campos:
            valor = reg.get(campo)
            if valor is None:
                continue
            g = grupos[(periodo, campo, k)]
            # Há conjuntos com uma linha por unidade e por nacionalidade: somam-se dentro da unidade.
            g[nome] = g.get(nome, 0) + float(valor)

    linhas: list[Linha] = []
    por_serie: dict[tuple[str, str], list[str]] = defaultdict(list)
    for periodo, campo, k in grupos:
        por_serie[(campo, k)].append(periodo)
    for (campo, k), lista in por_serie.items():
        extra = ({"medida": campo} if varios else {}) | ({chave: k} if chave else {})
        lista.sort()
        for i, periodo in enumerate(lista):
            unidades = grupos[(periodo, campo, k)]
            if not unidade:
                linhas.append(Linha(dimensoes=dict(extra), periodo_bruto=periodo, valor=unidades[""]))
                continue
            for nome, valor in unidades.items():
                # Nos conjuntos dos ACES (antes de 2024), só as ULS passam como unidades.
                if unidade != "aces" or RE_PREFIXO_ULS.match(nome):
                    linhas.append(Linha(dimensoes={"uls": nome_unidade(nome, nomes), **extra}, periodo_bruto=periodo, valor=valor))
            # Um período acabado de publicar com menos unidades do que o anterior está incompleto:
            # a soma ficaria abaixo do real, por isso espera-se pelo período completo.
            if i == len(lista) - 1 and i > 0 and len(unidades) < len(grupos[(lista[i - 1], campo, k)]):
                continue
            linhas.append(Linha(dimensoes={"uls": TOTAL, **extra}, periodo_bruto=periodo, valor=sum(unidades.values())))
    return linhas


RE_DIA = re.compile(r"^(\d{4}-\d{2}-\d{2})")
CONTINENTE = "Portugal Continental"


def _diario(cliente: Cliente, c: dict, ident: str, urls: list[str]) -> list[Linha]:
    """Conjunto diário em formato longo: uma linha por dia, região e indicador."""
    campo, chave = c.get("campo") or "valor", c.get("chave") or "indicador"
    dados_campos = [x for x in (campo, chave, c.get("data"), c.get("regiao")) if x]
    if not RE_ID.match(ident) or not all(isinstance(x, str) and RE_CAMPO.match(x) for x in dados_campos):
        raise PedidoInvalido(f"conjunto mal definido no catálogo: {c!r}")
    r = cliente.obter(f"{BASE}/{ident}/exports/json")
    urls.append(r.url)
    try:
        registos = json.loads(r.texto)
    except json.JSONDecodeError as e:
        raise RespostaInesperada(f"o Portal da Transparência do SNS não devolveu JSON ({ident})") from e
    if not isinstance(registos, list) or not registos or not all(isinstance(x, dict) for x in registos):
        raise RespostaInesperada(f"o conjunto {ident} veio vazio")

    amostra = registos[:200]
    data = c.get("data") or next((k for k in amostra[0] if any(RE_DIA.match(str(x.get(k) or "")) for x in amostra)), None)
    regiao = c.get("regiao") or next((k for k in amostra[0] if any(str(x.get(k) or "").strip() == CONTINENTE for x in amostra)), None)
    em_falta = [n for n, k in (("data", data), ("região", regiao)) if not k]
    if em_falta or any(k not in amostra[0] for k in (campo, chave, data, regiao)):
        raise RespostaInesperada(f"o conjunto {ident} já não tem os campos esperados ({', '.join(em_falta) or campo + ', ' + chave})")

    valores: dict[tuple[str, str, str], float] = {}
    for reg in registos:
        m = RE_DIA.match(str(reg.get(data) or ""))
        nome = str(reg.get(regiao) or "").strip()
        k = str(reg.get(chave) or "").strip()
        v = reg.get(campo)
        if not m or not nome or not k or v is None:
            continue
        try:
            valores[(m.group(1), nome, k)] = float(v)
        except (TypeError, ValueError):
            continue
    if not valores:
        raise RespostaInesperada(f"o conjunto {ident} não tem valores diários")
    return [Linha(dimensoes={"regiao": nome, chave: k}, periodo_bruto=dia, valor=v) for (dia, nome, k), v in sorted(valores.items())]
