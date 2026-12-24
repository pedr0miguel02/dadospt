"""Quando vale a pena perguntar à fonte.

Todas as séries são verificadas várias vezes por dia, sem exceção:

- Eurostat e Banco de Portugal: em todas as execuções (de hora a hora nos dias úteis), através
  dos índices de atualização destas fontes (ver indice.py); só se descarregam os dados que mudaram.
- INE: todas as séries às 11h (hora a que o INE publica), às 14h e às 19h de Lisboa.
- Restantes fontes (BCE, OCDE, SNS, DGEG) e séries calculadas: em todas as execuções.
- Uma vez por semana, tudo de novo, ignorando os índices (revisões que um índice não mostre).

Se o índice de uma fonte falhar numa execução, usa-se para essa fonte a "janela de publicação"
(perguntar perto da data em que se espera o período seguinte).
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from . import periodos
from .indice import Indice
from .modelos import Definicao, Estado, FicheiroSerie

LISBOA = ZoneInfo("Europe/Lisbon")

BRUXELAS = ZoneInfo("Europe/Brussels")

ABERTURA_JANELA_DIAS = 3          # janela: começa 3 dias antes da data esperada (só sem índice)
# Nas fontes sem índice nem hora de publicação conhecida, pergunta-se em cada execução (de hora
# a hora nos dias úteis). 50 minutos e não 60, porque o GitHub não arranca as execuções sempre ao
# mesmo minuto.
INTERVALO_NA_JANELA = timedelta(minutes=50)

# Horas a que as fontes publicam (hora local da fonte).
#   Eurostat: a base de dados é atualizada às 11h e às 23h (hora de Bruxelas), segundo o próprio
#             Eurostat (página "Web services").
#   INE: publica às 11h (hora de Lisboa). Todas as séries do INE são verificadas logo a seguir às
#        11h e outra vez depois das 14h e das 19h, para apanhar atualizações fora de hora (as horas
#        das recolhas: ver .github/workflows/dados.yml; o INE às vezes só põe os valores de um
#        indicador na API depois das 11h). (O INE
#        não tem um índice de atualizações que se possa pedir de uma vez; verificar todas as
#        séries de hora a hora gastaria mais minutos do GitHub do que o plano gratuito tem.)
HORAS_DE_PUBLICACAO: dict[str, tuple[ZoneInfo, tuple[time, ...]]] = {
    "eurostat": (BRUXELAS, (time(11, 0), time(23, 0))),
    "ine": (LISBOA, (time(11, 0), time(14, 0), time(19, 0))),
}
# Margem depois da hora de publicação (a fonte demora uns minutos a pôr tudo disponível).
MARGEM_PUBLICACAO = timedelta(minutes=10)
MOTIVO_SEMANAL = "verificação semanal de revisões"
VARRIMENTO_REVISOES = timedelta(days=7)
TOLERANCIA_ATRASO_DIAS = {"diaria": 4, "semanal": 7, "mensal": 7, "trimestral": 14, "semestral": 21, "anual": 30, "letivo": 30}


def _ler_data_hora(texto: str | None) -> datetime | None:
    if not texto:
        return None
    return datetime.fromisoformat(texto.replace("Z", "+00:00"))


def publicou_desde(adaptador: str, desde: datetime, agora: datetime) -> bool | None:
    """Houve uma hora de publicação desta fonte entre `desde` e `agora` (com margem)?

    None quando não se sabe a que horas a fonte publica.
    """
    regra = HORAS_DE_PUBLICACAO.get(adaptador)
    if regra is None:
        return None
    zona, horas = regra
    limite = agora - MARGEM_PUBLICACAO
    dia = desde.astimezone(zona).date()
    while dia <= limite.astimezone(zona).date():
        for h in horas:
            momento = datetime.combine(dia, h, tzinfo=zona)
            if desde < momento <= limite:
                return True
        dia += timedelta(days=1)
    return False


def proxima_publicacao(d: Definicao, ultimo_periodo: str | None) -> date | None:
    """Data a partir da qual se espera o próximo período."""
    if ultimo_periodo is None:
        return None
    proximo = ultimo_periodo
    for _ in range(d.intervalo):
        proximo = periodos.seguinte(proximo, d.frequencia)
    return periodos.fim(proximo, d.frequencia) + timedelta(days=d.atraso_tipico_dias)


def deve_verificar(d: Definicao, f: FicheiroSerie | None, agora: datetime, ind: Indice | None = None) -> tuple[bool, str]:
    """Decide se esta execução deve perguntar à fonte. Devolve (sim/não, motivo)."""
    if f is None or f.datas.ultimo_periodo is None:
        return True, "primeira recolha"
    if f.estado in ("fonte_indisponivel", "validacao_falhou"):
        return True, "nova tentativa depois de uma falha"

    ultima = _ler_data_hora(f.datas.ultima_verificacao)
    if ultima is None or agora - ultima >= VARRIMENTO_REVISOES:
        return True, MOTIVO_SEMANAL
    if d.descontinuada:
        return False, "série descontinuada pela fonte: só a verificação semanal"

    adaptador = d.fonte.adaptador
    # Eurostat: o índice diz em que dia o dataset mudou; o Eurostat só atualiza às 11h e às 23h.
    if adaptador == "eurostat" and ind is not None and ind.eurostat is not None:
        dia = ind.eurostat.get(str(d.fonte.parametros.get("dataset") or "").lower())
        if dia is not None:
            zona, horas = HORAS_DE_PUBLICACAO["eurostat"]
            limite = agora - MARGEM_PUBLICACAO
            for h in horas:
                momento = datetime.combine(dia, h, tzinfo=zona)
                if ultima < momento <= limite:
                    return True, f"o Eurostat atualizou o conjunto de dados em {dia.isoformat()}"
            return False, "sem atualizações no Eurostat desde a última verificação"
    # BPstat: o índice diz quando mudaram as observações de cada série.
    if adaptador == "bpstat" and ind is not None and ind.bpstat is not None:
        quando = ind.bpstat.get(str(d.fonte.parametros.get("serie") or ""))
        if quando is not None:
            if quando > ultima:
                return True, f"o Banco de Portugal atualizou a série em {quando.isoformat()}"
            return False, "sem atualizações no Banco de Portugal desde a última verificação"
    # INE: todas as séries depois das 11h, das 14h e das 19h.
    if adaptador == "ine":
        if publicou_desde("ine", ultima, agora):
            return True, "verificação de todas as séries do INE (11h, 14h e 19h)"
        return False, "INE: já verificada depois da última hora de verificação"
    # Sem índice (Eurostat ou BPstat com o índice em falha, ou dataset fora do índice) e Banco
    # Mundial (indicadores anuais, sem índice de atualizações): janela de publicação. O que sair
    # antes da janela é apanhado pela verificação semanal.
    if adaptador in ("eurostat", "bpstat", "bancomundial"):
        return _pela_janela(d, f, ultima, agora)
    # Restantes fontes e séries calculadas: em todas as execuções.
    if agora - ultima >= INTERVALO_NA_JANELA:
        return True, "verificação de hora a hora"
    return False, "verificada há pouco"


def _pela_janela(d: Definicao, f: FicheiroSerie, ultima: datetime, agora: datetime) -> tuple[bool, str]:
    hoje = agora.astimezone(LISBOA).date()
    if d.frequencia == "diaria":
        if hoje.weekday() < 5 and ultima.astimezone(LISBOA).date() < hoje:
            return True, "série diária, ainda não verificada hoje"
        return False, "série diária já verificada hoje"
    esperada = proxima_publicacao(d, f.datas.ultimo_periodo)
    assert esperada is not None
    abertura = esperada - timedelta(days=ABERTURA_JANELA_DIAS)
    if hoje >= abertura:
        janela = f"dentro da janela de publicação (esperado a partir de {esperada.isoformat()})"
        publicou = publicou_desde(d.fonte.adaptador, ultima, agora)
        if publicou is None:
            if agora - ultima >= INTERVALO_NA_JANELA:
                return True, janela
            return False, "dentro da janela, mas verificada há pouco"
        if publicou:
            return True, f"{janela}; a fonte publicou desde a última verificação"
        return False, "dentro da janela, mas a fonte ainda não publicou desde a última verificação"
    return False, f"fora da janela; próximo período esperado a partir de {esperada.isoformat()}"


def estado_depois_de_verificar(d: Definicao, ultimo_periodo: str | None, agora: datetime) -> tuple[Estado, str | None]:
    """Depois de uma verificação bem-sucedida: está em dia ou atrasado?"""
    if ultimo_periodo is None:
        return "sem_dados", None
    if d.descontinuada:
        return "ok", "Série descontinuada pela fonte; mantida pelo histórico."
    esperada = proxima_publicacao(d, ultimo_periodo)
    assert esperada is not None
    hoje = agora.astimezone(LISBOA).date()
    limite = esperada + timedelta(days=TOLERANCIA_ATRASO_DIAS[d.frequencia])
    if hoje > limite:
        return "atrasado", f"Próxima publicação esperada a partir de {esperada.isoformat()}; ainda não disponível na fonte."
    return "ok", None
