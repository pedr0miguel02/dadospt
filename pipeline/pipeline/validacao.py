"""Regras que os dados novos têm de cumprir antes de serem aceites.

Erros bloqueiam: os ficheiros antigos ficam intactos.
Avisos não bloqueiam: ficam no relatório para alguém olhar.
"""

from __future__ import annotations

import math
import statistics
from dataclasses import dataclass, field

from . import periodos
from .modelos import Definicao, Observacao

# Uma resposta com menos de 90 % dos períodos que já tínhamos é suspeita
# (a fonte pode ter devolvido só uma parte).
FRACAO_MINIMA_PERIODOS = 0.9
# Valores comuns a antigos e novos: se a razão típica for >= 10 ou <= 0,1,
# a unidade ou a escala mudou (ex.: milhares lidos como milhões).
FATOR_ESCALA = 10.0
# Variação mais recente acima de N desvios-padrão das variações históricas.
SIGMAS_SALTO = 6.0
# Revisão de um valor passado acima deste peso relativo gera aviso.
REVISAO_RELATIVA_AVISO = 0.10
REVISAO_TAXA_PP_AVISO = 0.5


@dataclass
class ResultadoValidacao:
    erros: list[str] = field(default_factory=list)
    avisos: list[str] = field(default_factory=list)

    @property
    def aceite(self) -> bool:
        return not self.erros


def validar(
    d: Definicao,
    novas: list[Observacao],
    antigas: list[Observacao],
    estimados: set[str] | frozenset[str] = frozenset(),
) -> ResultadoValidacao:
    """`estimados`: períodos que a fonte publica só como estimativa (não contam como em falta)."""
    r = ResultadoValidacao()
    freq = d.frequencia

    # 1. Estrutura -------------------------------------------------------------
    if not novas:
        r.erros.append("a fonte não devolveu observações")
        return r
    vistos: set[str] = set()
    for o in novas:
        if not periodos.valido(o.periodo, freq):
            r.erros.append(f"período inválido para frequência {freq}: {o.periodo!r}")
        if o.periodo in vistos:
            r.erros.append(f"período repetido na resposta: {o.periodo}")
        vistos.add(o.periodo)
        if o.valor is not None and (math.isnan(o.valor) or math.isinf(o.valor)):
            r.erros.append(f"valor não numérico em {o.periodo}")
    if r.erros:
        return r
    if all(o.valor is None for o in novas):
        r.erros.append("todas as observações estão vazias")
        return r

    # 2. Resposta íntegra ------------------------------------------------------
    antigos_com_valor = [o for o in antigas if o.valor is not None]
    novos_com_valor = [o for o in novas if o.valor is not None]
    # (um período que a fonte passou a dar só como estimativa veio na resposta: não conta como perdido)
    so_estimados = {o.periodo for o in antigos_com_valor} & set(estimados)
    if antigos_com_valor and len(novos_com_valor) + len(so_estimados) < FRACAO_MINIMA_PERIODOS * len(antigos_com_valor):
        r.erros.append(
            f"a resposta encolheu: {len(novos_com_valor)} valores contra "
            f"{len(antigos_com_valor)} já guardados"
        )

    # 3. Intervalo plausível ---------------------------------------------------
    for o in novos_com_valor:
        assert o.valor is not None
        if d.validacao.minimo is not None and o.valor < d.validacao.minimo:
            r.erros.append(f"{o.periodo}: {o.valor} abaixo do mínimo plausível {d.validacao.minimo}")
        if d.validacao.maximo is not None and o.valor > d.validacao.maximo:
            r.erros.append(f"{o.periodo}: {o.valor} acima do máximo plausível {d.validacao.maximo}")

    # 4. Escala ----------------------------------------------------------------
    antigos_por_periodo = {o.periodo: o.valor for o in antigos_com_valor}
    razoes = [
        abs(o.valor / antigos_por_periodo[o.periodo])  # type: ignore[operator]
        for o in novos_com_valor
        if antigos_por_periodo.get(o.periodo) not in (None, 0)
        and o.valor != 0
    ]
    if len(razoes) >= 3:
        mediana = statistics.median(razoes)
        if mediana >= FATOR_ESCALA or mediana <= 1 / FATOR_ESCALA:
            r.erros.append(f"mudança de escala provável (razão típica novo/antigo = {mediana:.3g})")

    # 5. Sequência -------------------------------------------------------------
    # Um período que a fonte só tem como estimativa não está em falta: a fonte
    # publicou-o, mas nós só mostramos valores oficiais (ex.: o Eurostat marca
    # vários anos de um país como estimativas e publica o ano seguinte como oficial).
    # Numa série publicada de N em N períodos, os períodos pelo meio não são lacunas.
    em_falta = [] if d.intervalo > 1 else [p for p in periodos.lacunas([o.periodo for o in novas], freq) if p not in estimados]
    if em_falta:
        ultimo_antigo = (
            max((o.periodo for o in antigas), key=lambda p: periodos.chave(p, freq)) if antigas else None
        )
        # Sem dados antigos, tudo é histórico. Com dados antigos, um buraco depois
        # do último período que já tínhamos indica uma resposta incompleta.
        depois_do_ultimo = [
            p for p in em_falta
            if ultimo_antigo is not None and periodos.chave(p, freq) > periodos.chave(ultimo_antigo, freq)
        ]
        if freq == "anual" and len(depois_do_ultimo) == 1:
            # Nos dados anuais, UM ano sem valor seguido de um ano com valor é uma falta da própria
            # fonte, não uma resposta cortada (caso real, Eurostat, dez. 2026: as autoestradas da
            # Alemanha com 2025 e sem 2024). Aceita-se, com aviso. Mais anos seguidos em falta
            # continuam a ser erro: costuma ser uma série publicada de N em N anos sem "intervalo".
            r.avisos.append(f"a fonte não tem valor para {', '.join(depois_do_ultimo[:5])} (ano sem valor entre anos com valor)")
        elif depois_do_ultimo:
            r.erros.append(f"faltam períodos recentes: {', '.join(depois_do_ultimo[:5])}")
        historicos = [p for p in em_falta if p not in depois_do_ultimo]
        if historicos:
            r.avisos.append(f"{len(historicos)} período(s) em falta no histórico (ex.: {historicos[0]})")

    # 6. Saltos e revisões (só avisos) -----------------------------------------
    ordenadas = sorted(novos_com_valor, key=lambda o: periodos.chave(o.periodo, freq))
    variacoes = [b.valor - a.valor for a, b in zip(ordenadas, ordenadas[1:])]  # type: ignore[operator]
    if len(variacoes) >= 12:
        historico, ultima = variacoes[:-1], variacoes[-1]
        desvio = statistics.pstdev(historico)
        if desvio > 0 and abs(ultima - statistics.fmean(historico)) > SIGMAS_SALTO * desvio:
            r.avisos.append(f"variação invulgar no último período ({ordenadas[-1].periodo})")
    for o in novos_com_valor:
        anterior = antigos_por_periodo.get(o.periodo)
        if anterior is None or o.valor is None:
            continue
        diferenca = abs(o.valor - anterior)
        if d.tipo_valor == "taxa":
            # Em taxas, uma revisão mede-se em pontos percentuais, não em %.
            grande = diferenca > REVISAO_TAXA_PP_AVISO
        else:
            grande = anterior != 0 and diferenca / abs(anterior) > REVISAO_RELATIVA_AVISO
        if grande:
            r.avisos.append(f"revisão grande em {o.periodo}: {anterior} → {o.valor}")

    return r
