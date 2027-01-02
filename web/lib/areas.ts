/**
 * O mapa do site. Tudo o que é navegação sai daqui: o menu de cima, o do telemóvel, a barra de cada área, a página inicial e o
 * rodapé. Cada página aparece uma só vez, no grupo onde faz mais sentido; dentro do grupo, da mais procurada para a menos.
 */
import "server-only";

import { anosComPagina } from "./anos";
import type { Area, ItemMenu } from "./areasTipos";
import { totalPorTema } from "./contagem";
import { autarquicas, nacionais, regionais } from "./eleicoes";
import { TEMAS } from "./temas";

export type { Area, GrupoArea, ItemMenu } from "./areasTipos";

const FAMILIAS: [string, string[]][] = [
  ["Economia", ["economia", "comercio-externo", "empresas", "turismo", "agricultura-e-pescas"]],
  ["Dinheiro", ["financas-publicas", "habitacao", "banca-e-credito", "mercados-financeiros"]],
  ["Pessoas", ["populacao", "emprego-e-rendimentos", "protecao-social", "saude", "educacao", "cultura-e-desporto"]],
  ["Sociedade e território", ["energia-e-ambiente", "transportes", "justica-e-seguranca", "ciencia-e-digital"]],
];

/** Os simuladores, por assunto. */
export const SIMULADORES: { titulo: string; itens: ItemMenu[] }[] = [
  { titulo: "Trabalho e impostos", itens: [
    { href: "/simuladores/salario-liquido", nome: "Salário líquido", icone: "salario", resumo: "Salário líquido, descontos e custo para a empresa." },
    { href: "/simuladores/irs", nome: "IRS", icone: "irs", resumo: "Imposto do ano, deduções e valor a receber ou a pagar." },
    { href: "/simuladores/recibos-verdes", nome: "Recibos verdes", icone: "recibos-verdes", resumo: "Rendimento depois do IRS, do IVA e da Segurança Social." },
    { href: "/simuladores/subsidio-de-desemprego", nome: "Subsídio de desemprego", icone: "sim-desemprego", resumo: "Valor mensal, duração e regras de cálculo." },
    { href: "/simuladores/fim-do-contrato", nome: "Compensação no fim do contrato", icone: "fim-do-contrato", resumo: "Dias de salário por cada ano de trabalho, com a lei de cada período." },
    { href: "/simuladores/reforma", nome: "Idade da reforma", icone: "sim-reforma", resumo: "Idade da reforma sem penalização, penalização por antecipação e aumento por adiamento." },
    { href: "/simuladores/dias-para-o-estado", nome: "Dias de trabalho para impostos", icone: "dia-fiscal", resumo: "Número de dias de salário por ano que correspondem a impostos e contribuições." },
    { href: "/simuladores/onde-fico", nome: "Rendimento comparado", icone: "decis", resumo: "Posição do seu agregado familiar na distribuição do rendimento." },
  ] },
  { titulo: "Casa", itens: [
    { href: "/simuladores/comprar-ou-arrendar", nome: "Comprar ou arrendar", icone: "sim-compra-renda", resumo: "Número de anos a partir do qual comprar casa é mais vantajoso, com os valores indicados." },
    { href: "/simuladores/credito-habitacao", nome: "Crédito à habitação", icone: "credito", resumo: "Prestação mensal com a Euribor, o spread e o prazo." },
    { href: "/simuladores/imt", nome: "IMT e imposto do selo", icone: "imt", resumo: "Impostos a pagar na compra de uma casa, com o IMT Jovem." },
    { href: "/simuladores/imi", nome: "IMI", icone: "imi", resumo: "Imposto anual sobre os imóveis, com a taxa de cada município." },
    { href: "/simuladores/conta-da-luz", nome: "Fatura da eletricidade", icone: "conta-da-luz", resumo: "Fatura detalhada e comparação de todas as ofertas para o consumo indicado." },
    { href: "/simuladores/renda", nome: "Atualização da renda", icone: "renda", resumo: "Nova renda com o coeficiente de atualização do ano." },
  ] },
  { titulo: "Carro", itens: [
    { href: "/simuladores/custo-do-carro", nome: "Custo anual do automóvel", icone: "custo-carro", resumo: "Combustível, IUC, crédito e outras despesas, por ano e por quilómetro." },
    { href: "/simuladores/iuc", nome: "IUC", icone: "iuc", resumo: "Imposto anual de um automóvel ou motociclo." },
    { href: "/simuladores/credito-automovel", nome: "Crédito automóvel", icone: "credito-auto", resumo: "Prestação, TAEG e imposto do selo do crédito automóvel." },
  ] },
  { titulo: "Poupança e preços", itens: [
    { href: "/simuladores/inflacao", nome: "Poder de compra", icone: "inflacao", resumo: "Valor atual de uma quantia de outro ano, com a inflação." },
    { href: "/simuladores/a-minha-inflacao", nome: "Inflação pessoal", icone: "cabaz", resumo: "Subida dos preços calculada com as despesas indicadas." },
    { href: "/simuladores/investimento", nome: "Investimento", icone: "investimento", resumo: "Juros compostos, comissões, impostos e inflação." },
    { href: "/simuladores/certificados-de-aforro", nome: "Certificados de Aforro", icone: "sim-aforro", resumo: "Juros da série F em cada ano, com os prémios e o IRS." },
    { href: "/simuladores/escudos", nome: "Escudos e euros", icone: "escudos", resumo: "Conversão entre escudos e euros, à taxa fixa." },
  ] },
  { titulo: "Eleições", itens: [
    { href: "/simuladores/hondt", nome: "Método de Hondt", icone: "hondt", resumo: "Distribuição de deputados com outros votos ou com um círculo nacional." },
  ] },
];
export const MENU_SIMULADORES: ItemMenu[] = SIMULADORES.flatMap((g) => g.itens);

/** As eleições, com quantas há e desde quando. */
export function menuEleicoes(): ItemMenu[] {
  const leg = nacionais("legislativas").eleicoes, pres = nacionais("presidenciais").eleicoes, eur = nacionais("europeias").eleicoes;
  const aut = autarquicas().eleicoes, reg = regionais().eleicoes;
  const desde = (l: { id: string }[]) => l[0]?.id.slice(0, 4) ?? "";
  return [
    { href: "/eleicoes/legislativas", nome: "Legislativas", icone: "legislativas", total: leg.length, resumo: `Assembleia da República, desde a Constituinte de ${desde(leg)}.` },
    { href: "/eleicoes/autarquicas", nome: "Autárquicas", icone: "autarquicas", total: aut.length, resumo: `Câmaras, assembleias municipais e de freguesia, desde ${desde(aut)}.` },
    { href: "/eleicoes/presidenciais", nome: "Presidenciais", icone: "presidenciais", total: pres.length, resumo: `Presidente da República, desde ${desde(pres)}, com as segundas voltas.` },
    { href: "/eleicoes/europeias", nome: "Europeias", icone: "europeias", total: eur.length, resumo: `Parlamento Europeu, desde ${desde(eur)}.` },
    { href: "/eleicoes/regionais", nome: "Regionais", icone: "regionais", total: reg.length, resumo: "Assembleias legislativas da Madeira e dos Açores." },
  ];
}

let guardadas: Area[] | null = null;
export function areas(): Area[] {
  if (guardadas) return guardadas;
  const porTema = totalPorTema();
  const ano = anosComPagina().at(-1);
  const tema = (id: string): ItemMenu => {
    const t = TEMAS.find((x) => x.id === id)!;
    return { href: `/temas/${id}`, nome: t.nome, resumo: t.resumo, icone: id, total: porTema[id] ?? 0 };
  };
  guardadas = [
    {
      id: "indicadores", nome: "Indicadores", href: "/indicadores", icone: "indicadores", resumo: "Indicadores oficiais do país por tema, com a evolução, os filtros da fonte e a comparação europeia.",
      grupos: [
        ...FAMILIAS.map(([titulo, ids]) => ({ titulo, itens: ids.map(tema) })),
        { titulo: "População", itens: [
          { href: "/censos", nome: "Censos desde 1864", icone: "censos", resumo: "População de cada concelho em todos os censos, por idade, instrução, estado civil e família." },
          { href: "/nomes", nome: "Nomes dos bebés", icone: "nomes", resumo: "Número de bebés registados com cada nome próprio, evolução de cada ano e nomes não admitidos." },
          { href: "/casamentos-e-divorcios", nome: "Casamentos e divórcios", icone: "casamentos-e-divorcios", resumo: "Casamentos em cada mês desde 1995, idade dos noivos, regime de bens e divórcios por concelho." },
          { href: "/creches-e-lares", nome: "Creches e lares", icone: "creches-e-lares", resumo: "Lugares em creches, lares, centros de dia e apoio domiciliário, por concelho." },
        ] },
        { titulo: "Economia e habitação", itens: [
          { href: "/conjuntura", nome: "Conjuntura económica", icone: "conjuntura", resumo: "Atividade económica, preços, consumo, juros, comércio externo e contas públicas." },
          { href: "/empresas", nome: "Criação de empresas", icone: "criacao-empresas", resumo: "Empresas constituídas, dissolvidas e insolventes, por atividade e concelho, e percentagem das que continuam ativas." },
          { href: "/trabalho", nome: "Mercado de trabalho", icone: "trabalho", resumo: "Emprego, desemprego, ofertas, salários e condições de trabalho." },
          { href: "/rendimentos-e-irs", nome: "Rendimentos e IRS", icone: "rendimentos-e-irs", resumo: "Rendimento declarado e IRS pago em cada concelho e freguesia, por escalão, desde 2015." },
          { href: "/greves", nome: "Greves", icone: "greves", resumo: "Avisos prévios de greve em cada mês e por atividade, e decisões sobre serviços mínimos." },
          { href: "/emprego-publico", nome: "Emprego público", icone: "emprego-publico", resumo: "Número de trabalhadores das administrações públicas, por profissão, com salários, entradas e saídas." },
          { href: "/habitacao", nome: "Mercado da habitação", icone: "habitacao", resumo: "Crédito, juros, prestações, vendas, preços e construção." },
          { href: "/habitacao/jovens", nome: "Jovens e habitação", icone: "jovens-casa", resumo: "Jovens que vivem com os pais, idade de saída de casa e compra ou arrendamento." },
          { href: "/comercio-com-o-mundo", nome: "Comércio internacional", icone: "comercio-com-o-mundo", resumo: "Exportações e importações de bens desde 1988, por produto, país e concelho." },
          { href: "/do-campo-a-mesa", nome: "Produção e consumo de alimentos", icone: "do-campo-a-mesa", resumo: "Produção agrícola de cada região, autossuficiência alimentar, consumo e comércio de alimentos." },
          { href: "/voos", nome: "Voos e aeroportos", icone: "voos", resumo: "Rotas de cada aeroporto e passageiros por país e por mês." },
          { href: "/turismo", nome: "Turistas e dormidas", icone: "chegadas", resumo: "Países de origem dos turistas, dormidas por mês e por concelho e tipo de alojamento." },
          { href: "/meios-de-pagamento", nome: "Meios de pagamento", icone: "meios-de-pagamento", resumo: "Compras com cartão, levantamentos, transferências e débitos diretos, por mês." },
          { href: "/jogo-online", nome: "Jogo online", icone: "jogo-online", resumo: "Valor apostado, perdas dos jogadores, imposto e contas autoexcluídas, por trimestre." },
        ] },
        { titulo: "Justiça, segurança e defesa", itens: [
          { href: "/crime", nome: "Criminalidade", icone: "crime", resumo: "Crimes registados em cada concelho, vítimas, condenados e reclusos." },
          { href: "/bombeiros", nome: "Bombeiros", icone: "bombeiros", resumo: "Bombeiros e corpos de bombeiros em cada concelho, serviços prestados e contas das associações." },
          { href: "/tribunais", nome: "Tribunais", icone: "tribunais", resumo: "Processos pendentes, duração média em cada comarca e magistrados e funcionários." },
          { href: "/defesa", nome: "Defesa", icone: "defesa", resumo: "Aeronaves, navios, viaturas e armas das Forças Armadas, militares no estrangeiro e investimento até 2034." },
          { href: "/acidentes-na-estrada", nome: "Acidentes rodoviários", icone: "acidentes-na-estrada", resumo: "Vítimas por hora, dia da semana e concelho, e comparação com a União Europeia." },
        ] },
        { titulo: "Cultura e desporto", itens: [
          { href: "/cultura", nome: "Museus, espetáculos e livros", icone: "cultura", resumo: "Visitantes de museus, espectadores, livros editados e despesa das câmaras em cultura." },
          { href: "/cinema", nome: "Cinema", icone: "cinema", resumo: "Bilhetes vendidos, salas e filmes desde 1950, e espectadores em cada região." },
          { href: "/desporto", nome: "Desporto", icone: "desporto", resumo: "Medalhas olímpicas de Portugal e praticantes federados de cada modalidade, por sexo e distrito." },
        ] },
        { titulo: "Saúde e educação", itens: [
          { href: "/causas-de-morte", nome: "Mortalidade", icone: "causas-de-morte", resumo: "Óbitos registados em cada dia, efeito previsto do frio e do calor e causas de morte por idade." },
          { href: "/habitos-de-saude", nome: "Hábitos de saúde", icone: "habitos-de-saude", resumo: "Tabaco, álcool, peso, alimentação e exercício físico, por sexo, idade e escolaridade." },
          { href: "/urgencias", nome: "Urgências hospitalares", icone: "urgencias", resumo: "Tempo de espera em cada dia, por região, e triagem de Manchester em cada hospital." },
          { href: "/listas-de-espera", nome: "Listas de espera", icone: "listas-de-espera", resumo: "Inscritos para cirurgia e consulta no SNS, tempo de espera em cada hospital e utentes sem médico de família." },
          { href: "/emergencia-medica", nome: "Emergência médica", icone: "emergencia-medica", resumo: "Chamadas de emergência de cada dia, motivos e meios de socorro enviados." },
          { href: "/internamentos", nome: "Internamentos", icone: "internamentos", resumo: "Motivos de internamento, por idade, mês e hospital, e transplantes de órgãos." },
          { href: "/alertas-alimentares", nome: "Alertas alimentares", icone: "alertas-alimentares", resumo: "Produtos com risco para a saúde comunicados na rede europeia de alerta, por motivo e país de origem." },
          { href: "/medicamentos", nome: "Medicamentos", icone: "medicamentos", resumo: "Despesa do SNS e dos utentes, grupos de medicamentos, genéricos e reações adversas." },
          { href: "/ensaios-clinicos", nome: "Ensaios clínicos", icone: "ensaios-clinicos", resumo: "Pedidos e autorizações em cada ano, fases, doenças e tempo de decisão." },
          { href: "/pisa", nome: "Resultados do PISA", icone: "pisa", resumo: "Resultados dos alunos de 15 anos em leitura, matemática e ciências, desde 2000, em cada país." },
          { href: "/exames-nacionais", nome: "Exames nacionais", icone: "exames", resumo: "Médias por disciplina, concelho e escola desde 2008, e a comparação da nota do exame com a da escola." },
          { href: "/escolas", nome: "Escolas", icone: "escolas", resumo: "Alunos que concluem cada ciclo no tempo esperado, por escola, e comparação com escolas semelhantes." },
          { href: "/cursos-superiores", nome: "Cursos superiores", icone: "cursos-superiores", resumo: "Notas de entrada, abandono, conclusão no tempo previsto e desemprego, por curso." },
        ] },
        { titulo: "Acompanhar", itens: [
          { href: "/indicadores", nome: "Todos os indicadores", icone: "indicadores", resumo: "Lista completa de indicadores, com pesquisa e filtros." },
          { href: "/comparar", nome: "Comparar indicadores", icone: "comparar", resumo: "Evolução de dois indicadores no mesmo gráfico." },
          { href: "/mes-em-numeros", nome: "O mês em números", icone: "mes-em-numeros", resumo: "Os mesmos indicadores em cada mês, comparados com o mês homólogo do ano anterior." },
          { href: "/semana", nome: "Valores publicados esta semana", icone: "semana", resumo: "Valores publicados nos últimos sete dias e próximas publicações." },
          { href: "/calendario/publicacoes", nome: "Calendário de publicações", icone: "calendario", resumo: "Data prevista do próximo valor de cada indicador." },
        ] },
      ],
    },
    {
      id: "tempo", nome: "Tempo e ambiente", href: "/meteorologia", icone: "meteorologia", resumo: "Meteorologia, estado do mar, qualidade do ar, água, energia e incêndios.",
      grupos: [
        { titulo: "Meteorologia", itens: [
          { href: "/meteorologia", nome: "Tempo atual", icone: "meteorologia", resumo: "Mapa do vento, da chuva, das nuvens e da temperatura, e previsão por hora em cada concelho." },
          { href: "/meteorologia/previsao", nome: "Previsão", icone: "sol", resumo: "Previsão do IPMA para cinco dias, em cada distrito e em cada ilha." },
          { href: "/meteorologia/avisos", nome: "Avisos", icone: "aviso", resumo: "Avisos meteorológicos em vigor e perigo de incêndio rural." },
          { href: "/meteorologia/mar", nome: "Mar", icone: "mar", resumo: "Altura e direção das ondas e temperatura da água na costa." },
          { href: "/meteorologia/clima", nome: "Clima", icone: "chuva", resumo: "Temperatura e precipitação de cada concelho por dia e evolução anual desde 1980." },
          { href: "/meteorologia/lua", nome: "Lua", icone: "lua", resumo: "Fase da Lua em cada dia e horas a que nasce e se põe." },
          { href: "/meteorologia/sismos", nome: "Sismos", icone: "sismo", resumo: "Sismos dos últimos dias, com a magnitude e a intensidade." },
        ] },
        { titulo: "Água e resíduos", itens: [
          { href: "/agua-da-torneira", nome: "Água da torneira", icone: "agua-da-torneira", resumo: "Preço, perdas na rede e qualidade da água em cada concelho." },
          { href: "/lixo", nome: "Resíduos urbanos", icone: "lixo", resumo: "Resíduos recolhidos em cada concelho, composição e destino: reciclagem, incineração ou aterro." },
          { href: "/rios", nome: "Rios e bacias hidrográficas", icone: "rios", resumo: "Percurso da água de qualquer ponto até ao mar, bacias, lagoas e estado das massas de água." },
          { href: "/albufeiras", nome: "Albufeiras", icone: "albufeira", resumo: "Volume de água armazenado nas albufeiras, por bacia hidrográfica, todas as semanas." },
          { href: "/praias", nome: "Praias", icone: "praias", resumo: "Praias com Bandeira Azul, estado do mar e qualidade da água." },
          { href: "/aguas-balneares", nome: "Águas balneares", icone: "aguas-balneares", resumo: "Qualidade da água de cada praia, no mar e nos rios, na última época balnear." },
        ] },
        { titulo: "Energia, ar e incêndios", itens: [
          { href: "/eletricidade", nome: "Eletricidade", icone: "eletricidade", resumo: "Preço em cada hora, produção por fonte e, em cada concelho, consumo, painéis solares e interrupções." },
          { href: "/centrais-eletricas", nome: "Centrais elétricas", icone: "centrais-eletricas", resumo: "Mapa dos aerogeradores, centrais solares, barragens e outras centrais, desde 1991." },
          { href: "/qualidade-do-ar", nome: "Qualidade do ar", icone: "ar", resumo: "Medições de cada estação, por hora, nas últimas 24 horas." },
          { href: "/poluentes", nome: "Emissões de poluentes", icone: "poluentes", resumo: "Emissões de cada poluente, setores que as produzem e metas europeias." },
          { href: "/emissoes-industriais", nome: "Emissões industriais", icone: "emissoes-industriais", resumo: "CO₂ emitido por cada central, fábrica e companhia aérea, desde 2008." },
          { href: "/minas", nome: "Minas e pedreiras", icone: "minas", resumo: "Minas em atividade, prospeção de lítio, pedreiras, minas abandonadas e águas minerais." },
          { href: "/incendios", nome: "Incêndios rurais", icone: "incendio", resumo: "Área ardida em cada ano desde 2001 e em cada distrito." },
        ] },
        { titulo: "Natureza", itens: [
          { href: "/areas-protegidas", nome: "Áreas protegidas", icone: "areas-protegidas", resumo: "Parques, reservas e monumentos naturais, com mapa, ocupação do solo, área ardida e espécies." },
          { href: "/ocupacao-do-solo", nome: "Ocupação do solo", icone: "ocupacao-do-solo", resumo: "Florestas, agricultura, pastagens, matos e território artificializado desde 1995, no continente e em cada concelho." },
          { href: "/relevo", nome: "Relevo", icone: "relevo", resumo: "Serras, altitudes e terreno de cada concelho em três dimensões." },
          { href: "/geologia", nome: "Geologia", icone: "geologia", resumo: "Idade e tipo das rochas de cada concelho, vulcões dos Açores e geossítios." },
          { href: "/mar", nome: "Mar português", icone: "oceano", resumo: "Profundidade do mar, zona económica exclusiva, pesca, portos e avistamentos de orcas." },
        ] },
      ],
    },
    {
      id: "territorio", nome: "Território", href: "/concelhos", icone: "concelhos", resumo: "Indicadores de cada concelho, distrito e região, e serviços públicos mais próximos.",
      grupos: [
        { titulo: "Unidades territoriais", itens: [
          { href: "/concelhos", nome: "Concelhos", icone: "concelhos", total: 308, resumo: "Dados de cada concelho, com mapa e posição no país." },
          { href: "/distritos", nome: "Distritos", icone: "capital", resumo: "Os 18 distritos e as regiões autónomas, num mapa." },
          { href: "/regioes", nome: "Regiões", icone: "superficie", resumo: "Regiões NUTS II e sub-regiões NUTS III, num mapa." },
        ] },
        { titulo: "Comparar territórios", itens: [
          { href: "/concelhos/atlas", nome: "Atlas dos concelhos", icone: "atlas", resumo: "Relação entre dois ou três indicadores nos 308 concelhos, também em 3D." },
          { href: "/concelhos/comparar", nome: "Comparar concelhos", icone: "comparar-territorios", resumo: "Comparação de até quatro concelhos com o valor do país." },
          { href: "/concelhos/encontrar", nome: "Encontrar concelhos", icone: "encontrar", resumo: "Concelhos com os melhores valores nos critérios que escolher." },
        ] },
        { titulo: "Transportes e serviços", itens: [
          { href: "/hospitais", nome: "Hospitais do SNS", icone: "hospitais", resumo: "Mapa dos hospitais, distância ao local onde está e indicadores de cada hospital." },
          { href: "/em-movimento", nome: "Em movimento", icone: "em-movimento", resumo: "Metro, comboios, autocarros e barcos em direto, e o itinerário mais rápido entre dois sítios." },
          { href: "/espaco-aereo", nome: "Espaço aéreo", icone: "espaco-aereo", resumo: "Aviões em direto no continente, na Madeira e nos Açores, e voos por dia desde 2013." },
          { href: "/transportes", nome: "Mapa dos transportes", icone: "transportes", resumo: "Comboios, metro, estradas, portagens, radares fixos e aeroportos de todo o país." },
          { href: "/combustiveis", nome: "Combustíveis", icone: "combustiveis", resumo: "Preço em cada posto de abastecimento e os mais baratos em cada concelho." },
          { href: "/servicos-publicos", nome: "Lojas e Espaços Cidadão", icone: "servicos", resumo: "Morada, horário e serviços de cada Loja do Cidadão e Espaço Cidadão." },
        ] },
        { titulo: "Dados por concelho", itens: [
          { href: "/alojamento-local", nome: "Alojamento local", icone: "alojamento", resumo: "Alojamentos registados, por concelho e freguesia." },
          { href: "/seguranca-social", nome: "Segurança Social", icone: "protecao-social", resumo: "Pensões, subsídios, abono de família e licenças parentais em cada concelho." },
        ] },
      ],
    },
    {
      id: "politica", nome: "Política", href: "/eleicoes", icone: "parlamento", resumo: "Instituições, resultados eleitorais, contas públicas e contratos.",
      grupos: [
        { titulo: "Instituições", itens: [
          { href: "/parlamento", nome: "Parlamento", icone: "parlamento", resumo: "Deputados, iniciativas e votações da legislatura atual." },
          { href: "/parlamento/agenda", nome: "Agenda do Parlamento", icone: "agenda", resumo: "Reuniões do Plenário e das comissões, por semana, e composição de cada comissão." },
          { href: "/parlamento-europeu", nome: "Parlamento Europeu", icone: "parlamento-europeu", resumo: "Eurodeputados portugueses, atividade e votações de cada um." },
          { href: "/contas-dos-partidos", nome: "Contas dos partidos", icone: "contas-dos-partidos", resumo: "Rendimentos por origem, gastos, ativo e passivo de cada partido desde 2015." },
          { href: "/presidente", nome: "Presidente da República", icone: "presidente", resumo: "Promulgações, vetos e decretos por decidir." },
          { href: "/diario-da-republica", nome: "Diário da República", icone: "diario", resumo: "Diplomas publicados na 1.ª série nos últimos dias, com o sumário oficial." },
          { href: "/eleicoes/democracia", nome: "Democracia desde 1974", icone: "cravo", resumo: "Presidentes, governos e composição da Assembleia desde o 25 de Abril de 1974." },
          { href: "/governos", nome: "Composição dos governos", icone: "governos", resumo: "Membros do Conselho de Ministros em cada data e tempo no cargo, desde 2015." },
          { href: "/chefes-do-governo", nome: "Chefes do Governo desde 1820", icone: "chefes", resumo: "Lista dos chefes do Governo e tempo de cada um no cargo." },
        ] },
        { titulo: "Eleições", itens: menuEleicoes() },
        { titulo: "Comunicação social", itens: [
          { href: "/comunicacao-social", nome: "Jornais, rádios e televisões", icone: "comunicacao-social", resumo: "Proprietários dos canais de televisão, das rádios e dos jornais, registos de cada concelho e contas das empresas." },
          { href: "/publicidade-do-estado", nome: "Publicidade do Estado", icone: "publicidade-do-estado", resumo: "Valor pago por cada entidade pública a jornais, rádios, televisões e meios digitais, por campanha." },
          { href: "/partidos-na-televisao", nome: "Partidos nos noticiários", icone: "partidos-na-televisao", resumo: "Presença de cada partido nos noticiários de horário nobre, por canal e por ano, e nas campanhas eleitorais." },
          { href: "/sondagens", nome: "Sondagens", icone: "sondagens", resumo: "Resultados e ficha técnica das sondagens depositadas na ERC e registo dos depósitos desde 2011." },
        ] },
        { titulo: "Finanças públicas", itens: [
          { href: "/contas-do-estado", nome: "Contas do Estado", icone: "contas-do-estado", resumo: "Receitas e despesas das administrações públicas, por tipo e função, desde 1995." },
          { href: "/orcamento", nome: "Orçamento do Estado", icone: "orcamento", resumo: "Votação do Orçamento e das propostas de alteração, por partido." },
          { href: "/empresas-do-estado", nome: "Empresas do Estado", icone: "empresas-do-estado", resumo: "Contas, trabalhadores e dinheiro recebido do Estado de cada empresa pública, com uma ficha por empresa." },
          { href: "/financas-das-camaras", nome: "Finanças das câmaras", icone: "financas-das-camaras", resumo: "Receitas, despesas, dívida e trabalhadores de cada câmara municipal, desde 2003." },
          { href: "/fundos-europeus", nome: "Fundos europeus", icone: "fundos-europeus", resumo: "Valores aprovados e pagos pelo PRR e pelo Portugal 2030, por área e concelho." },
          { href: "/apoios-publicos", nome: "Apoios públicos", icone: "apoios-publicos", resumo: "Subvenções a empresas, associações e pessoas, por entidade, beneficiário e finalidade." },
          { href: "/patrimonio-doado", nome: "Património público doado", icone: "patrimonio-doado", resumo: "Terrenos, viaturas e equipamento doados por entidades públicas." },
          { href: "/tribunal-de-contas", nome: "Tribunal de Contas", icone: "tribunal-de-contas", resumo: "Relatórios de auditoria desde 1999, por tema e concelho." },
          { href: "/beneficios-fiscais", nome: "Benefícios fiscais", icone: "beneficios-fiscais", resumo: "Imposto que empresas e associações deixam de pagar, por beneficiário e tipo de benefício." },
        ] },
        { titulo: "Contratos públicos", itens: [
          { href: "/contratos", nome: "Contratos públicos", icone: "contratos", resumo: "Contratos de todas as entidades públicas do país desde 2012, por procedimento, entidade e empresa." },
          { href: "/contratos/camaras", nome: "Contratos das câmaras", icone: "contratos-camaras", resumo: "Contratos de cada câmara municipal desde 2012, antes e depois das eleições e por partido." },
          { href: "/contratos/entidades", nome: "Contratos por entidade", icone: "contratos-entidades", resumo: "Ficha de cada entidade pública e de cada empresa, com os contratos, os sinais de alerta e a evolução desde 2012." },
          { href: "/contratos/lupa", nome: "Análise dos contratos do país", icone: "lupa", resumo: "Ajustes diretos com valor próximo do limite legal, contratos repetidos com a mesma empresa e concursos com um só concorrente." },
          { href: "/contratos/recentes", nome: "Contratos recentes", icone: "recentes", resumo: "Contratos publicados nos últimos dias, no país e em cada concelho." },
          { href: "/contratos/concursos", nome: "Concursos abertos", icone: "concursos", resumo: "Concursos públicos que ainda aceitam propostas, com prazo, preço base e lotes." },
          { href: "/contratos/alteracoes", nome: "Alterações a contratos", icone: "alteracoes", resumo: "Contratos com preço ou prazo alterado depois da assinatura e motivo da alteração." },
          { href: "/contratos/natal", nome: "Contratos de Natal", icone: "natal", resumo: "Iluminações, festas e cabazes de Natal contratados em cada concelho, desde 2012." },
        ] },
      ],
    },
    {
      id: "mundo", nome: "Europa e mundo", href: "/europa", icone: "europa-e-mundo", resumo: "Comparação de Portugal com os outros países.",
      grupos: [
        { titulo: "Na Europa", itens: [
          { href: "/europa", nome: "Portugal na Europa", icone: "europa", resumo: "Posição de Portugal entre os 27 países da União Europeia." },
          { href: "/europa/regioes", nome: "Regiões portuguesas na Europa", icone: "regioes-ue", resumo: "Comparação das regiões portuguesas com as restantes regiões da União Europeia." },
          { href: "/precos-na-europa", nome: "Preços na Europa", icone: "precos-na-europa", resumo: "Nível de preços de cada país europeu, por tipo de produto e serviço." },
          { href: "/europa/orcamento", nome: "Orçamento da União Europeia", icone: "orcamento-ue", resumo: "Contribuição de cada país para o orçamento da União Europeia e fundos recebidos." },
          { href: "/metros-da-europa", nome: "Metros da União Europeia", icone: "metros-da-europa", resumo: "Extensão, estações e passageiros das 40 redes de metro, desenhadas na mesma escala." },
          { href: "/edificios-da-uniao", nome: "Sedes das instituições europeias", icone: "edificios-da-uniao", resumo: "Maquetes em 3D dos sete edifícios, funções de cada instituição e quem as dirige." },
        ] },
        { titulo: "No mundo", itens: [
          { href: "/onu", nome: "Portugal na ONU", icone: "onu", resumo: "Votações da Assembleia Geral desde 1946, Conselho de Segurança, missões de paz e contribuições de cada país." },
          { href: "/nato", nome: "Portugal na NATO", icone: "nato", resumo: "Os 32 países, despesa em defesa de cada um desde 1971 e estruturas da NATO em Portugal." },
          { href: "/lingua-portuguesa", nome: "Países de língua portuguesa", icone: "lingua-portuguesa", resumo: "Hino, residentes em Portugal, comércio, voos e votações na ONU de cada um dos nove países." },
          { href: "/mundo", nome: "Portugal no mundo", icone: "mundo", resumo: "Comparação com a União Europeia, a OCDE e os países de língua portuguesa." },
          { href: "/migracoes", nome: "Migrações", icone: "migracoes", resumo: "Residentes estrangeiros, nacionalidades, entradas e saídas do país." },
        ] },
      ],
    },
    { id: "simuladores", nome: "Simuladores", href: "/simuladores", icone: "simuladores", resumo: "Cálculos com as regras e os dados oficiais em vigor.", grupos: SIMULADORES },
    {
      id: "explorar", nome: "Explorar", icone: "historias", resumo: "História, infográficos, teste de conhecimentos e calendário.",
      grupos: [
        { titulo: "Portugal em imagens", itens: [
          { href: "/historia-de-portugal", nome: "História de Portugal", icone: "historia-de-portugal", resumo: "Reis, território, expansão marítima, constituições e monumentos, do século XII à atualidade." },
          { href: "/maquina-do-tempo", nome: "Portugal desde 1960", icone: "maquina", resumo: "Dados de um ano à escolha, desde 1960, comparados com os atuais." },
          { href: "/infograficos", nome: "Infográficos", icone: "infograficos", resumo: "Principais indicadores do país representados com ilustrações." },
          { href: "/historias", nome: "Histórias com dados", icone: "historias", resumo: "Temas do país explicados com dados oficiais e gráficos animados." },
          ...(ano ? [{ href: `/ano/${ano}`, nome: `${ano} em números`, icone: "ano", resumo: "Principais indicadores do ano e posição de Portugal na UE." }] : []),
        ] },
        { titulo: "Teste e calendário", itens: [
          { href: "/acha-que-sabe", nome: "Teste de conhecimentos", icone: "acha", resumo: "Perguntas sobre Portugal, com respostas baseadas nos dados oficiais." },
          { href: "/calendario", nome: "Feriados e férias", icone: "ferias", resumo: "Feriados nacionais, regionais e municipais, pontes, mudança da hora e planeador de férias." },
        ] },
        { titulo: "Sobre os dados", itens: [
          { href: "/fontes", nome: "Fontes e metodologia", icone: "fontes", resumo: "Origem dos dados, recolha, validação e licenças." },
          { href: "/glossario", nome: "Glossário", icone: "glossario", resumo: "Definição dos termos usados nos indicadores, em linguagem simples." },
          { href: "/faq", nome: "Perguntas frequentes", icone: "faq", resumo: "Descrição do site, origem dos dados e condições de utilização." },
          { href: "/sobre", nome: "Sobre o Lusómetro", icone: "sobre", resumo: "Objetivo do site, princípios e contactos." },
        ] },
      ],
    },
  ];
  return guardadas;
}
