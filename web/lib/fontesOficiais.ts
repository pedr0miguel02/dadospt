/**
 * Todas as fontes oficiais do site, numa só lista: a página Sobre (o número e a lista), a página Fontes e
 * metodologia e o rodapé leem daqui, para dizerem todos o mesmo. O `id` das fontes de indicadores é o nome da
 * entidade na ficha de cada indicador (a contagem por fonte, em lib/contagem.ts, usa-o).
 *
 * Ao juntar uma fonte nova ao site, junta-se aqui.
 */

export type GrupoFonte = "estatistica" | "estado" | "ambiente" | "servicos" | "territorio";

export interface FonteOficial {
  id: string;
  nome: string;
  url?: string;
  grupo: GrupoFonte;
  /** O que esta fonte dá ao site. */
  texto: string;
}

export const NOME_GRUPO: Record<GrupoFonte, string> = {
  estatistica: "Estatísticas e indicadores",
  estado: "Política, Estado e autarquias",
  ambiente: "Meteorologia, ambiente e astronomia",
  servicos: "Serviços públicos",
  territorio: "Mapas, países e história",
};

export const FONTES_OFICIAIS: FonteOficial[] = [
  // Estatísticas e indicadores (as fontes dos indicadores)
  { id: "INE", nome: "Instituto Nacional de Estatística (INE)", url: "https://www.ine.pt", grupo: "estatistica", texto: "Contas nacionais, preços, emprego, população, habitação e empresas, e os valores por concelho, distrito e região. Inclui os dados que o INE difunde em nome de outras entidades." },
  { id: "Eurostat", nome: "Eurostat", url: "https://ec.europa.eu/eurostat", grupo: "estatistica", texto: "Séries harmonizadas para os 27 países da União Europeia, as regiões da UE e as migrações." },
  { id: "Banco de Portugal", nome: "Banco de Portugal", url: "https://bpstat.bportugal.pt", grupo: "estatistica", texto: "Dívida pública, crédito, depósitos, juros, endividamento e contas externas." },
  { id: "SNS", nome: "Portal da Transparência do SNS", url: "https://transparencia.sns.gov.pt", grupo: "estatistica", texto: "Atividade, acesso e recursos do Serviço Nacional de Saúde, e dados de cada hospital." },
  { id: "ERS", nome: "Entidade Reguladora da Saúde (ERS)", url: "https://www.ers.pt", grupo: "estatistica", texto: "Consultas e cirurgias em espera nos hospitais do SNS e número de casos fora do prazo legal." },
  { id: "BCE", nome: "Banco Central Europeu", url: "https://data.ecb.europa.eu", grupo: "estatistica", texto: "Euribor, taxas do BCE, câmbios do euro e juros das obrigações." },
  { id: "OCDE", nome: "OCDE", url: "https://data-explorer.oecd.org", grupo: "estatistica", texto: "Preço das casas face ao rendimento, salário médio, carga fiscal sobre o salário e horas trabalhadas." },
  { id: "Comissão Europeia", nome: "Comissão Europeia", url: "https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en", grupo: "estatistica", texto: "Emissões de cada instalação no comércio europeu de licenças e preços semanais dos combustíveis, do GPL auto e do gasóleo de aquecimento (Weekly Oil Bulletin)." },
  { id: "Banco Mundial", nome: "Banco Mundial", url: "https://data.worldbank.org", grupo: "estatistica", texto: "Indicadores de governação (corrupção, eficácia do governo, estado de direito e outros) e os indicadores do desenvolvimento mundial da página Portugal no mundo." },
  { id: "Infarmed", nome: "Autoridade Nacional do Medicamento e Produtos de Saúde (Infarmed)", url: "https://www.infarmed.pt", grupo: "estatistica", texto: "Ensaios clínicos desde 2006 e notificações de reações adversas a medicamentos." },
  { id: "DGEEC", nome: "Direção-Geral de Estatísticas da Educação e Ciência (InfoEscolas e Infocursos)", url: "https://infoescolas.medu.pt", grupo: "estatistica", texto: "Resultados de cada escola e alunos, notas e desemprego de cada curso superior." },
  { id: "JNE", nome: "Júri Nacional de Exames, Direção-Geral da Educação e Instituto de Educação, Qualidade e Avaliação", url: "https://www.dge.mec.pt/relatoriosestatisticas-0", grupo: "estatistica", texto: "Resultados dos exames nacionais do ensino secundário e das provas finais do 9.º ano." },
  { id: "IEFP", nome: "Instituto do Emprego e Formação Profissional (IEFP)", url: "https://www.iefp.pt/estatisticas", grupo: "estatistica", texto: "Desemprego registado nos centros de emprego, no país e em cada concelho." },
  { id: "ENIPSSA", nome: "Estratégia Nacional para a Integração das Pessoas em Situação de Sem-Abrigo (ENIPSSA)", url: "https://www.enipssa.pt", grupo: "estatistica", texto: "Pessoas em situação de sem-abrigo no continente, por ano e por região." },

  // Política, Estado e autarquias
  { id: "AR", nome: "Assembleia da República", url: "https://www.parlamento.pt", grupo: "estado", texto: "Deputados, iniciativas, votações e agenda do Parlamento, e as votações do Orçamento do Estado." },
  { id: "PR", nome: "Presidência da República", url: "https://www.presidencia.pt", grupo: "estado", texto: "Promulgações, vetos e diplomas a aguardar decisão do Presidente." },
  { id: "Governo", nome: "Portal do Governo", url: "https://www.portugal.gov.pt", grupo: "estado", texto: "Composição do Governo e chefes do Governo desde 1820." },
  { id: "MAI", nome: "Ministério da Administração Interna", url: "https://www.sg.mai.gov.pt/pt/AdministracaoEleitoral/Resultadoseleitorais/Pages/default.aspx", grupo: "estado", texto: "Resultados de todas as eleições, desde 1975." },
  { id: "TC", nome: "Tribunal Constitucional", url: "https://www.tribunalconstitucional.pt/tc/partidos.html", grupo: "estado", texto: "Registo dos partidos políticos (nomes, siglas e símbolos) e contas anuais de cada partido, publicadas pela Entidade das Contas e Financiamentos Políticos." },
  { id: "ERC", nome: "Entidade Reguladora para a Comunicação Social (ERC)", url: "https://www.erc.pt", grupo: "estado", texto: "Sondagens depositadas, publicidade institucional do Estado, registos e proprietários dos órgãos de comunicação social e presença dos partidos nos noticiários." },
  { id: "ANACOM", nome: "Autoridade Nacional de Comunicações (ANACOM)", url: "https://www.anacom.pt", grupo: "estado", texto: "Canais de televisão gratuitos na televisão digital terrestre (TDT)." },
  { id: "DGO", nome: "Entidade Orçamental (Direção-Geral do Orçamento)", url: "https://www.dgo.gov.pt", grupo: "estado", texto: "Valores do Orçamento do Estado, publicados em dados.gov.pt." },
  { id: "DR", nome: "Diário da República", url: "https://diariodarepublica.pt", grupo: "estado", texto: "Atos da 1.ª série, coeficiente de atualização das rendas e feriados fixados por lei." },
  { id: "IMPIC", nome: "Instituto dos Mercados Públicos, do Imobiliário e da Construção (Portal BASE)", url: "https://www.base.gov.pt", grupo: "estado", texto: "Contratos públicos do Estado e das autarquias." },
  { id: "DGAL", nome: "Direção-Geral das Autarquias Locais", url: "https://portalautarquico.dgal.gov.pt", grupo: "estado", texto: "Contas de cada câmara desde 2003, balanço, dívida, prazo de pagamentos, transferências do Orçamento do Estado, presidentes de câmara e brasões." },
  { id: "Recuperar Portugal", nome: "Estrutura de Missão Recuperar Portugal", url: "https://recuperarportugal.gov.pt", grupo: "estado", texto: "Projetos e pagamentos do Plano de Recuperação e Resiliência (PRR)." },
  { id: "AD&C", nome: "Agência para o Desenvolvimento e Coesão", url: "https://www.adcoesao.pt", grupo: "estado", texto: "Projetos e pagamentos do Portugal 2030." },
  { id: "ANSR", nome: "Autoridade Nacional de Segurança Rodoviária (ANSR)", url: "https://www.ansr.pt", grupo: "estado", texto: "Acidentes, mortos e feridos na estrada, por hora, dia e concelho, e registo diário." },
  { id: "IRN", nome: "Instituto dos Registos e do Notariado (IRN)", url: "https://irn.justica.gov.pt", grupo: "estado", texto: "Nomes próprios dados aos recém-nascidos e nomes admitidos em Portugal. Os documentos retirados da página oficial foram consultados no Arquivo.pt." },
  { id: "AT", nome: "Autoridade Tributária e Aduaneira", url: "https://www.portaldasfinancas.gov.pt", grupo: "estado", texto: "Benefícios fiscais das empresas e de outras entidades, taxas do IMI de cada município e regras do IMT e do imposto do selo usadas nos simuladores." },
  { id: "TdC", nome: "Tribunal de Contas", url: "https://www.tcontas.pt", grupo: "estado", texto: "Relatórios de auditoria, de verificação de contas e de apuramento de responsabilidades, desde 1999." },
  { id: "CFP", nome: "Conselho das Finanças Públicas", url: "https://www.cfp.pt", grupo: "estado", texto: "Contas, trabalhadores e dinheiro recebido do Estado de cada empresa do setor empresarial do Estado, desde 2020." },
  { id: "ETF", nome: "Entidade do Tesouro e Finanças", url: "https://dados.gov.pt/pt/datasets/carteira-de-participacoes-do-estado/", grupo: "estado", texto: "Carteira de participações do Estado em empresas e fundos." },
  { id: "CES", nome: "Conselho Económico e Social", url: "https://ces.pt", grupo: "estado", texto: "Decisões do Tribunal Arbitral sobre os serviços mínimos nas greves dos transportes públicos." },
  { id: "DGERT", nome: "Direção-Geral do Emprego e das Relações de Trabalho", url: "https://www.dgert.gov.pt", grupo: "estado", texto: "Avisos prévios de greve e definição de serviços mínimos, por mês, por ano e por atividade." },
  { id: "IGF", nome: "Inspeção-Geral de Finanças", url: "https://www.igf.gov.pt", grupo: "estado", texto: "Subvenções e benefícios concedidos por cada entidade pública em cada ano (Lei n.º 64/2013)." },
  { id: "Assembleias municipais", nome: "Assembleias municipais", grupo: "estado", texto: "O feriado de cada concelho." },

  // Meteorologia, ambiente e astronomia
  { id: "IPMA", nome: "Instituto Português do Mar e da Atmosfera (IPMA)", url: "https://www.ipma.pt", grupo: "ambiente", texto: "Medições horárias das estações meteorológicas, previsão, avisos, perigo de incêndio rural, precipitação e temperatura por concelho, índice ultravioleta, estado do mar e sismos." },
  { id: "ECMWF", nome: "Centro Europeu de Previsão do Tempo a Médio Prazo (ECMWF)", url: "https://www.ecmwf.int/en/forecasts/datasets/open-data", grupo: "ambiente", texto: "Previsão aberta usada no mapa do tempo: temperatura, vento, chuva, nuvens, pressão e ondas, da Madeira e dos Açores ao Continente." },
  { id: "EUMETSAT", nome: "Organização Europeia para a Exploração de Satélites Meteorológicos (EUMETSAT)", url: "https://view.eumetsat.int/", grupo: "ambiente", texto: "Imagens do satélite Meteosat no mapa do tempo, de meia em meia hora." },
  { id: "APA", nome: "Agência Portuguesa do Ambiente", url: "https://apambiente.pt", grupo: "ambiente", texto: "Água nas albufeiras (boletim semanal do SNIRH), localização das instalações do comércio de emissões, estações de qualidade do ar, rede de rios, bacias, lagoas e estado das águas, composição dos resíduos e, com o INE, qualidade das águas balneares." },
  { id: "ICNF", nome: "Instituto da Conservação da Natureza e das Florestas (ICNF)", url: "https://geocatalogo.icnf.pt", grupo: "ambiente", texto: "Limites das áreas protegidas do continente, área ardida em cada uma desde 1975, distribuição das espécies protegidas e inventário de geossítios." },
  { id: "IH", nome: "Instituto Hidrográfico", url: "https://www.hidrografico.pt", grupo: "ambiente", texto: "Profundidade do mar na zona económica exclusiva, nomes do relevo submarino e avisos à navegação sobre orcas." },
  { id: "DGRM", nome: "Direção-Geral de Recursos Naturais, Segurança e Serviços Marítimos", url: "https://www.dgrm.pt", grupo: "ambiente", texto: "Limites da zona económica exclusiva e da plataforma continental proposta às Nações Unidas." },
  { id: "LNEG", nome: "Laboratório Nacional de Energia e Geologia, com o Instituto Geológico y Minero de España", url: "https://www.lneg.pt", grupo: "ambiente", texto: "Mapa geológico à escala de um para um milhão: rochas, idades e falhas." },
  { id: "GVP", nome: "Smithsonian Institution, Global Volcanism Program", url: "https://volcano.si.edu", grupo: "ambiente", texto: "Erupções confirmadas dos vulcões dos Açores e da Madeira." },
  { id: "IFCN", nome: "Instituto das Florestas e Conservação da Natureza (Madeira)", url: "https://ifcn.madeira.gov.pt", grupo: "ambiente", texto: "Áreas protegidas e monumentos naturais da Madeira." },
  { id: "AEA", nome: "Agência Europeia do Ambiente", url: "https://www.eea.europa.eu", grupo: "ambiente", texto: "Medições horárias das estações de qualidade do ar, ainda por validar." },
  { id: "USNO", nome: "Observatório Naval dos Estados Unidos (USNO)", url: "https://aa.usno.navy.mil", grupo: "ambiente", texto: "Sol e Lua em Lisboa: horas a que nascem e se põem, fases e parte iluminada da Lua." },

  // Serviços públicos
  { id: "ERSAR", nome: "Entidade Reguladora dos Serviços de Águas e Resíduos (ERSAR)", url: "https://www.ersar.pt", grupo: "ambiente", texto: "Preço da água, do saneamento e dos resíduos em cada concelho, perdas nas redes e avaliação das entidades gestoras." },
  { id: "DGEG", nome: "Direção-Geral de Energia e Geologia", url: "https://precoscombustiveis.dgeg.gov.pt", grupo: "servicos", texto: "Preço dos combustíveis em cada posto do continente, minas, pedreiras, águas minerais e centrais elétricas." },
  { id: "REN", nome: "Redes Energéticas Nacionais (REN)", url: "https://datahub.ren.pt", grupo: "servicos", texto: "Preço da eletricidade no mercado, produção por fonte, consumo e trocas com Espanha." },
  { id: "E-REDES", nome: "E-REDES, Distribuição de Eletricidade", url: "https://e-redes.opendatasoft.com", grupo: "servicos", texto: "Consumo de eletricidade, autoconsumo, postos de carregamento e interrupções em cada concelho do continente. É a empresa que explora a rede de distribuição, por concessão pública." },
  { id: "RASFF", nome: "Comissão Europeia, rede de alerta rápido para alimentos (RASFF)", url: "https://webgate.ec.europa.eu/rasff-window/screen/search", grupo: "servicos", texto: "Notificações de alimentos e materiais com risco distribuídos em Portugal ou de origem portuguesa." },
  { id: "ERSE", nome: "Entidade Reguladora dos Serviços Energéticos (ERSE)", url: "https://www.erse.pt", grupo: "servicos", texto: "Ofertas de eletricidade para uso doméstico do simulador de preços, tarifas reguladas e períodos horários." },
  { id: "Carta Social", nome: "Carta Social (Ministério do Trabalho, Solidariedade e Segurança Social)", url: "https://www.cartasocial.pt", grupo: "servicos", texto: "Lugares, utentes e taxas das creches, dos lares, dos centros de dia e do apoio domiciliário, por concelho." },
  { id: "SRIJ", nome: "Serviço de Regulação e Inspeção de Jogos (Turismo de Portugal)", url: "https://www.srij.turismodeportugal.pt", grupo: "servicos", texto: "Receita, imposto, contas e autoexclusões do jogo online autorizado." },
  { id: "Turismo de Portugal", nome: "Turismo de Portugal", url: "https://dadosabertos.turismodeportugal.pt", grupo: "servicos", texto: "Registo Nacional de Alojamento Local, praias com Bandeira Azul e altitude máxima de dois parques." },
  { id: "ARTE", nome: "Agência para a Reforma Tecnológica do Estado", url: "https://dados.gov.pt/pt/datasets/pontos-de-atendimento-de-servicos-publicos/", grupo: "servicos", texto: "Lojas e Espaços Cidadão, com morada e horário." },
  { id: "IP", nome: "Infraestruturas de Portugal", url: "https://www.infraestruturasdeportugal.pt", grupo: "servicos", texto: "Traçado das estradas e das linhas de comboio e troços com portagem." },
  { id: "IMT", nome: "Instituto da Mobilidade e dos Transportes (IMT)", url: "https://www.imt-ip.pt", grupo: "servicos", texto: "Taxas de portagem, tráfego das autoestradas e extensão da rede rodoviária." },
  { id: "CP", nome: "CP – Comboios de Portugal", url: "https://www.cp.pt", grupo: "servicos", texto: "Horário dos comboios." },
  { id: "Fertagus", nome: "Fertagus", url: "https://www.fertagus.pt", grupo: "servicos", texto: "Horário dos comboios entre Lisboa e Setúbal pela Ponte 25 de Abril." },
  { id: "Metro de Lisboa", nome: "Metropolitano de Lisboa", url: "https://www.metrolisboa.pt", grupo: "servicos", texto: "Linhas, estações, horários e avisos de greve do metro de Lisboa." },
  { id: "Metro do Porto", nome: "Metro do Porto", url: "https://www.metrodoporto.pt", grupo: "servicos", texto: "Linhas, estações, horários e avisos de greve do metro do Porto." },
  { id: "TML", nome: "Transportes Metropolitanos de Lisboa", url: "https://go.tmlmobilidade.pt", grupo: "servicos", texto: "Posição, horários e avisos dos transportes públicos das áreas metropolitanas de Lisboa e do Porto, da Madeira e do Alto Tâmega, através da plataforma GO." },
  { id: "Carris", nome: "Carris", url: "https://www.carris.pt", grupo: "servicos", texto: "Posição e horários dos autocarros e dos elétricos de Lisboa." },
  { id: "STCP", nome: "STCP, Sociedade de Transportes Colectivos do Porto", url: "https://www.stcp.pt", grupo: "servicos", texto: "Posição e horários dos autocarros do Porto, através da plataforma de dados do município." },

  // Mapas e países
  { id: "PC", nome: "Património Cultural, I.P.", url: "https://www.patrimoniocultural.gov.pt", grupo: "territorio", texto: "Imóveis classificados do continente, através do Sistema Nacional de Informação Territorial." },
  { id: "Maddison", nome: "Universidade de Groningen, Maddison Project Database", url: "https://www.rug.nl/ggdc/historicaldevelopment/maddison", grupo: "territorio", texto: "Rendimento por habitante desde 1530 e população antes dos recenseamentos, reconstruídos por historiadores." },
  { id: "BNP", nome: "Biblioteca Nacional de Portugal", url: "https://www.bnportugal.gov.pt", grupo: "territorio", texto: "Livros editados em papel com número de depósito legal, por tema e por língua, publicados pelo INE." },
  { id: "INCM", nome: "Museu Casa da Moeda, Imprensa Nacional-Casa da Moeda", url: "https://www.museucasadamoeda.pt", grupo: "territorio", texto: "Moedas de cada reinado." },
  { id: "DGT", nome: "Direção-Geral do Território", url: "https://www.dgterritorio.gov.pt", grupo: "territorio", texto: "Limites dos concelhos, distritos e regiões nos mapas (Carta Administrativa Oficial de Portugal), Carta de Uso e Ocupação do Solo desde 1995, estradas dos Açores e da Madeira e altitudes dos vértices geodésicos e dos pontos cotados." },
  { id: "Copernicus", nome: "Copernicus, programa de observação da Terra da União Europeia", url: "https://dataspace.copernicus.eu", grupo: "territorio", texto: "Modelo de altitudes usado para representar o relevo do país e o terreno de cada concelho e de cada área protegida." },
  { id: "SREA", nome: "Serviço Regional de Estatística dos Açores", url: "https://srea.azores.gov.pt", grupo: "territorio", texto: "Altitude máxima de cada ilha dos Açores." },
  { id: "DREM", nome: "Direção Regional de Estatística da Madeira", url: "https://estatistica.madeira.gov.pt", grupo: "territorio", texto: "Altitude máxima da ilha da Madeira." },
  { id: "UE", nome: "União Europeia (european-union.europa.eu)", url: "https://european-union.europa.eu", grupo: "territorio", texto: "Ficha de cada país da União Europeia." },
];

/** As fontes dos indicadores (as que têm um número de indicadores na página Sobre). */
export const FONTES_DOS_INDICADORES = FONTES_OFICIAIS.filter((f) => f.grupo === "estatistica");
