"""Modelos de dados: a definição de uma série (catálogo) e o ficheiro guardado.

O catálogo diz O QUE queremos mostrar e ONDE ir buscar. O ficheiro guardado em
`data/series/<id>.json` é o que o site lê.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_serializer, model_validator

from . import periodos

_ID = re.compile(r"[a-z0-9][a-z0-9._-]{0,119}")
_SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")

Frequencia = Literal["diaria", "semanal", "mensal", "trimestral", "semestral", "anual", "letivo"]
Polaridade = Literal["mais_melhor", "menos_melhor", "alvo", "neutra"]
TipoValor = Literal["taxa", "nivel", "indice"]
# Com que período se compara o último valor no site. Em séries mensais ou
# trimestrais SEM ajuste sazonal, comparar com o período anterior mistura
# efeitos de calendário (ex.: subsídios de férias e de Natal nas remunerações);
# aí compara-se com o mesmo período do ano anterior, como faz a fonte.
Comparacao = Literal["periodo_anterior", "ano_anterior"]
Estado = Literal[
    "ok",                  # dados atuais e válidos
    "atrasado",            # passou a data esperada e a fonte ainda não publicou
    "fonte_indisponivel",  # não conseguimos falar com a fonte
    "validacao_falhou",    # a fonte respondeu, mas os dados novos foram rejeitados
    "sem_dados",           # ainda nunca recolhemos dados válidos
]
Tema = Literal[
    "economia", "comercio-externo", "turismo", "financas-publicas", "emprego-e-rendimentos", "protecao-social", "habitacao",
    "populacao", "europa", "empresas", "banca-e-credito", "mercados-financeiros", "regioes", "saude", "educacao",
    "energia-e-ambiente", "justica-e-seguranca", "ciencia-e-digital", "transportes",
    "cultura-e-desporto", "agricultura-e-pescas",
]


def agora_utc() -> datetime:
    return datetime.now(timezone.utc).replace(microsecond=0)


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


class Rigido(BaseModel):
    """Recusa campos desconhecidos: um erro de escrita no catálogo é apanhado logo."""

    model_config = ConfigDict(extra="forbid")


class Fonte(Rigido):
    """Onde e como ir buscar a série."""

    adaptador: Literal["ine", "bpstat", "eurostat", "bce", "ocde", "petroleo", "sns", "manual", "derivada", "bancomundial", "iefp", "enipssa"]
    entidade: str                     # nome a mostrar: "INE", "Banco de Portugal"...
    parametros: dict[str, Any]        # o pedido à fonte (código da série, filtros)
    seletor: dict[str, str] = Field(default_factory=dict)  # escolhe a série na resposta
    url_publica: str | None = None    # link para a série no site da fonte
    escala: float = 1.0               # ex.: 0.001 para passar de milhares a milhões
    # Como citar, nos termos da licença da fonte (o site acrescenta o período).
    # Inclui a designação oficial da série e qualquer modificação nossa.
    citacao: str | None = None
    # Aceita os valores que a fonte marca como estimativa (ficam assinalados no site). Só para
    # médias europeias que a fonte só publica estimadas em alguns anos (ver Variantes.com_estimativas).
    aceitar_estimativas: bool = False


class Referencia(Rigido):
    """Linha de referência no gráfico (ex.: objetivo de 2 % do BCE, média da UE = 100)."""

    valor: float
    rotulo: str


class Variantes(Rigido):
    """Gera uma série por valor de uma dimensão (países, regiões) a partir de uma entrada.

    Cada variante herda tudo da entrada e só muda o seletor e o rótulo. O id da
    variante é "<id da entrada>.<código em minúsculas>". Todas pertencem ao grupo
    com o id da entrada, que outras séries podem citar em `comparar_com`.
    """

    dimensao: str                     # chave do seletor que muda (ex.: geo, geocod)
    valores: dict[str, str]           # código → rótulo ("ES": "Espanha")
    titulo: str = "Comparar"          # título do grupo no site (ex.: "Europa")
    # As variantes são partes do total (origens, destinos, tipos de bens, setores, hospitais):
    # quando se escolhe uma, a linha do total sai do gráfico, para não se misturar com as partes.
    parte_do_total: bool = False
    incluir_base: bool = True         # a entrada base também é uma série
    # Sufixo do id quando o código da fonte difere do usado no resto do site
    # (ex.: o BCE usa GR e U2; o Eurostat e o site usam el e ea).
    sufixos: dict[str, str] = Field(default_factory=dict)
    # Códigos que a fonte deixou de publicar (ex.: GB no comércio do INE, até 2020): essas
    # variantes ficam pelo histórico e nunca são dadas como "atrasadas".
    descontinuadas: list[str] = Field(default_factory=list)
    # Nome de cada variante, com "{rotulo}" no lugar do rótulo (ex.: "Exportações de bens de
    # Portugal, destino: {rotulo}"). Sem ele, o nome é "<nome da entrada> (<rótulo>)".
    nome: str | None = None
    # Variantes em que se aceitam as estimativas da fonte, assinaladas como tal (ex.: a média
    # da UE que o Eurostat só publica estimada em alguns anos). Nunca países.
    com_estimativas: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _sufixos_validos(self) -> "Variantes":
        if self.nome is not None and "{rotulo}" not in self.nome:
            raise ValueError("'nome' das variantes tem de ter {rotulo}")
        for codigo in self.descontinuadas:
            if codigo not in self.valores:
                raise ValueError(f"'descontinuadas' tem {codigo!r}, que não é um dos valores das variantes")
        for codigo in self.com_estimativas:
            if codigo not in self.valores:
                raise ValueError(f"'com_estimativas' tem {codigo!r}, que não é um dos valores das variantes")
        for codigo, sufixo in self.sufixos.items():
            if codigo not in self.valores:
                raise ValueError(f"'sufixos.{codigo}' não é um dos valores das variantes")
            if not _ID.fullmatch(sufixo) or "." in sufixo:
                raise ValueError(f"sufixo inválido para {codigo}: {sufixo!r}")
        usados = [self.sufixos.get(c, c).lower() for c in self.valores]
        if len(set(usados)) != len(usados):
            raise ValueError("dois valores das variantes dariam o mesmo id")
        return self


class GrupoComparacao(BaseModel):
    titulo: str
    ids: list[str]
    parte_do_total: bool = False


class Vista(Rigido):
    """Outra forma de ver o mesmo indicador (ex.: variação em % ou índice)."""

    serie: str                        # id de outra série do catálogo
    rotulo: str                       # texto do botão no site ("Índice", "€/m²")


Agregacao = Literal["media", "fim", "soma"]

# Frequências que se podem pedir no gráfico, da mais alta para a mais baixa.
ORDEM_FREQ = ("mensal", "trimestral", "semestral", "anual")


class OutraFrequencia(Rigido):
    """Como mostrar o indicador numa frequência mais baixa do que a publicada.

    serie: série oficial da fonte para essa frequência (ex.: a taxa de crescimento anual do
        PIB publicada pelo Eurostat, em vez de uma média das taxas trimestrais). Se a série
        tiver uma frequência mais alta, junta-se com `metodo` (ex.: a taxa de variação média
        dos últimos 12 meses do IPC, tomada em dezembro, é a inflação média anual).
    metodo: sem `serie`, como juntar os valores da própria série; só quando o resultado é
        exato por definição (soma de fluxos, valor no fim do período de um stock, média de
        um índice ou de uma taxa cuja versão anual a fonte define como essa média).
    """

    serie: str | None = None
    metodo: Agregacao | None = None

    @model_validator(mode="after")
    def _algo(self) -> "OutraFrequencia":
        if self.serie is None and self.metodo is None:
            raise ValueError("indique 'serie', 'metodo' ou ambos (ou false, para não haver)")
        return self


class Validacao(Rigido):
    minimo: float | None = None
    maximo: float | None = None


class VersaoMapa(Rigido):
    """Versão anterior do mesmo indicador do INE (outra divisão territorial), para períodos mais antigos."""
    varcd: str
    dimensoes: dict[str, str] = Field(default_factory=dict)


class Distritos(Rigido):
    """Valores por distrito, do INE (ver pipeline/distritos.py)."""

    varcd: str
    dimensoes: dict[str, str] = Field(default_factory=dict)
    metodo: Literal["direto", "soma_concelhos"]
    citacao: str
    escala: float = 1.0
    anos: int | None = None
    # Unidade e casas decimais dos valores por distrito, quando diferem das do indicador
    # (ex.: o indicador em milhões de pessoas, os distritos em milhares).
    unidade: str | None = None
    casas: int | None = None
    # Só os 18 distritos do continente, conferidos com o total do continente (para indicadores
    # cujo valor principal é o do continente, como os incêndios rurais).
    continente: bool = False
    # Frequência dos dados por distrito: por omissão, a do indicador quando é anual ou por ano
    # letivo, e anual nos outros casos (os indicadores mensais e trimestrais têm, por concelho,
    # os totais do ano).
    frequencia: Literal["anual", "letivo"] | None = None
    # Versões anteriores do mesmo indicador por concelho (só com soma_concelhos: os códigos dos
    # concelhos não mudam entre versões das NUTS), para os anos que a versão atual não tem.
    anteriores: list[VersaoMapa] = Field(default_factory=list)


# Quantos períodos guardar nos mapas e nos distritos, quando a definição não diz
PERIODOS_POR_FREQUENCIA = {"anual": 30, "letivo": 30, "semestral": 20, "trimestral": 40, "mensal": 36}


class Mapa(Rigido):
    """Valores por concelho ou por região NUTS (secção «Por concelho» ou «Por região»): um
    indicador do INE com esse detalhe, tal como publicado (ver pipeline/mapas.py)."""
    varcd: str
    dimensoes: dict[str, str] = Field(default_factory=dict)
    nivel: Literal["concelho", "nuts3", "nuts2"]
    # O que o mapa mostra, quando não é o próprio indicador (ex.: o saldo natural em percentagem
    # da população, para se poderem comparar concelhos de tamanhos diferentes).
    nome: str | None = None
    citacao: str
    escala: float = 1.0
    anos: int | None = None
    # Versões anteriores (da mais recente para a mais antiga): cada período vem da versão mais
    # recente que o tem. Só em mapas por concelho, cujos códigos não mudam com a divisão NUTS.
    anteriores: list[VersaoMapa] = Field(default_factory=list)
    unidade: str | None = None
    casas: int | None = None
    continente: bool = False
    frequencia: Literal["anual", "letivo", "trimestral", "mensal", "semestral"] | None = None
    # Parte das áreas com valor para um período entrar (ex.: só os concelhos com hospital têm camas).
    cobertura: float = Field(default=0.9, gt=0, le=1)


class Definicao(Rigido):
    """Uma entrada do catálogo."""

    id: str
    slug: str | None = None           # só séries com página própria têm slug
    nome: str
    pergunta: str | None = None
    tema: Tema
    comparacoes: list[str] = Field(default_factory=list)  # ids de séries para comparar
    rotulo: str = "Portugal"          # nome curto na legenda do gráfico
    # Nome da linha principal quando o gráfico a compara com outras categorias do mesmo lugar
    # (ex.: "Velhice" ao lado da saúde e da educação), em vez de só o lugar ("Portugal").
    rotulo_categoria: str | None = None
    explicacao: str | None = None     # o que é, em linguagem simples
    como_ler: str | None = None       # o que significa o número
    # Como ler quando o leitor escolhe no gráfico uma frequência mais baixa do que a publicada
    # (ex.: anual num indicador trimestral). Sem isto, mostra-se o como_ler.
    como_ler_agregado: str | None = None
    unidade: str
    casas: int | None = None          # casas decimais a mostrar (por omissão, pela unidade)
    # Como juntar valores para uma frequência menor (mensal → trimestral → anual):
    # media (taxas, médias), fim (stocks: valor no fim do período), soma (fluxos).
    # Sem agregacao, o site não oferece outras frequências.
    agregacao: Agregacao | None = None
    # Exceções à agregacao, por frequência: a série oficial dessa frequência, outro método, ou
    # false (não se mostra: a fonte não publica e não se pode calcular com exatidão).
    frequencias: dict[Literal["trimestral", "semestral", "anual"], OutraFrequencia | Literal[False]] = Field(default_factory=dict)
    # Texto do botão desta série quando a página tem outras vistas (por omissão, a unidade).
    rotulo_vista: str | None = None
    # Os valores são taxas de variação (ex.: inflação, crescimento do PIB): no site, a seta
    # compara a taxa com a do período de comparação ("face à taxa do mês anterior").
    taxa_de_variacao: bool = False
    # Quebras de série que a fonte documenta mas não assinala nos dados (períodos a partir dos
    # quais o método mudou); juntam-se às assinaladas pela fonte.
    quebras: list[str] = Field(default_factory=list)
    # Dizer "melhorou/piorou" mesmo quando há uma quebra de série entre os dois últimos valores
    # (decisão editorial; o site continua a assinalar a mudança de método).
    avaliar_apesar_da_quebra: bool = False
    # Séries publicadas de N em N períodos (ex.: o inquérito à estrutura dos ganhos, de 4 em 4
    # anos): o próximo valor espera-se N períodos depois e os anos pelo meio não são lacunas.
    intervalo: int = Field(default=1, ge=1)
    referencia: Referencia | None = None
    variantes: Variantes | None = None
    comparar_com: list[str] = Field(default_factory=list)  # ids de grupos (entradas com variantes)
    # Séries a deixar de fora desses grupos (ex.: num grupo com todas as funções da despesa
    # pública, a da própria página).
    comparar_sem: list[str] = Field(default_factory=list)
    grupo: str | None = None          # preenchido nas variantes geradas
    vistas: list[Vista] = Field(default_factory=list)  # outras formas de ver o indicador
    distritos: Distritos | None = None  # valores por distrito (secção «Por distrito»)
    mapa: Mapa | None = None            # valores por concelho ou região NUTS (secção «Por concelho»)
    # A fonte deixou de atualizar esta série (ex.: geografia antiga); fica pelo
    # histórico e nunca é dada como "atrasada".
    descontinuada: bool = False
    grupos_comparacao: list[GrupoComparacao] = Field(default_factory=list)  # resolvido ao carregar
    tipo_valor: TipoValor             # taxa → variações em pp; nível/índice → em %
    frequencia: Frequencia
    ajustada_sazonalidade: bool = False
    comparacao: Comparacao = "periodo_anterior"
    polaridade: Polaridade
    alvo: float | None = None
    atraso_tipico_dias: int = Field(ge=0)
    fonte: Fonte
    validacao: Validacao = Field(default_factory=Validacao)
    por_confirmar: bool = True        # True até a Fase 0 confirmar código e formato
    notas: str | None = None

    @field_validator("id")
    @classmethod
    def _id_simples(cls, v: str) -> str:
        # O id dá o nome ao ficheiro em data/series/: só ASCII simples, sem "..".
        if not _ID.fullmatch(v) or ".." in v:
            raise ValueError("id só pode ter minúsculas, números, '.', '-' e '_'")
        return v

    @field_validator("slug")
    @classmethod
    def _slug_simples(cls, v: str | None) -> str | None:
        # O slug dá o endereço da página: /indicadores/<slug>.
        if v is not None and not _SLUG.fullmatch(v):
            raise ValueError("slug só pode ter minúsculas, números e '-' (ex.: 'pib-real')")
        return v

    @model_validator(mode="after")
    def _alvo_coerente(self) -> "Definicao":
        if self.polaridade == "alvo" and self.alvo is None:
            raise ValueError("polaridade 'alvo' exige o campo 'alvo'")
        return self

    @model_validator(mode="after")
    def _frequencias_mais_baixas(self) -> "Definicao":
        if self.frequencias and self.frequencia not in ORDEM_FREQ:
            raise ValueError("'frequencias' só se aplica a séries mensais, trimestrais ou semestrais")
        for f in self.frequencias:
            if self.frequencia in ORDEM_FREQ and ORDEM_FREQ.index(f) <= ORDEM_FREQ.index(self.frequencia):
                raise ValueError(f"'frequencias.{f}' não é mais baixa do que a frequência da série ({self.frequencia})")
        return self

    @model_validator(mode="after")
    def _confirmada_tem_citacao(self) -> "Definicao":
        # As licenças (INE CC BY 4.0, Eurostat, BCE, Banco de Portugal) exigem a fonte
        # identificada: uma série confirmada sem citação não pode ir para o site.
        if not self.por_confirmar and not (self.fonte.citacao or "").strip():
            raise ValueError("série confirmada sem 'fonte.citacao'")
        return self


class Observacao(BaseModel):
    periodo: str
    valor: float | None               # None = a fonte não tem valor (nunca zero)
    provisorio: bool = False
    visto_pela_1a_vez: str | None = None
    # Quebra de série: a partir deste período a fonte mudou o método (Eurostat "b",
    # ou duas versões juntas sem períodos em comum). Não se compara por cima dela.
    quebra: bool = False
    # A fonte marca o valor como estimativa (só nas séries com Fonte.aceitar_estimativas).
    estimativa: bool = False

    @model_serializer(mode="wrap")
    def _sem_quebra_falsa(self, seguinte):  # type: ignore[no-untyped-def]
        dados = seguinte(self)
        # Quase todas as observações: poupa espaço nos ficheiros.
        for campo in ("quebra", "estimativa"):
            if not dados.get(campo):
                dados.pop(campo, None)
        return dados


class Revisao(BaseModel):
    periodo: str
    valor_anterior: float | None
    valor_novo: float | None
    detetada_em: str


class Datas(BaseModel):
    ultimo_periodo: str | None = None
    publicado_pela_fonte: str | None = None   # só se a fonte o indicar
    recolhido_em: str | None = None           # quando aceitámos dados novos
    ultima_verificacao: str | None = None     # última vez que a fonte respondeu
    ultima_tentativa: str | None = None       # última vez que tentámos (com ou sem sucesso)
    proxima_publicacao_esperada: str | None = None
    # Primeira de uma sequência de tentativas falhadas (vazio quando a última correu bem).
    # Serve para só dar o alerta quando uma falha dura, e não por um soluço da fonte.
    falha_desde: str | None = None
    # Dia da primeira recolha: o indicador entrou no site. Enquanto recolhido_em for desse dia, a
    # última mudança foi a entrada no site e não uma publicação da fonte (o site não a dá como
    # novidade nas atualizações recentes nem na página Hoje).
    entrou_no_site: str | None = None
    # Desde quando a fonte deixou de publicar os períodos mais recentes que o site tem (vazio quando os publica).
    # Se durar (executar.DIAS_ATE_RETIRAR), a fonte retirou-os mesmo e eles saem do site.
    retirado_desde: str | None = None

    @model_serializer(mode="wrap")
    def _sem_falha_vazia(self, handler: Any) -> dict[str, Any]:
        # Sem falha em curso, o campo não se escreve: os ficheiros ficam como estavam.
        dados = handler(self)
        for campo in ("falha_desde", "entrou_no_site", "retirado_desde"):
            if dados.get(campo) is None:
                dados.pop(campo, None)
        return dados


class FicheiroSerie(BaseModel):
    """O que fica em data/series/<id>.json e o que o site lê."""

    id: str
    slug: str | None
    nome: str
    pergunta: str | None
    tema: str
    comparacoes: list[str] = Field(default_factory=list)
    grupos_comparacao: list[GrupoComparacao] = Field(default_factory=list)
    rotulo: str = "Portugal"
    rotulo_categoria: str | None = None
    explicacao: str | None = None
    como_ler: str | None = None
    como_ler_agregado: str | None = None
    vistas: list[dict] = Field(default_factory=list)
    unidade: str
    casas: int | None = None
    agregacao: str | None = None
    frequencias: dict[str, Any] = Field(default_factory=dict)
    rotulo_vista: str | None = None
    taxa_de_variacao: bool = False
    quebras: list[str] = Field(default_factory=list)
    avaliar_apesar_da_quebra: bool = False
    referencia: dict | None = None
    tipo_valor: str
    frequencia: str
    ajustada_sazonalidade: bool
    comparacao: str = "periodo_anterior"
    polaridade: str
    alvo: float | None
    fonte: dict[str, Any]
    datas: Datas = Field(default_factory=Datas)
    estado: Estado = "sem_dados"
    mensagem_estado: str | None = None
    observacoes: list[Observacao] = Field(default_factory=list)
    revisoes: list[Revisao] = Field(default_factory=list)
    # Impressão digital do pedido à fonte na última recolha (ver armazenamento.assinatura).
    assinatura_fonte: str | None = None

    def ordenar(self) -> None:
        self.observacoes.sort(key=lambda o: periodos.chave(o.periodo, self.frequencia))

    @classmethod
    def novo(cls, d: Definicao) -> "FicheiroSerie":
        return cls(
            id=d.id, slug=d.slug, nome=d.nome, pergunta=d.pergunta, tema=d.tema,
            comparacoes=d.comparacoes, unidade=d.unidade, tipo_valor=d.tipo_valor, frequencia=d.frequencia,
            grupos_comparacao=d.grupos_comparacao, rotulo=d.rotulo, rotulo_categoria=d.rotulo_categoria, explicacao=d.explicacao, como_ler=d.como_ler,
            como_ler_agregado=d.como_ler_agregado,
            casas=d.casas, agregacao=d.agregacao, frequencias=_frequencias(d), rotulo_vista=d.rotulo_vista,
            taxa_de_variacao=d.taxa_de_variacao, quebras=d.quebras, avaliar_apesar_da_quebra=d.avaliar_apesar_da_quebra,
            referencia=d.referencia.model_dump() if d.referencia else None,
            vistas=[v.model_dump() for v in d.vistas],
            ajustada_sazonalidade=d.ajustada_sazonalidade, comparacao=d.comparacao, polaridade=d.polaridade,
            alvo=d.alvo, fonte=_fonte_publica(d, None),
        )

    def atualizar_metadados(self, d: Definicao) -> None:
        """O catálogo manda nos metadados; os dados e as datas ficam."""
        self.slug, self.nome, self.pergunta, self.tema = d.slug, d.nome, d.pergunta, d.tema
        self.comparacoes = d.comparacoes
        self.grupos_comparacao = d.grupos_comparacao
        self.rotulo, self.explicacao, self.como_ler = d.rotulo, d.explicacao, d.como_ler
        self.rotulo_categoria = d.rotulo_categoria
        self.como_ler_agregado = d.como_ler_agregado
        self.vistas = [v.model_dump() for v in d.vistas]
        self.casas, self.agregacao = d.casas, d.agregacao
        self.frequencias, self.rotulo_vista = _frequencias(d), d.rotulo_vista
        self.taxa_de_variacao, self.quebras = d.taxa_de_variacao, d.quebras
        self.avaliar_apesar_da_quebra = d.avaliar_apesar_da_quebra
        self.referencia = d.referencia.model_dump() if d.referencia else None
        self.unidade, self.tipo_valor, self.frequencia = d.unidade, d.tipo_valor, d.frequencia
        self.ajustada_sazonalidade, self.comparacao, self.polaridade, self.alvo = (
            d.ajustada_sazonalidade, d.comparacao, d.polaridade, d.alvo,
        )
        self.fonte = _fonte_publica(d, self.datas.ultimo_periodo)


def _frequencias(d: Definicao) -> dict[str, Any]:
    return {f: (False if v is False else v.model_dump(exclude_none=True)) for f, v in d.frequencias.items()}


def _fonte_publica(d: Definicao, ultimo_periodo: str | None) -> dict[str, Any]:
    publica: dict[str, Any] = {
        "entidade": d.fonte.entidade,
        "url": d.fonte.url_publica,
        "citacao": d.fonte.citacao,
        "codigo": d.fonte.parametros,
    }
    valor = url_do_valor(d, ultimo_periodo)
    if valor:
        publica["url_valor"] = valor
    if d.fonte.escala != 1.0:
        publica["escala"] = d.fonte.escala
    return publica


def url_do_valor(d: Definicao, ultimo_periodo: str | None = None) -> str | None:
    """Ligação que abre na fonte só esta série, já filtrada, com o último valor publicado.

    INE: a API sem período (Dim1) devolve só o último período, com os nomes das escolhas.
    Eurostat: a API com os filtros da série, desde o último período que o site tem (o "último
    período" do Eurostat é o do conjunto de dados, que pode ainda não ter o valor de Portugal).
    Banco de Portugal: a página da própria série no BPstat.
    Banco Mundial: a API do indicador para o país e o ano do último valor.
    As outras fontes já têm na ligação principal a série exata (BCE, OCDE) ou não têm uma
    ligação por série (SNS, DGEG, séries calculadas).
    """
    from urllib.parse import urlencode

    p, sel = d.fonte.parametros, d.fonte.seletor
    if d.fonte.adaptador == "eurostat" and p.get("dataset"):
        pares: list[tuple[str, str]] = [("lang", "EN")]
        filtros = p.get("filtros") or {}
        for dim, v in filtros.items():
            if dim in sel:
                pares.append((dim, str(sel[dim])))
            else:
                for x in v if isinstance(v, list) else [v]:
                    pares.append((dim, str(x)))
        # Escolhas que o pedido não filtra (vêm todas na resposta) mas que identificam a série.
        pares += [(dim, str(v)) for dim, v in sel.items() if dim not in filtros]
        pares.append(("sinceTimePeriod", ultimo_periodo) if ultimo_periodo else ("lastTimePeriod", "1"))
        return f"https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{p['dataset']}?" + urlencode(pares)
    if d.fonte.adaptador == "ine" and p.get("varcd"):
        dims = {k: str(v) for k, v in (p.get("dimensoes") or {}).items() if k != "Dim1"}
        for k, v in sel.items():
            if k == "geocod":
                dims["Dim2"] = str(v)
            elif k.startswith("dim_") and k[4:].isdigit():
                dims[f"Dim{k[4:]}"] = str(v)
        pares = [("op", "2"), ("varcd", str(p["varcd"])), ("lang", "PT"), *sorted(dims.items())]
        return "https://www.ine.pt/ine/json_indicador/pindica.jsp?" + urlencode(pares)
    if d.fonte.adaptador == "bpstat" and p.get("serie"):
        return f"https://bpstat.bportugal.pt/serie/{p['serie']}"
    if d.fonte.adaptador == "bancomundial" and p.get("indicador") and sel.get("pais"):
        pares = [("format", "json")] + ([("date", ultimo_periodo)] if ultimo_periodo else [("mrnev", "1")])
        return f"https://api.worldbank.org/v2/country/{sel['pais']}/indicator/{p['indicador']}?" + urlencode(pares)
    return None
