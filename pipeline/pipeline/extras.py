"""Recolhas que não são séries do catálogo, todas num só comando (python -m pipeline extras).

Cada uma corre à parte: se uma falhar ou passar do seu limite de tempo, fica a versão anterior dos seus dados e as outras continuam.
"""

from __future__ import annotations

import inspect
import json
import re
import signal
import time
from collections.abc import Callable
from contextlib import contextmanager
from datetime import datetime
from importlib import import_module
from pathlib import Path
from types import ModuleType
from zoneinfo import ZoneInfo

LIMITE_POR_RECOLHA = 12 * 60  # segundos
CATALOGO_INE = Path(__file__).resolve().parents[2] / "catalogo" / "ine-indicadores.json"

# módulo: o que recolhe
RECOLHAS = {
    "presidentes_camaras": "Presidentes de câmara (DGAL, Portal Autárquico)",
    "servicos_publicos": "Lojas do Cidadão e Espaços Cidadão (ARTE)",
    "migracoes": "Migrações (Eurostat)",
    "orcamento_estado": "Orçamento do Estado aprovado (Entidade Orçamental)",
    "aguas_balneares": "Águas balneares por concelho (INE)",
    "mundo": "Portugal no mundo (Banco Mundial)",
    "orcamento_ue": "Orçamento da União Europeia, país a país (Comissão Europeia)",
    "jovens_casa": "Os jovens e a casa (Eurostat e BCE)",
    "combustiveis": "Preços dos combustíveis por posto (DGEG)",
    "saude_hospitais": "Hospitais do SNS (Portal da Transparência)",
    "diario_republica": "Diário da República, 1.ª série",
    "taxas_legais": "Taxas do IMT e do imposto do selo (Portal das Finanças)",
    "albufeiras": "Armazenamento nas albufeiras (APA, boletim semanal)",
    "inflacao_classes": "Inflação por classe de despesa (Eurostat)",
    "coeficiente_rendas": "Coeficiente de atualização das rendas (Diário da República, 2.ª série)",
    "bce_taxas": "Taxas de juro do BCE já decididas, por entrar em vigor (BCE)",
    "alojamento_local": "Alojamento local (Turismo de Portugal, RNAL)",
    "qualidade_ar": "Qualidade do ar por estação (APA, pela Agência Europeia do Ambiente)",
    "observacoes": "O tempo medido nas estações (IPMA)",
    "desemprego_registado": "Desemprego registado por concelho (IEFP)",
    "praias": "Praias com Bandeira Azul (Turismo de Portugal)",
    "redes_transportes": "Metro de Lisboa e Metro do Porto: linhas, traçados, estações e horário (GTFS)",
    "comboios": "Horário dos comboios da CP e da Fertagus (GTFS)",
    "aeroportos": "Passageiros, voos e carga de cada aeroporto (Eurostat)",
    "espaco_aereo": "Voos por dia nas regiões de informação de voo de Lisboa e de Santa Maria (EUROCONTROL)",
    "subvencoes": "Subvenções e benefícios públicos (Inspeção-Geral de Finanças)",
    "beneficios_fiscais": "Benefícios fiscais das pessoas coletivas (Autoridade Tributária)",
    "emissoes": "Emissões das instalações no comércio europeu de licenças (Comissão Europeia, APA)",
    "causas_morte": "Causas de morte por idade e sexo (Eurostat)",
    "maquina": "Máquina do tempo: população por idades desde 1960 e séries longas (Eurostat, Banco Mundial)",
    "contas_estado": "Contas do Estado por função e por imposto (Eurostat)",
    "eletricidade": "De onde vem a eletricidade, mês a mês (Eurostat)",
    "crime": "Crime registado por concelho, vítimas, condenados e reclusos (INE)",
    "agua": "Água da torneira: preço, perdas e qualidade por concelho (ERSAR e INE)",
    "dgeg": "Minas, pedreiras, águas minerais e centrais elétricas (DGEG)",
    "medicamentos": "Medicamentos: despesa, grupos, genéricos e preços (Portal da Transparência do SNS)",
    "ensaios": "Ensaios clínicos (Infarmed)",
    "censos": "Censos de 1864 a 2021 por concelho (INE, séries longas)",
    "estrangeiros": "Estrangeiros por concelho e nacionalidade (INE, com os registos da AIMA)",
    "cinema": "Cinema: espectadores, salas, origem dos filmes e regiões (INE)",
    "tribunal_contas": "Relatórios do Tribunal de Contas",
    "governos": "Membros dos Governos desde 2015 (Portal do Governo)",
    "poluentes_ar": "Poluição do ar: emissões por fonte e compromissos europeus (Eurostat)",
    "desporto": "Desporto federado: praticantes, clubes, treinadores e árbitros (INE, com dados do IPDJ)",
    "tribunais": "Tribunais judiciais: processos, duração e pessoal (INE, com dados da DGPJ)",
    "chefes_governo": "Chefes do Governo desde 1820 (Portal do Governo)",
    "doacoes": "Património público doado (Inspeção-Geral de Finanças)",
    "urgencias": "Urgências: valores diários por região, triagem de Manchester e tipos (Portal da Transparência do SNS)",
    "emergencia": "Chamadas para o INEM: ocorrências, meios e motivos (Portal da Transparência do SNS)",
    "internamentos": "Internamentos por motivo, idade, mês e hospital (Portal da Transparência do SNS)",
    "escolas": "Escolas do Continente: conclusão no tempo esperado (DGEEC, InfoEscolas)",
    "exames": "Exames nacionais: médias, concelhos e escolas (Júri Nacional de Exames)",
    "cursos": "Cursos superiores: notas de entrada, conclusão e desemprego (DGEEC, InfoCursos)",
    "precos_europa": "Nível de preços em cada país da Europa, por produto (Eurostat)",
    "pesca": "Pesca: portos, espécies, zonas, barcos e aquicultura (INE e Eurostat)",
    "espera": "Listas de espera: cirurgias e consultas, por hospital (Portal da Transparência do SNS)",
    "medico_familia": "Utentes com e sem médico de família, por unidade local de saúde (Portal da Transparência do SNS)",
    "energia_concelhos": "Eletricidade por concelho: consumo, autoconsumo, carregamento de veículos e interrupções (E-REDES)",
    "transplantes": "Transplantes e doação de órgãos (IPST, pelo Portal da Transparência do SNS)",
    "estradas": "Acidentes na estrada: vítimas por hora, dia, concelho e registo diário (ANSR e Eurostat)",
    "lixo": "Resíduos urbanos: recolha, destino e embalagens (INE e Eurostat)",
    "turismo": "Turismo: dormidas por país, concelho e mês (INE e Eurostat)",
    "emprego_publico": "Emprego público: quantos são, carreiras, homens e mulheres, salários, entradas e saídas (DGAEP)",
    "comercio_mundo": "O que Portugal vende e compra ao mundo: produtos, países e concelhos (Eurostat, Comext, e INE)",
    "voos": "Voos: rotas de cada aeroporto e passageiros por país (Eurostat)",
    "lusofonia": "Residentes em Portugal com nacionalidade dos países de língua portuguesa (Eurostat)",
    "precos_eletricidade": "Eletricidade: preço do mercado hora a hora, produção e consumo (REN)",
    "obitos": "Óbitos de cada dia e índices do frio e do calor (Portal da Transparência do SNS)",
    "alertas_alimentares": "Alertas alimentares que envolvem Portugal (Comissão Europeia, RASFF)",
    "pagamentos": "Meios de pagamento: cartões, levantamentos, transferências e débitos diretos (Banco de Portugal)",
    "empresas": "Empresas criadas, dissolvidas e insolventes, por concelho e atividade (INE e Eurostat)",
    "luz": "Conta da luz: ofertas e tarifas de eletricidade (ERSE)",
    "carta_social": "Creches e lares por concelho (Carta Social)",
    "campo": "Do campo à mesa: autoaprovisionamento, calorias, culturas, vinho, azeite e comércio (INE e Eurostat)",
    "orcas": "Orcas na costa: avisos à navegação (Instituto Hidrográfico)",
    "vulcoes": "Vulcões: erupções nos Açores e na Madeira (Smithsonian Institution)",
    "areas_protegidas": "O registo das áreas protegidas: confirmar se mudou (ICNF)",
    "publicidade_estado": "Publicidade do Estado: planos de meios de cada campanha (ERC)",
    "sondagens": "Sondagens políticas depositadas (ERC)",
    "donos_media": "Donos dos órgãos de comunicação social: registos, participações e contas (ERC)",
    "empresas_estado": "Empresas do Estado: contas de cada uma, esforço do Estado e participações (CFP e Entidade do Tesouro e Finanças)",
    "sem_abrigo": "Pessoas em situação de sem-abrigo no continente (ENIPSSA)",
    "greves": "Greves: avisos prévios e serviços mínimos (DGERT)",
    "rendimentos": "Rendimento declarado e IRS por concelho e freguesia (INE, com dados da AT)",
    "casamentos": "Casamentos e divórcios (INE)",
    "bombeiros": "Bombeiros: quantos são, serviços e contas (INE)",
    "habitos_saude": "Hábitos de saúde (INE, Inquérito Nacional de Saúde)",
    "cultura": "Museus, espetáculos, livros e jornais (INE)",
}


def datas_do_ine() -> dict[str, str]:
    """A data da última atualização de cada indicador do INE, pelo catálogo que se lê todos os dias."""
    try:
        return {x[0]: x[6] for x in json.loads(CATALOGO_INE.read_text(encoding="utf-8"))["indicadores"]}
    except (OSError, ValueError, KeyError, IndexError):
        return {}


def ine_atualizou(modulo: ModuleType, datas: dict[str, str]) -> bool:
    """O INE atualizou algum indicador desta recolha depois da última leitura?

    As recolhas do INE descansam uma a duas semanas entre leituras. Assim, quando sai um valor novo, a página não fica
    à espera: lê-se na execução seguinte. O INE publica às 11h de Lisboa."""
    saida = getattr(modulo, "SAIDA", None)
    codigos = set(re.findall(r'"(00\d{5})"', inspect.getsource(modulo)))
    if not codigos or not isinstance(saida, Path) or not saida.exists():
        return False
    try:
        lido = datetime.fromisoformat(json.loads(saida.read_text(encoding="utf-8"))["atualizado"].replace("Z", "+00:00"))
    except (ValueError, KeyError, AttributeError):
        return False
    if lido.tzinfo is None:
        lido = lido.replace(tzinfo=ZoneInfo("UTC"))
    saiu = [datetime.fromisoformat(f"{d}T11:00:00").replace(tzinfo=ZoneInfo("Europe/Lisbon")) for c, d in datas.items() if c in codigos and d]
    return bool(saiu) and max(saiu) > lido


class TempoEsgotado(BaseException):
    """Uma recolha passou o limite de tempo. Não deriva de Exception para não ser apanhada pelos «except» de cada módulo."""


@contextmanager
def limite_de_tempo(segundos: int):
    """Interrompe o que estiver a correr ao fim deste tempo: uma fonte parada não leva o tempo das outras."""
    def parar(*_: object) -> None:
        raise TempoEsgotado

    anterior = signal.signal(signal.SIGALRM, parar)
    signal.alarm(segundos)
    try:
        yield
    finally:
        signal.alarm(0)
        signal.signal(signal.SIGALRM, anterior)


def recolher(forcar: bool = False, limite: int = LIMITE_POR_RECOLHA, registar: Callable[[str, str, str | None], None] | None = None) -> dict[str, bool | None]:
    """`registar`: chamada no fim de cada recolha com (nome, descrição, erro ou None); ver registo.py."""
    res: dict[str, bool | None] = {}
    datas = {} if forcar else datas_do_ine()
    for modulo, descricao in RECOLHAS.items():
        inicio, erro = time.monotonic(), None
        try:
            with limite_de_tempo(limite):
                m = import_module(f".{modulo}", __package__)
                novo = not forcar and ine_atualizou(m, datas)
                if novo:
                    print(f"{descricao}: o INE atualizou desde a última leitura.")
                res[modulo] = m.recolher(forcar=forcar or novo)
        except TempoEsgotado:
            print(f"::warning::{descricao}: a recolha passou de {limite // 60} minutos e foi interrompida; fica a versão anterior.")
            res[modulo], erro = None, f"passou de {limite // 60} minutos"
        except Exception as e:  # noqa: BLE001 — uma fonte em baixo não para as outras
            print(f"::warning::{descricao}: a recolha falhou ({str(e)[:200]}); fica a versão anterior.")
            res[modulo], erro = None, str(e) or type(e).__name__
        if registar:
            registar(modulo, descricao, erro)
        demora = time.monotonic() - inicio
        if demora > 60:
            print(f"  ({descricao}: {demora / 60:.1f} minutos)")
    return res
