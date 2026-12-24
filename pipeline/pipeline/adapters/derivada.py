"""Séries que juntam versões sucessivas da mesma série oficial.

O site só mostra valores publicados pelas fontes: aqui não se calcula nenhum valor
novo. O único método é juntar versões da mesma estatística que a fonte publica em
indicadores diferentes (ex.: o INE mudou a classificação geográfica em 2023 e passou
a publicar a série noutro indicador).

Métodos (parâmetro `metodo`):

    encadear
        Usa a versão nova onde existe e a antiga antes disso. Só aceita se, nos
        períodos em comum, os valores coincidirem (diferença ≤ 0,5 %): assim
        garante-se que é a mesma série e não duas coisas diferentes.
        Parâmetros: series (lista de ids, da mais antiga para a mais nova).
        Com `quebra: true`, aceita uma versão nova que começa depois da antiga
        acabar (sem períodos em comum, quando a fonte mudou o método) e marca o
        primeiro período da nova como quebra de série: o site mostra a mudança
        e nunca compara valores por cima dela. Com `contiguas: true`, aceita
        versões sem períodos em comum SEM quebra, quando a fonte diz que é a
        mesma estatística (ex.: o INE publica os óbitos do ano corrente num
        indicador à parte, que continua o anterior).
        Com `juncoes: {id: tipo}`, diz-se versão a versão como é que a versão `id`
        continua as anteriores (o que está em `juncoes` prevalece sobre `quebra`
        e `contiguas`):
          contigua  sem períodos em comum, começa depois de a anterior acabar,
                    sem quebra (a mesma estatística, só mudou o indicador);
          revista   tem períodos em comum, o primeiro coincide (prova que é a
                    mesma série) e os seguintes podem diferir porque a fonte os
                    reviu: vale a versão nova;
          quebra    a fonte mudou o método ou a base: da versão anterior só se
                    usam os períodos antes de a nova começar, e o primeiro
                    período da nova fica marcado como quebra de série.
"""

from __future__ import annotations

from pathlib import Path

from ..modelos import FicheiroSerie, Observacao
from ..rede import Cliente, PedidoInvalido
from . import Contexto, Linha, RespostaInesperada, Tabela

METODOS = {"encadear"}
TOLERANCIA_ENCADEAR = 0.005


def _ficheiro(contexto: Contexto, serie_id: str) -> FicheiroSerie:
    """Uma série de origem: da execução em curso ou, em alternativa, do disco."""
    if contexto.series and serie_id in contexto.series:
        return contexto.series[serie_id]
    caminho = Path(contexto.pasta_catalogo).parent / "data" / "series" / f"{serie_id}.json"
    if not caminho.exists():
        raise RespostaInesperada(f"série de origem {serie_id} ainda sem dados")
    return FicheiroSerie.model_validate_json(caminho.read_text(encoding="utf-8"))


def _serie(contexto: Contexto, serie_id: str) -> list[Observacao]:
    return _ficheiro(contexto, serie_id).observacoes


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    metodo = parametros.get("metodo")
    if metodo not in METODOS:
        raise PedidoInvalido(f"método de derivação desconhecido: {metodo!r}")
    juncoes = {str(k): str(v) for k, v in (parametros.get("juncoes") or {}).items()}
    ids = [str(s) for s in parametros["series"]]
    desconhecidas = [k for k, v in juncoes.items() if k not in ids[1:] or v not in TIPOS_JUNCAO]
    if desconhecidas:
        raise PedidoInvalido(f"junções inválidas: {', '.join(desconhecidas)}")
    return _encadear(contexto, ids, bool(parametros.get("quebra")), bool(parametros.get("contiguas")), juncoes)


TIPOS_JUNCAO = {"contigua", "revista", "quebra"}


def _coincide(a: Observacao, b: Observacao) -> bool:
    return abs(a.valor - b.valor) <= TOLERANCIA_ENCADEAR * max(1.0, abs(b.valor))  # type: ignore[operator]


def _encadear(
    contexto: Contexto, ids: list[str], quebra: bool = False, contiguas: bool = False,
    juncoes: dict[str, str] | None = None,
) -> Tabela:
    juntas: dict[str, Observacao] = {}
    # A data de publicação é a da versão que traz o período mais recente (a da fonte, não uma conta do site)
    publicado: str | None = None
    ultimo = ""
    for sid in ids:
        origem = _ficheiro(contexto, sid)
        novas = {o.periodo: o for o in origem.observacoes if o.valor is not None}
        if novas and max(novas) >= ultimo:
            ultimo = max(novas)
            publicado = origem.datas.publicado_pela_fonte
        comuns = sorted(p for p in novas if p in juntas)
        tipo = (juncoes or {}).get(sid)
        if tipo and juntas and novas:
            _juntar(sid, tipo, juntas, novas, comuns)
            continue
        diferentes = [p for p in comuns if not _coincide(novas[p], juntas[p])]
        if diferentes:
            raise RespostaInesperada(
                f"as versões não coincidem nos períodos em comum ({', '.join(diferentes[:4])}): "
                "não são a mesma série, não se juntam"
            )
        if juntas and novas and not comuns:
            if not (quebra or contiguas):
                raise RespostaInesperada(
                    f"a versão {sid} não tem períodos em comum com a anterior: não há como confirmar "
                    "que é a mesma série (use quebra: true se a fonte mudou o método)"
                )
            primeiro = min(novas)
            if primeiro <= max(juntas):
                raise RespostaInesperada(f"a versão {sid} sobrepõe-se à anterior sem períodos em comum")
            if quebra:
                novas[primeiro] = novas[primeiro].model_copy(update={"quebra": True})
        juntas.update(novas)
    if not juntas:
        raise RespostaInesperada("séries de origem sem dados")
    linhas = [
        Linha(dimensoes={}, periodo_bruto=p, valor=o.valor, provisorio=o.provisorio, quebra=o.quebra)
        for p, o in sorted(juntas.items())
    ]
    return Tabela(linhas=linhas, atualizado_em=publicado, url=None, bruto=None)


def _juntar(sid: str, tipo: str, juntas: dict[str, Observacao], novas: dict[str, Observacao], comuns: list[str]) -> None:
    """Acrescenta a versão `sid` às anteriores segundo o tipo de junção declarado."""
    primeiro = min(novas)
    if tipo == "contigua":
        if comuns or primeiro <= max(juntas):
            raise RespostaInesperada(f"a versão {sid} não começa depois de a anterior acabar: não é contígua")
    elif tipo == "revista":
        if not comuns:
            raise RespostaInesperada(f"a versão {sid} não tem períodos em comum com a anterior: não pode ser revista")
        if not _coincide(novas[comuns[0]], juntas[comuns[0]]):
            raise RespostaInesperada(
                f"a versão {sid} não coincide com a anterior no primeiro período em comum ({comuns[0]}): "
                "não é a mesma série revista"
            )
    else:  # quebra
        for p in [p for p in juntas if p >= primeiro]:
            del juntas[p]
        novas[primeiro] = novas[primeiro].model_copy(update={"quebra": True})
    juntas.update(novas)
