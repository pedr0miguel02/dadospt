"""Recolhas que não são séries do catálogo, todas num só comando (python -m pipeline extras).

Cada uma corre à parte: se uma falhar, fica a versão anterior dos seus dados e as outras continuam.
"""

from __future__ import annotations

from importlib import import_module

# módulo: o que recolhe
RECOLHAS = {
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
    "carris_metropolitana": "Rede da Carris Metropolitana: linhas, traçados e paragens (GTFS da TML)",
    "redes_transportes": "Metro de Lisboa, Metro do Porto e STCP: linhas, traçados, paragens e percursos (GTFS)",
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
    "media": "Donos dos órgãos de comunicação social (ERC)",
    "tribunal_contas": "Relatórios do Tribunal de Contas",
    "governos": "Membros dos Governos desde 2015 (Portal do Governo)",
    "poluentes_ar": "Poluição do ar: emissões por fonte e compromissos europeus (Eurostat)",
    "desporto": "Desporto federado: praticantes, clubes, treinadores e árbitros (INE, com dados do IPDJ)",
    "tribunais": "Tribunais judiciais: processos, duração e pessoal (INE, com dados da DGPJ)",
    "educacao_ambiental": "Educação ambiental: equipamentos e associações de ambiente (APA, SNIAmb)",
    "chefes_governo": "Chefes do Governo desde 1820 (Portal do Governo)",
    "doacoes": "Património público doado (Inspeção-Geral de Finanças)",
    "urgencias": "Urgências: valores diários por região, triagem de Manchester e tipos (Portal da Transparência do SNS)",
    "emergencia": "Chamadas para o INEM: ocorrências, meios e motivos (Portal da Transparência do SNS)",
    "internamentos": "Internamentos por motivo, idade, mês e hospital (Portal da Transparência do SNS)",
    "escolas": "Escolas do Continente: conclusão no tempo esperado (DGEEC, InfoEscolas)",
    "cursos": "Cursos superiores: notas de entrada, conclusão e desemprego (DGEEC, InfoCursos)",
    "precos_europa": "Nível de preços em cada país da Europa, por produto (Eurostat)",
    "lugares": "Lugares conhecidos para o mapa dos transportes: estádios, museus, hospitais, estações (Wikidata, CC0)",
}


def recolher(forcar: bool = False) -> dict[str, bool | None]:
    res: dict[str, bool | None] = {}
    for modulo, descricao in RECOLHAS.items():
        try:
            res[modulo] = import_module(f".{modulo}", __package__).recolher(forcar=forcar)
        except Exception as e:  # noqa: BLE001 — uma fonte em baixo não para as outras
            print(f"::warning::{descricao}: a recolha falhou ({str(e)[:200]}); fica a versão anterior.")
            res[modulo] = None
    return res
