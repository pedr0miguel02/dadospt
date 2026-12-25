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
    { href: "/simuladores/salario-liquido", nome: "Salário líquido", icone: "salario", resumo: "O líquido, os descontos e o custo para a empresa." },
    { href: "/simuladores/irs", nome: "IRS", icone: "irs", resumo: "O imposto do ano, as deduções e o reembolso." },
    { href: "/simuladores/recibos-verdes", nome: "Recibos verdes", icone: "recibos-verdes", resumo: "O que fica depois do IRS, do IVA e da Segurança Social." },
    { href: "/simuladores/subsidio-de-desemprego", nome: "Subsídio de desemprego", icone: "sim-desemprego", resumo: "Quanto se recebe por mês, a regra que o decide e até quando." },
    { href: "/simuladores/fim-do-contrato", nome: "Compensação no fim do contrato", icone: "fim-do-contrato", resumo: "Os dias de salário por cada ano, com a lei de cada período." },
    { href: "/simuladores/reforma", nome: "Quando me posso reformar", icone: "sim-reforma", resumo: "A idade sem corte, o corte por antecipar e o aumento por esperar." },
    { href: "/simuladores/dias-para-o-estado", nome: "Dias para o Estado", icone: "dia-fiscal", resumo: "Até que dia do ano o salário paga impostos." },
    { href: "/simuladores/onde-fico", nome: "Onde fico eu?", icone: "decis", resumo: "O lugar do seu agregado na distribuição do rendimento." },
  ] },
  { titulo: "Casa", itens: [
    { href: "/simuladores/comprar-ou-arrendar", nome: "Comprar ou arrendar", icone: "sim-compra-renda", resumo: "Ao fim de quantos anos compensa comprar, com as suas hipóteses." },
    { href: "/simuladores/credito-habitacao", nome: "Crédito à habitação", icone: "credito", resumo: "A prestação da casa com a Euribor, o spread e o prazo." },
    { href: "/simuladores/imt", nome: "IMT e imposto do selo", icone: "imt", resumo: "Os impostos a pagar na compra de uma casa, com o IMT Jovem." },
    { href: "/simuladores/imi", nome: "IMI", icone: "imi", resumo: "O imposto da casa com a taxa de cada município." },
    { href: "/simuladores/conta-da-luz", nome: "Conta da luz", icone: "conta-da-luz", resumo: "A fatura linha a linha e todas as ofertas, com o seu consumo." },
    { href: "/simuladores/renda", nome: "Quanto sobe a minha renda", icone: "renda", resumo: "A nova renda com o coeficiente de atualização do ano." },
  ] },
  { titulo: "Carro", itens: [
    { href: "/simuladores/custo-do-carro", nome: "Quanto custa ter carro", icone: "custo-carro", resumo: "Combustível, IUC, crédito e o resto, por ano e por quilómetro." },
    { href: "/simuladores/iuc", nome: "IUC", icone: "iuc", resumo: "O imposto anual de um carro ou de uma mota." },
    { href: "/simuladores/credito-automovel", nome: "Crédito automóvel", icone: "credito-auto", resumo: "A prestação, a TAEG e o imposto do selo do crédito para o carro." },
  ] },
  { titulo: "Poupança e preços", itens: [
    { href: "/simuladores/inflacao", nome: "Poder de compra", icone: "inflacao", resumo: "Quanto vale hoje o dinheiro de outros anos." },
    { href: "/simuladores/a-minha-inflacao", nome: "A minha inflação", icone: "cabaz", resumo: "A subida dos preços do que compra, classe a classe." },
    { href: "/simuladores/investimento", nome: "Investimento", icone: "investimento", resumo: "Juros compostos, comissões, impostos e inflação." },
    { href: "/simuladores/certificados-de-aforro", nome: "Certificados de Aforro", icone: "sim-aforro", resumo: "Os juros da série F ano a ano, com os prémios e o IRS." },
    { href: "/simuladores/escudos", nome: "Escudos e euros", icone: "escudos", resumo: "A conversão nos dois sentidos, à taxa fixa." },
  ] },
  { titulo: "Eleições", itens: [
    { href: "/simuladores/hondt", nome: "Método de Hondt", icone: "hondt", resumo: "Quantos deputados com outros votos ou um círculo nacional." },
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
      id: "indicadores", nome: "Indicadores", href: "/indicadores", icone: "indicadores", resumo: "Os números oficiais do país, tema a tema, com a evolução, os filtros da fonte e a comparação europeia.",
      grupos: [
        ...FAMILIAS.map(([titulo, ids]) => ({ titulo, itens: ids.map(tema) })),
        { titulo: "População", itens: [
          { href: "/censos", nome: "Os censos desde 1864", icone: "censos", resumo: "Quanta gente teve cada concelho, com que idades, estudos e famílias." },
          { href: "/nomes", nome: "Os nomes dos bebés", icone: "nomes", resumo: "Quantos bebés recebem cada nome, os que sobem, os que descem e os que não foram admitidos." },
          { href: "/creches-e-lares", nome: "Creches e lares", icone: "creches-e-lares", resumo: "Para quantas crianças e para quantas pessoas mais velhas há lugar, em cada concelho." },
        ] },
        { titulo: "Economia e casa", itens: [
          { href: "/conjuntura", nome: "Conjuntura económica", icone: "conjuntura", resumo: "Atividade, preços, consumo, juros, exterior e contas públicas, lado a lado." },
          { href: "/trabalho", nome: "Mercado de trabalho", icone: "trabalho", resumo: "Emprego, desemprego, ofertas, salários e condições de trabalho." },
          { href: "/emprego-publico", nome: "Quem trabalha para o Estado", icone: "emprego-publico", resumo: "Quantos são, em que profissões, quanto ganham e quem entra e sai em cada ano." },
          { href: "/habitacao", nome: "Mercado da habitação", icone: "habitacao", resumo: "Crédito, juros, prestações, vendas, preços e construção." },
          { href: "/habitacao/jovens", nome: "Os jovens e a casa", icone: "jovens-casa", resumo: "Quantos vivem com os pais, com que idade saem e se compram ou arrendam." },
          { href: "/comercio-com-o-mundo", nome: "O que vendemos e compramos ao mundo", icone: "comercio-com-o-mundo", resumo: "Todos os bens, produto a produto e país a país, desde 1988, e o que exporta cada concelho." },
          { href: "/do-campo-a-mesa", nome: "Do campo à mesa", icone: "do-campo-a-mesa", resumo: "O que se produz cá do que se come, o que cada região dá e o que se vende lá fora." },
          { href: "/voos", nome: "Para onde se voa de Portugal", icone: "voos", resumo: "As rotas de cada aeroporto num painel de partidas, e os passageiros de cada país e de cada mês." },
          { href: "/turismo", nome: "Quem nos visita", icone: "chegadas", resumo: "De onde vêm os turistas, onde dormem, em que meses e o que muda em cada concelho." },
          { href: "/jogo-online", nome: "Jogo online", icone: "jogo-online", resumo: "Quanto se aposta, quanto volta em prémios e quanto fica, trimestre a trimestre." },
        ] },
        { titulo: "Justiça e segurança", itens: [
          { href: "/crime", nome: "Crime", icone: "crime", resumo: "Os crimes de cada concelho, as vítimas, os condenados e as prisões." },
          { href: "/tribunais", nome: "Tribunais", icone: "tribunais", resumo: "Os processos à espera, quanto demoram em cada comarca e quem lá trabalha." },
          { href: "/acidentes-na-estrada", nome: "Acidentes na estrada", icone: "acidentes-na-estrada", resumo: "A que horas, em que dias e em que concelhos se morre na estrada." },
        ] },
        { titulo: "Cultura e desporto", itens: [
          { href: "/cinema", nome: "Cinema", icone: "cinema", resumo: "Bilhetes, salas e filmes desde 1950, e cada região mês a mês." },
          { href: "/desporto", nome: "Desporto", icone: "desporto", resumo: "Os praticantes de cada modalidade, as mulheres, os clubes e os treinadores." },
        ] },
        { titulo: "Saúde e educação", itens: [
          { href: "/causas-de-morte", nome: "De que se morre", icone: "causas-de-morte", resumo: "As causas de morte em cada idade, em homens e em mulheres, e como mudaram." },
          { href: "/urgencias", nome: "Urgências", icone: "urgencias", resumo: "Quanto se espera em cada dia, por região, e as cores da triagem em cada hospital." },
          { href: "/listas-de-espera", nome: "Listas de espera", icone: "listas-de-espera", resumo: "Quantos esperam por uma cirurgia ou uma consulta, há quanto tempo e em que hospital." },
          { href: "/emergencia-medica", nome: "Chamadas para o 112", icone: "emergencia-medica", resumo: "As chamadas de cada dia, os motivos e os meios que saem para a rua." },
          { href: "/internamentos", nome: "Internamentos", icone: "internamentos", resumo: "Porque se vai parar ao hospital: motivos, idades, meses e hospitais." },
          { href: "/medicamentos", nome: "Medicamentos", icone: "medicamentos", resumo: "Quanto custam, para que servem, os genéricos e as reações adversas." },
          { href: "/ensaios-clinicos", nome: "Ensaios clínicos", icone: "ensaios-clinicos", resumo: "Os que se pedem em cada ano, as fases, as doenças e o tempo de espera." },
          { href: "/pisa", nome: "O que sabem os alunos", icone: "pisa", resumo: "As notas dos alunos de 15 anos no PISA, desde 2000, ao lado dos outros países." },
          { href: "/escolas", nome: "Escolas", icone: "escolas", resumo: "Quantos alunos acabam a tempo em cada escola, e o que seria de esperar." },
          { href: "/cursos-superiores", nome: "Cursos superiores", icone: "cursos-superiores", resumo: "Notas de entrada, quem fica, quem acaba a tempo e o desemprego, curso a curso." },
        ] },
        { titulo: "Acompanhar", itens: [
          { href: "/indicadores", nome: "Todos os indicadores", icone: "indicadores", resumo: "A lista completa, com procura e filtros." },
          { href: "/comparar", nome: "Comparar indicadores", icone: "comparar", resumo: "Dois indicadores no mesmo gráfico, ao longo do tempo." },
          { href: "/semana", nome: "Esta semana em números", icone: "semana", resumo: "Os valores novos dos últimos sete dias e o que vem a seguir." },
          { href: "/calendario/publicacoes", nome: "Calendário de publicações", icone: "calendario", resumo: "Quando se espera o próximo valor de cada indicador." },
        ] },
      ],
    },
    {
      id: "tempo", nome: "Tempo e ambiente", href: "/meteorologia", icone: "meteorologia", resumo: "O tempo de agora e dos próximos dias, o mar, o ar, a água e o fogo.",
      grupos: [
        { titulo: "Meteorologia", itens: [
          { href: "/meteorologia", nome: "O tempo agora", icone: "meteorologia", resumo: "O mapa do vento, da chuva, das nuvens e da temperatura, e o seu concelho hora a hora." },
          { href: "/meteorologia/previsao", nome: "Previsão", icone: "sol", resumo: "Cinco dias em cada distrito e em cada ilha, segundo o IPMA." },
          { href: "/meteorologia/avisos", nome: "Avisos", icone: "aviso", resumo: "Os avisos em vigor e o perigo de incêndio rural." },
          { href: "/meteorologia/mar", nome: "Mar", icone: "mar", resumo: "As ondas, a direção e a temperatura da água na costa." },
          { href: "/meteorologia/clima", nome: "Clima", icone: "chuva", resumo: "Cada concelho dia a dia, e o calor e o frio desde 1980." },
          { href: "/meteorologia/lua", nome: "Lua", icone: "lua", resumo: "A fase de cada dia e as horas a que nasce e se põe." },
          { href: "/meteorologia/sismos", nome: "Sismos", icone: "sismo", resumo: "Os sismos dos últimos dias, com a magnitude e a intensidade." },
        ] },
        { titulo: "Água e lixo", itens: [
          { href: "/agua-da-torneira", nome: "Água da torneira", icone: "agua-da-torneira", resumo: "Quanto custa em cada concelho, quanta se perde e se é segura." },
          { href: "/lixo", nome: "O lixo que fazemos", icone: "lixo", resumo: "Quanto lixo faz cada concelho, o que vai no saco e o que acaba no aterro." },
          { href: "/rios", nome: "Rios e bacias", icone: "rios", resumo: "O caminho da água de qualquer sítio até ao mar, as bacias, as lagoas e o estado dos rios." },
          { href: "/albufeiras", nome: "Albufeiras", icone: "albufeira", resumo: "A água guardada nas barragens, bacia a bacia, semana a semana." },
          { href: "/praias", nome: "Praias", icone: "praias", resumo: "As praias com Bandeira Azul, o mar de hoje e a qualidade da água." },
          { href: "/aguas-balneares", nome: "Águas balneares", icone: "aguas-balneares", resumo: "A qualidade da água de cada praia e rio na última época balnear." },
        ] },
        { titulo: "Energia, ar e fogo", itens: [
          { href: "/eletricidade", nome: "Eletricidade", icone: "eletricidade", resumo: "De onde vem a eletricidade de cada mês: água, vento, sol, gás e o que se importa." },
          { href: "/centrais-eletricas", nome: "Centrais elétricas", icone: "centrais-eletricas", resumo: "Cada aerogerador, central solar e barragem no mapa, desde 1991." },
          { href: "/qualidade-do-ar", nome: "Qualidade do ar", icone: "ar", resumo: "Cada estação de medição, hora a hora, nas últimas 24 horas." },
          { href: "/poluentes", nome: "Poluição do ar", icone: "poluentes", resumo: "De onde vêm as partículas, o amoníaco e os outros poluentes, e o que falta cumprir." },
          { href: "/emissoes-industriais", nome: "Emissões industriais", icone: "emissoes-industriais", resumo: "O CO₂ de cada central, fábrica e companhia aérea, no mapa e desde 2008." },
          { href: "/minas", nome: "Minas e pedreiras", icone: "minas", resumo: "Onde há minas e se procura lítio, as pedreiras, as minas antigas e as águas minerais." },
          { href: "/incendios", nome: "Incêndios rurais", icone: "incendio", resumo: "Quanto ardeu em cada ano desde 2001 e em cada distrito." },
        ] },
        { titulo: "Natureza", itens: [
          { href: "/areas-protegidas", nome: "Áreas protegidas", icone: "areas-protegidas", resumo: "Os parques, as reservas e os monumentos naturais: o mapa, o terreno, o fogo e os animais." },
          { href: "/relevo", nome: "Relevo", icone: "relevo", resumo: "As serras, as altitudes e o terreno de cada concelho em três dimensões." },
          { href: "/geologia", nome: "Geologia", icone: "geologia", resumo: "A idade do chão, as rochas de cada concelho, os vulcões dos Açores e os geossítios." },
          { href: "/mar", nome: "O mar português", icone: "oceano", resumo: "O fundo do mar, a zona económica exclusiva, a pesca, os portos e as orcas." },
        ] },
      ],
    },
    {
      id: "territorio", nome: "Território", href: "/concelhos", icone: "concelhos", resumo: "Os números de cada concelho, distrito e região, e os serviços perto de si.",
      grupos: [
        { titulo: "Escolher um lugar", itens: [
          { href: "/concelhos", nome: "Concelhos", icone: "concelhos", total: 308, resumo: "Os números de cada concelho, com o mapa e a posição no país." },
          { href: "/distritos", nome: "Distritos", icone: "capital", resumo: "Os 18 distritos e as regiões autónomas, num mapa." },
          { href: "/regioes", nome: "Regiões", icone: "superficie", resumo: "As regiões NUTS II e as sub-regiões NUTS III, num mapa." },
        ] },
        { titulo: "Comparar lugares", itens: [
          { href: "/concelhos/atlas", nome: "Atlas dos concelhos", icone: "atlas", resumo: "Cruzar dois ou três indicadores nos 308 concelhos, também em 3D." },
          { href: "/concelhos/comparar", nome: "Comparar concelhos", icone: "comparar-territorios", resumo: "Até quatro concelhos lado a lado, com o valor do país." },
          { href: "/concelhos/encontrar", nome: "Encontrar concelhos", icone: "encontrar", resumo: "Os concelhos entre os melhores em tudo o que escolher." },
        ] },
        { titulo: "Perto de si", itens: [
          { href: "/hospitais", nome: "Hospitais do SNS", icone: "hospitais", resumo: "Os hospitais no mapa, os mais perto de si e como está cada um." },
          { href: "/transportes", nome: "Transportes públicos", icone: "transportes", resumo: "O metro e os autocarros de Lisboa e do Porto, e que linha apanhar." },
          { href: "/combustiveis", nome: "Combustíveis", icone: "combustiveis", resumo: "O preço em cada posto e os mais baratos perto de si." },
          { href: "/servicos-publicos", nome: "Lojas e Espaços Cidadão", icone: "servicos", resumo: "Onde tratar de assuntos com o Estado, com a morada e o horário." },
        ] },
        { titulo: "Concelho a concelho", itens: [
          { href: "/alojamento-local", nome: "Alojamento local", icone: "alojamento", resumo: "As casas registadas para turistas, por concelho e freguesia." },
          { href: "/seguranca-social", nome: "Segurança Social", icone: "protecao-social", resumo: "Pensões, subsídios, abono e licenças parentais em cada concelho." },
        ] },
      ],
    },
    {
      id: "politica", nome: "Política", href: "/eleicoes", icone: "parlamento", resumo: "Quem decide, como se votou e para onde vai o dinheiro público.",
      grupos: [
        { titulo: "Quem decide", itens: [
          { href: "/parlamento", nome: "Parlamento", icone: "parlamento", resumo: "Os deputados, as iniciativas e as votações da legislatura atual." },
          { href: "/parlamento/agenda", nome: "Agenda do Parlamento", icone: "agenda", resumo: "O Plenário e as comissões, semana a semana, e quem está em cada comissão." },
          { href: "/parlamento-europeu", nome: "Parlamento Europeu", icone: "parlamento-europeu", resumo: "Os eurodeputados portugueses, como votou cada um e quando decidiram." },
          { href: "/presidente", nome: "Presidente da República", icone: "presidente", resumo: "Promulgações, vetos e decretos à espera de decisão." },
          { href: "/diario-da-republica", nome: "As leis da semana", icone: "diario", resumo: "O que saiu na 1.ª série do Diário da República, com o sumário oficial." },
          { href: "/eleicoes/democracia", nome: "Desde o 25 de Abril", icone: "cravo", resumo: "Presidentes, governos e a Assembleia, dia a dia, desde 1974." },
          { href: "/governos", nome: "Quem passou pelo Governo", icone: "governos", resumo: "O Conselho de Ministros em cada data, quem ocupou cada pasta e por quanto tempo, desde 2015." },
          { href: "/chefes-do-governo", nome: "Dois séculos de governos", icone: "chefes", resumo: "Todos os chefes do Governo desde 1820 e quanto tempo esteve cada um." },
        ] },
        { titulo: "Eleições", itens: menuEleicoes() },
        { titulo: "Dinheiro público", itens: [
          { href: "/contas-do-estado", nome: "Contas do Estado", icone: "contas-do-estado", resumo: "De onde vem e para onde vai cada euro, ano a ano desde 1995." },
          { href: "/orcamento", nome: "Orçamento do Estado", icone: "orcamento", resumo: "Como cada partido vota o Orçamento e as propostas de alteração." },
          { href: "/financas-das-camaras", nome: "Finanças das câmaras", icone: "financas-das-camaras", resumo: "As contas de cada câmara desde 2003, rubrica a rubrica, a dívida e os trabalhadores." },
          { href: "/fundos-europeus", nome: "Fundos europeus", icone: "fundos-europeus", resumo: "O que o PRR e o Portugal 2030 aprovaram e pagaram, por área e por concelho." },
          { href: "/apoios-publicos", nome: "Apoios públicos", icone: "apoios-publicos", resumo: "Os subsídios a empresas, associações e pessoas: quem dá, quem recebe e para quê." },
          { href: "/patrimonio-doado", nome: "Património doado", icone: "patrimonio-doado", resumo: "Terrenos, viaturas e equipamento que as entidades públicas deram, um a um." },
          { href: "/tribunal-de-contas", nome: "Tribunal de Contas", icone: "tribunal-de-contas", resumo: "Todos os relatórios desde 1999, por tema e por concelho." },
          { href: "/beneficios-fiscais", nome: "Benefícios fiscais", icone: "beneficios-fiscais", resumo: "O imposto que empresas e associações deixam de pagar, e quais mais beneficiam." },
        ] },
        { titulo: "Contratos públicos", itens: [
          { href: "/contratos", nome: "Contratos públicos", icone: "contratos", resumo: "O que o Estado e as autarquias contratam, e com quem, desde 2012." },
          { href: "/contratos/lupa", nome: "Contratos à lupa", icone: "lupa", resumo: "Ajustes diretos encostados ao limite, as mesmas empresas e concursos com um só concorrente." },
          { href: "/contratos/recentes", nome: "Acabados de publicar", icone: "recentes", resumo: "Os contratos dos últimos dias, no país e em cada concelho." },
          { href: "/contratos/concursos", nome: "Concursos abertos", icone: "concursos", resumo: "Os concursos públicos que ainda recebem propostas, com prazos, preço base e lotes." },
          { href: "/contratos/alteracoes", nome: "Alterações a contratos", icone: "alteracoes", resumo: "Os contratos que mudaram de preço ou de prazo depois de assinados, e porquê." },
          { href: "/contratos/natal", nome: "Contratos de Natal", icone: "natal", resumo: "As luzes, as festas e os cabazes de Natal que cada concelho contratou, desde 2012." },
        ] },
      ],
    },
    {
      id: "mundo", nome: "Europa e mundo", href: "/europa", icone: "europa", resumo: "Portugal ao lado dos outros países.",
      grupos: [
        { titulo: "Na Europa", itens: [
          { href: "/europa", nome: "Portugal na Europa", icone: "europa", resumo: "A posição de Portugal entre os 27 países da União Europeia." },
          { href: "/europa/regioes", nome: "As regiões na Europa", icone: "regioes-ue", resumo: "As regiões portuguesas entre as regiões da União Europeia." },
          { href: "/precos-na-europa", nome: "Preços na Europa", icone: "precos-na-europa", resumo: "Quanto custam as mesmas coisas em cada país, dos alimentos aos restaurantes." },
          { href: "/europa/orcamento", nome: "Quem paga e quem recebe", icone: "orcamento-ue", resumo: "O que cada país entrega ao orçamento da União Europeia e o que recebe dele." },
          { href: "/edificios-da-uniao", nome: "Os edifícios da União", icone: "edificios-da-uniao", resumo: "Os sete edifícios onde se decide, em maquetes que rodam, e o que muda em Portugal." },
        ] },
        { titulo: "No mundo", itens: [
          { href: "/onu", nome: "Portugal na ONU", icone: "onu", resumo: "Quem vota como Portugal, todas as votações desde 1946, o Conselho de Segurança, os capacetes azuis e quem paga." },
          { href: "/nato", nome: "Portugal na NATO", icone: "nato", resumo: "Os 32 países, quem a dirige, quanto gasta cada um em defesa desde 1971 e o que há em Portugal." },
          { href: "/lingua-portuguesa", nome: "Os países de língua portuguesa", icone: "lingua-portuguesa", resumo: "Os hinos, quem vive cá, o comércio, os voos e os votos na ONU de cada um dos nove." },
          { href: "/mundo", nome: "Portugal no mundo", icone: "mundo", resumo: "Ao lado da UE, da OCDE e dos países de língua portuguesa." },
          { href: "/migracoes", nome: "Migrações", icone: "migracoes", resumo: "Quem vive cá vindo de fora, de que países, e quem entra e sai." },
        ] },
      ],
    },
    { id: "simuladores", nome: "Simuladores", href: "/simuladores", icone: "simuladores", resumo: "Contas feitas com as regras e os dados oficiais em vigor.", grupos: SIMULADORES },
    {
      id: "explorar", nome: "Explorar", icone: "historias", resumo: "O país contado, desenhado e posto à prova.",
      grupos: [
        { titulo: "Ver o país", itens: [
          { href: "/historia-de-portugal", nome: "História de Portugal", icone: "historia-de-portugal", resumo: "Nove séculos num fio: os reis, o território, o mundo, as constituições e os monumentos." },
          { href: "/maquina-do-tempo", nome: "Máquina do tempo", icone: "maquina", resumo: "Portugal num ano à escolha, desde 1960, ao lado de hoje." },
          { href: "/infograficos", nome: "Portugal em infográficos", icone: "infograficos", resumo: "Os números principais do país, desenhados a partir dos dados." },
          { href: "/historias", nome: "Histórias com dados", icone: "historias", resumo: "Temas do país contados passo a passo, com gráficos que mudam ao descer." },
          ...(ano ? [{ href: `/ano/${ano}`, nome: `${ano} em números`, icone: "ano", resumo: "O ano nos números principais e o lugar de Portugal na UE." }] : []),
        ] },
        { titulo: "Jogar e planear", itens: [
          { href: "/acha-que-sabe", nome: "Acha que sabe?", icone: "acha", resumo: "O jogo: adivinhe os números de Portugal antes de os ver." },
          { href: "/calendario", nome: "Feriados e férias", icone: "ferias", resumo: "Feriados nacionais, regionais e municipais, pontes, mudança da hora e o planeador de férias." },
        ] },
        { titulo: "Sobre os dados", itens: [
          { href: "/fontes", nome: "Fontes e metodologia", icone: "fontes", resumo: "De onde vêm os dados, como se recolhem e validam, e as licenças." },
          { href: "/glossario", nome: "Glossário", icone: "glossario", resumo: "Os termos dos indicadores, explicados em português simples." },
          { href: "/faq", nome: "Perguntas frequentes", icone: "faq", resumo: "O que é o site, de onde vêm os números e como os usar." },
          { href: "/sobre", nome: "Sobre o Lusómetro", icone: "sobre", resumo: "Quem faz o site, porquê, e como contactar." },
        ] },
      ],
    },
  ];
  return guardadas;
}
