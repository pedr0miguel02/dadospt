"""INE — API JSON por indicador.

Estrutura confirmada na Fase 0 (out. 2026) com o indicador 0014648 (IPC):

Metadados: https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp?varcd=<código>&lang=PT
    [ { "IndicadorCod": "0014648", "DataUltimaAtualizacao": "2026-09-10",
        "Dimensoes": { "Categoria_Dim": [ { "Dim_Num1_S3A194901": [
            {"dim_num": "1", "categ_cod": "S3A194901", "categ_dsg": "Janeiro de 1949",
             "categ_ord": "19490101", ...} ], ... } ] },
        "Sucesso": {"Verdadeiro": [{"Msg": "OK"}]} } ]

Dados: https://www.ine.pt/ine/json_indicador/pindica.jsp?op=2&varcd=<código>&lang=PT&Dim1=...&Dim2=...
    [ { "IndicadorCod": "0014648", "DataUltimoAtualizacao": "2026-09-10",
        "UltimoPref": "Agosto de 2026",
        "Dados": { "Agosto de 2026": [ {"geocod": "PT", "geodsg": "Portugal", "dim_3": "T",
                   "dim_3_t": "Total", "ind_string": "3,30", "valor": "3.3"} ] },
        "Sucesso": {"Verdadeiro": [{"Msg": "OK"}]} } ]
    Erros vêm com HTTP 200 e "Sucesso": {"Falso": [{"Msg": "...", "Cod": "1"}]}.

Três comportamentos da API que obrigam a este desenho:
  1. Sem Dim1, o INE devolve SÓ o último período.
  2. Dim1=T (todos os períodos) demora 30 a 70 s a começar a responder.
  3. Dim1 aceita uma lista de códigos separada por vírgulas, mas recusa listas
     com mais de ~4000 caracteres (erro ORA-06502).
Por isso: pedimos os metadados (rápidos), tiramos deles a lista de períodos e
pedimos os dados em lotes de PERIODOS_POR_PEDIDO (cada lote leva poucos segundos).

Os metadados dizem também quando o indicador foi atualizado. Se foi antes do
dia da nossa última verificação, não há nada de novo e não pedimos os dados.

Parâmetros no catálogo:
    varcd: código do indicador (7 dígitos, ex.: "0014648")
    dimensoes: filtros opcionais {"Dim2": "PT", "Dim3": "T", ...}; um "Dim1"
        explícito substitui a lista de períodos dos metadados
    mes_para_trimestre: true para indicadores que publicam "trimestres
        terminados em cada mês" (ex.: remunerações, 0011131). Fica-se só com
        os trimestres civis (meses 3, 6, 9 e 12), identificados como trimestres.

Sinais convencionais vistos nas respostas reais: "&" = Dado provisório,
"§" = coeficiente de variação elevado, "x" = dado não disponível (sem valor).
"""

from __future__ import annotations

import json
import re
from datetime import date
from zoneinfo import ZoneInfo

import httpx

from ..rede import Cliente, FonteIndisponivel, PedidoInvalido, Resposta
from . import Contexto, Linha, RespostaInesperada, Tabela, para_numero

URL = "https://www.ine.pt/ine/json_indicador/pindica.jsp"
URL_META = "https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp"
LISBOA = ZoneInfo("Europe/Lisbon")

# 200 códigos de período ≈ 2000 caracteres, com folga para o limite de ~4000.
PERIODOS_POR_PEDIDO = 200

# Os metadados usam "DataUltimaAtualizacao" e os dados "DataUltimoAtualizacao".
CAMPOS_DATA = ("DataUltimaAtualizacao", "DataUltimoAtualizacao")
# Sinais convencionais (campo sinal_conv, com a descrição em sinal_conv_desc).
# Provisório e preliminar são valores oficiais publicados: entram, assinalados.
# Estimado não entra (ver Linha.estimativa). A descrição desempata códigos novos.
SINAIS_PROVISORIOS = {"&", "Po", "Pe", "Pr"}  # "&" = "Dado provisório" (confirmado)
SINAIS_ESTIMATIVA = {"e", "Es", "Est"}
CAMPOS_NAO_DIMENSAO = {"valor", "sinal_conv", "sinal_conv_desc", "ind_string"}

# Avarias passageiras do lado do INE: a resposta chega com HTTP 200, mas vazia ou com
# um erro da base de dados deles (ex.: "jdbc/conexaoBDDDS", visto em out. 2026). Não é
# um código errado nosso, por isso pede-se de novo, com pausas curtas.
SINAIS_AVARIA_INE = ("jdbc", "conexao", "connection", "timeout")
ESPERAS_AVARIA_INE = (3.0, 10.0)


class _AvariaINE(Exception):
    """Falha passageira do INE (resposta vazia ou erro interno da base de dados)."""


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    varcd = str(parametros.get("varcd") or "")
    if not varcd.isdigit():
        raise PedidoInvalido("parâmetro 'varcd' em falta ou inválido")
    dimensoes = {k: str(v) for k, v in (parametros.get("dimensoes") or {}).items()}
    base = {"op": "2", "varcd": varcd, "lang": "PT"}
    url_legivel = str(httpx.URL(URL, params={**base, **dimensoes}))

    meta_resp, meta = _pedir(cliente, URL_META, {"varcd": varcd, "lang": "PT"})
    atualizado = _data_atualizacao(meta)

    if contexto.desde is not None and atualizado is not None:
        if date.fromisoformat(atualizado) < contexto.desde.astimezone(LISBOA).date():
            return Tabela(nao_modificado=True, atualizado_em=atualizado, url=url_legivel)

    trimestral = bool(parametros.get("mes_para_trimestre"))
    if "Dim1" in dimensoes:
        lotes = [dimensoes.pop("Dim1")]
    else:
        codigos = _periodos(meta)
        if trimestral:
            codigos = [c for c in codigos if _MES_CODIGO.match(c) and int(c[-2:]) % 3 == 0]
        if not codigos:
            raise RespostaInesperada("metadados do INE sem a lista de períodos (Dim1)")
        # Indicadores muito grandes (ex.: comércio internacional) respondem devagar:
        # o catálogo pode pedir lotes mais pequenos com "periodos_por_pedido".
        n = int(parametros.get("periodos_por_pedido") or PERIODOS_POR_PEDIDO)
        lotes = [",".join(codigos[i:i + n]) for i in range(0, len(codigos), n)]

    # Listas longas de países (ex.: todos os destinos das exportações) não cabem num só pedido:
    # o INE responde com um erro de "buffer". "lote_dim2" divide a lista da Dim2 em lotes.
    grupos_dim2 = [dimensoes]
    n2 = int(parametros.get("lote_dim2") or 0)
    if n2 and "Dim2" in dimensoes:
        codigos2 = dimensoes["Dim2"].split(",")
        grupos_dim2 = [{**dimensoes, "Dim2": ",".join(codigos2[i:i + n2])} for i in range(0, len(codigos2), n2)]

    linhas: list[Linha] = []
    brutos = [f"# {meta_resp.url}\n{meta_resp.texto}"]
    for dims in grupos_dim2:
        for lote in lotes:
            r, indicador = _pedir(cliente, URL, {**base, "Dim1": lote, **dims})
            dados = indicador.get("Dados")
            if not isinstance(dados, dict):
                raise RespostaInesperada("resposta do INE sem o campo 'Dados'")
            linhas += _linhas(dados, trimestral, parametros.get("mes_na_dimensao"))
            atualizado = atualizado or _data_atualizacao(indicador)
            brutos.append(f"# {r.url}\n{r.texto}")

    # Códigos de país que só existem numa parte da série (ex.: GB até 2020, XU desde 2021): o INE
    # devolve 0 nos meses em que o código não se aplica, e esse 0 não é um valor publicado.
    sem_valor = set(parametros.get("zeros_sem_valor") or [])
    if sem_valor:
        for linha in linhas:
            if linha.valor == 0 and linha.dimensoes.get("geocod") in sem_valor:
                linha.valor = None

    return Tabela(linhas=linhas, atualizado_em=atualizado, url=url_legivel, bruto="\n".join(brutos)[:200000])


def _pedir(cliente: Cliente, url: str, params: dict) -> tuple[Resposta, dict]:
    """Pede e lê a resposta. Uma avaria passageira do INE dá direito a novas tentativas;
    se persistir, a fonte conta como indisponível (mantém-se o último valor válido)."""
    for tentativa, espera in enumerate((*ESPERAS_AVARIA_INE, None), start=1):
        r = cliente.obter(url, params=params)
        try:
            return r, _indicador(r)
        except _AvariaINE as e:
            if espera is None:
                raise FonteIndisponivel(f"INE com avaria temporária: {e} (depois de {tentativa} tentativas)") from e
            cliente.esperar(espera)
    raise AssertionError("inalcançável")


def _indicador(r: Resposta) -> dict:
    """Primeiro objeto da resposta; erros da fonte viram PedidoInvalido (ou _AvariaINE)."""
    if not r.texto.strip():
        raise _AvariaINE("resposta vazia")
    try:
        doc = json.loads(r.texto)
    except json.JSONDecodeError as e:
        raise RespostaInesperada(f"INE não devolveu JSON: {r.texto[:120]!r}") from e
    if isinstance(doc, dict):
        doc = [doc]
    if not doc or not isinstance(doc[0], dict):
        raise RespostaInesperada("resposta do INE vazia")
    indicador = doc[0]
    sucesso = indicador.get("Sucesso")
    if isinstance(sucesso, dict) and "Falso" in sucesso:
        falhas = sucesso["Falso"] or [{}]
        mensagem = falhas[0].get("Msg") if isinstance(falhas[0], dict) else falhas
        if any(sinal in str(mensagem).lower() for sinal in SINAIS_AVARIA_INE):
            raise _AvariaINE(str(mensagem))
        raise PedidoInvalido(f"INE recusou o pedido: {mensagem}")
    return indicador


def _data_atualizacao(indicador: dict) -> str | None:
    return next((str(indicador[c]) for c in CAMPOS_DATA if indicador.get(c)), None)


def _periodos(meta: dict) -> list[str]:
    """Códigos de período (Dim1) por ordem cronológica, tirados dos metadados."""
    categorias = (meta.get("Dimensoes") or {}).get("Categoria_Dim") or []
    encontrados: dict[str, str] = {}
    for grupo in categorias:
        for valores in (grupo or {}).values():
            for c in valores or []:
                if str(c.get("dim_num")) == "1" and c.get("categ_cod"):
                    encontrados[str(c["categ_cod"])] = str(c.get("categ_ord") or c["categ_cod"])
    return sorted(encontrados, key=lambda cod: encontrados[cod])


_MES_CODIGO = re.compile(r"^S3A\d{6}$")
_MESES = {"março": 1, "marco": 1, "junho": 2, "setembro": 3, "dezembro": 4}


def _trimestre(rotulo: str) -> str:
    """'Junho de 2026' → '2026-Q2' (só meses de fim de trimestre)."""
    partes = rotulo.strip().split()
    if len(partes) != 3 or partes[1] != "de" or partes[0].lower() not in _MESES:
        raise RespostaInesperada(f"período {rotulo!r} não é um mês de fim de trimestre")
    return f"{partes[2]}-Q{_MESES[partes[0].lower()]}"


def _linhas(dados: dict, trimestral: bool = False, mes_na_dimensao: str | None = None) -> list[Linha]:
    """`mes_na_dimensao` (ex.: "dim_5"): indicadores anuais com o mês numa dimensão
    (óbitos e nascimentos por mês) passam a mensais: 2025 + mês 03 → "2025-03"."""
    linhas: list[Linha] = []
    for periodo, registos in dados.items():
        if trimestral:
            periodo = _trimestre(periodo)
        for reg in registos or []:
            dims = {
                k: str(v) for k, v in reg.items()
                if k not in CAMPOS_NAO_DIMENSAO and not k.endswith("_t") and k != "geodsg"
            }
            periodo_linha = periodo
            if mes_na_dimensao:
                mes = dims.pop(mes_na_dimensao, "")
                if not (mes.isdigit() and 1 <= int(mes) <= 12):
                    continue  # o total do ano ("T") não é um mês
                periodo_linha = f"{str(periodo).strip()[:4]}-{int(mes):02d}"
            sinal = str(reg.get("sinal_conv") or "").strip()
            descricao = str(reg.get("sinal_conv_desc") or "").lower()
            valor = para_numero(reg.get("valor"))
            linhas.append(
                Linha(
                    dimensoes=dims,
                    periodo_bruto=periodo_linha,
                    valor=valor,
                    provisorio=sinal in SINAIS_PROVISORIOS or "provis" in descricao or "prelimin" in descricao,
                    estimativa=sinal in SINAIS_ESTIMATIVA or "estimad" in descricao,
                    nulo=valor is None and (sinal == "-" or "nulo" in descricao),
                )
            )
    return linhas
