/**
 * Painéis temáticos: um assunto num só sítio, com os últimos valores oficiais arrumados como quem o segue os
 * procura. O mercado da habitação (/habitacao: crédito, juros, prestações, vendas, preços e construção), o
 * mercado de trabalho (/trabalho) e a conjuntura económica (/conjuntura). Cada cartão é um indicador que já
 * existe no site (com página própria, uma das suas linhas, ou uma série do Banco de Portugal): aqui só se
 * juntam, com o valor e a variação que cada página mostra e a ligação para ela. Nada se calcula de novo.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { serieBP, urlIndicadorBP, type CopiaBP } from "./bportugal";
import type { CartaoPartilha } from "./cartaoPartilha";
import { itemDeResumo, lista } from "./cartoes/comum";
import { catalogoBPortugal } from "./catalogoBPortugal";
import { modeloPagina, paginaPorSlug, resumo, type Resumo } from "./dados";
import { anterior, POR_ANO } from "./periodos";
import type { Ponto, SerieCliente } from "./tipos";
import { variacaoSerie } from "./variacao";

/** Um indicador do painel: de uma página do site, de uma das suas linhas, ou do Banco de Portugal. */
type Fonte =
  | { pagina: string; nome?: string }
  | { pagina: string; linha: RegExp; nome: string }
  | { bportugal: string; nome?: string };

export interface CartaoPainel extends Resumo {
  href: string;
}

/** Um indicador do Banco de Portugal publicado só por região: uma linha por região, sem total do país. */
export interface RegioesPainel {
  nome: string;
  /** A explicação do indicador no catálogo do Banco de Portugal (vai para o «i»). */
  explicacao: string;
  href: string;
  unidade: string;
  casas: number;
  periodo: string;
  freq: CartaoPainel["freq"];
  linhas: { nome: string; valor: number; antes: number | null }[];
}

export interface SeccaoPainel {
  id: string;
  titulo: string;
  texto: string;
  cartoes: CartaoPainel[];
  regioes: RegioesPainel | null;
  /** O bloco das regiões vai depois dos cartões (por omissão, antes). */
  regioesNoFim: boolean;
  /** Outros indicadores do tema para ir mais longe (as páginas do INE com as escolhas por dentro). */
  ligacoes: { href: string; nome: string }[];
}

interface ConfigSeccao { id: string; titulo: string; texto: string; fontes: Fonte[]; regioes?: string; regioesNoFim?: boolean; ligacoes?: { href: string; nome: string }[] }

const HABITACAO: ConfigSeccao[] = [
  {
    id: "h-incumprimento",
    titulo: "Incumprimento e dívidas",
    texto: "O crédito à habitação com prestações em atraso, os créditos que os bancos dão como difíceis de recuperar e o peso das dívidas no rendimento das famílias.",
    regioes: "vencido-habitacao-regiao",
    fontes: [
      { pagina: "credito-malparado" },
      { pagina: "dividas-das-familias" },
    ],
    ligacoes: [
      { href: "/glossario#credito-vencido", nome: "O que é o crédito vencido (glossário)" },
      { href: "/glossario#credito-malparado", nome: "Empréstimos não produtivos (NPL): a diferença para o crédito vencido (glossário)" },
    ],
  },
  {
    id: "h-credito",
    titulo: "Crédito à habitação",
    texto: "Quanto os bancos emprestam todos os meses para comprar casa, quanto as famílias ainda devem, as renegociações e transferências de créditos e as amortizações antecipadas.",
    fontes: [
      { pagina: "credito-a-habitacao" },
      { bportugal: "12557378" },
      { bportugal: "13201811" },
      { bportugal: "13201812" },
      { bportugal: "12710760", nome: "Amortizações antecipadas totais" },
      { bportugal: "12710761", nome: "Amortizações antecipadas parciais" },
    ],
    ligacoes: [
      { href: "/glossario#amortizacao-antecipada", nome: "O que é uma amortização antecipada (glossário)" },
    ],
  },
  {
    id: "h-juros",
    titulo: "Taxas de juro",
    texto: "O juro dos créditos novos (e o das renegociações e transferências), o juro médio de todos os créditos em curso e as taxas de referência.",
    fontes: [
      { pagina: "taxa-credito-habitacao" },
      { bportugal: "12533714" },
      { bportugal: "13201816" },
      { bportugal: "13201817" },
      { pagina: "juro-do-credito-a-habitacao" },
      { pagina: "taxa-de-juro-do-bce" },
      { pagina: "euribor", linha: /euribor1yd_$/i, nome: "Euribor a 12 meses" },
      { pagina: "euribor", linha: /euribor6md_$/i, nome: "Euribor a 6 meses" },
      { pagina: "euribor", nome: "Euribor a 3 meses" },
    ],
    ligacoes: [
      { href: "/indicadores/custo-do-credito-a-habitacao-na-zona-euro", nome: "O custo dos novos créditos à habitação em Portugal e nos outros países da Zona Euro (BCE)" },
      { href: "/indicadores/bportugal?c=13201814", nome: "Juro dos contratos novos, das renegociações e das transferências de crédito à habitação" },
      { href: "/glossario#taeg", nome: "O que é a TAEG e porque é mais alta do que a taxa de juro (glossário)" },
      { href: "/glossario#euribor", nome: "O que é a Euribor (glossário)" },
    ],
  },
  {
    id: "h-taxa",
    titulo: "Taxa fixa, mista ou variável",
    texto: "Que parte do crédito à habitação tem cada tipo de taxa: nos contratos novos de cada mês e em todos os créditos em curso.",
    fontes: [
      { bportugal: "12710766", nome: "Novos créditos a taxa mista" },
      { bportugal: "12710767", nome: "Novos créditos a taxa variável" },
      { bportugal: "12710765", nome: "Novos créditos a taxa fixa" },
      { bportugal: "12710774", nome: "Crédito em curso a taxa variável" },
      { bportugal: "12710773", nome: "Crédito em curso a taxa mista" },
      { bportugal: "12710777", nome: "Crédito em curso indexado à Euribor a 12 meses" },
    ],
    ligacoes: [
      { href: "/indicadores/credito-habitacao-a-taxa-variavel", nome: "Crédito à habitação a taxa variável em Portugal e nos países da Zona Euro (BCE)" },
      { href: "/glossario#taxa-variavel-e-fixa", nome: "Taxa variável, fixa e mista: o que muda na prestação (glossário)" },
    ],
  },
  {
    id: "h-prestacoes",
    titulo: "Prestações",
    texto: "Quanto as famílias pagam por mês ao banco pela casa. O Banco de Portugal publica a prestação dos créditos para a casa onde a família vive e o INE a de todos os contratos de crédito à habitação, por isso os valores não são iguais.",
    fontes: [
      { bportugal: "12710797", nome: "Prestação média do crédito à casa própria permanente" },
      { pagina: "prestacao-da-casa" },
      { bportugal: "13201813" },
    ],
    ligacoes: [
      { href: "/glossario#taxa-de-esforco", nome: "Taxa de esforço e o limite de 45 % do Banco de Portugal (glossário)" },
    ],
  },
  {
    id: "h-vendas",
    titulo: "Casas vendidas",
    texto: "Quantas casas se vendem, a quem (pelo domicílio fiscal do comprador), por quanto em média e que parte do valor é paga com crédito dos bancos.",
    fontes: [
      { pagina: "transacoes" },
      { pagina: "transacoes", linha: /transacoes\.portugal$/, nome: "Casas vendidas a compradores com domicílio em Portugal" },
      { pagina: "transacoes", linha: /transacoes\.ue$/, nome: "Casas vendidas a compradores de outros países da UE" },
      { pagina: "transacoes", linha: /transacoes\.fora-ue$/, nome: "Casas vendidas a compradores de fora da UE" },
      { bportugal: "13201806", nome: "Valor médio de venda das casas" },
      { bportugal: "13201808", nome: "Parte do valor das casas vendidas paga com crédito" },
    ],
    ligacoes: [
      { href: "/indicadores/ver?c=0014769", nome: "Casas compradas por famílias, pelo país de naturalidade do comprador" },
    ],
  },
  {
    id: "h-precos",
    titulo: "Preços e rendas",
    texto: "Quanto sobem os preços das casas, novas e usadas, o preço por metro quadrado, quanto os bancos as avaliam e as rendas dos novos contratos.",
    fontes: [
      { pagina: "preco-das-casas" },
      { pagina: "preco-das-casas", linha: /precos\.homologa\.novas$/, nome: "Preço das casas novas" },
      { pagina: "preco-das-casas", linha: /precos\.homologa\.usadas$/, nome: "Preço das casas usadas" },
      { pagina: "preco-por-metro-quadrado" },
      { pagina: "avaliacao-bancaria" },
      { pagina: "rendas" },
    ],
  },
  {
    id: "h-construcao",
    titulo: "Construção",
    texto: "As casas que começam a ser feitas (licenças), as que ficam prontas, quanto custa construí-las e a atividade da construção.",
    fontes: [
      { pagina: "licencas-de-construcao" },
      { pagina: "construcao" },
      { pagina: "custo-de-construcao" },
      { pagina: "reabilitacao-face-a-construcao-nova" },
      { pagina: "producao-na-construcao" },
      { pagina: "vendas-de-cimento" },
    ],
  },
  {
    id: "h-orcamento",
    titulo: "O peso da casa na vida das famílias",
    texto: "O preço das casas face ao rendimento, quanto do rendimento vai para a casa, quanto sobem as rendas, quantas famílias vivem apertadas ou com frio e quando os jovens conseguem sair de casa dos pais.",
    fontes: [
      { pagina: "precos-das-casas-face-ao-rendimento" },
      { pagina: "peso-da-habitacao-no-rendimento" },
      { pagina: "casa-pesa-demasiado" },
      { pagina: "casas-sobrelotadas" },
      { pagina: "casa-sem-aquecimento-adequado" },
      { pagina: "aumento-das-rendas" },
      { pagina: "casa-propria" },
      { pagina: "jovens-em-casa-dos-pais" },
      { pagina: "idade-de-saida-de-casa-dos-pais" },
    ],
  },
];

const TRABALHO: ConfigSeccao[] = [
  {
    id: "t-emprego",
    titulo: "Emprego, ofertas e vagas",
    texto: "Quantas pessoas trabalham, que parte da população em idade de trabalhar tem emprego e os postos de trabalho que as empresas procuram preencher.",
    fontes: [
      { pagina: "emprego" },
      { pagina: "taxa-de-emprego" },
      { pagina: "populacao-ativa" },
      { pagina: "taxa-de-atividade" },
      { pagina: "ofertas-de-emprego-no-iefp" },
      { pagina: "vagas-de-emprego" },
    ],
  },
  {
    id: "t-desemprego",
    titulo: "Desemprego",
    texto: "A taxa de desemprego, a dos jovens e a de longa duração, a subutilização do trabalho e os desempregados inscritos nos centros de emprego.",
    fontes: [
      { pagina: "desemprego" },
      { pagina: "desemprego-jovem" },
      { pagina: "desemprego-de-longa-duracao" },
      { pagina: "subutilizacao-do-trabalho" },
      { pagina: "desemprego-registado" },
      { pagina: "novos-desempregados-no-iefp" },
    ],
    ligacoes: [
      { href: "/indicadores/ver?c=0012136", nome: "Taxa de desemprego por região (NUTS) e por sexo, em cada trimestre (INE)" },
    ],
  },
  {
    id: "t-salarios",
    titulo: "Salários",
    texto: "Quanto se ganha, antes e depois de impostos, o salário mínimo e o peso dos salários na economia.",
    fontes: [
      { pagina: "salario-medio" },
      { pagina: "salario-liquido-medio" },
      { pagina: "salario-minimo" },
      { pagina: "salario-real" },
      { pagina: "custo-do-trabalho" },
      { pagina: "peso-das-remuneracoes-no-pib" },
    ],
  },
  {
    id: "t-condicoes",
    titulo: "Condições de trabalho",
    texto: "Contratos, horários, trabalho a partir de casa, acidentes e quem trabalha e continua pobre.",
    fontes: [
      { pagina: "contratos-temporarios" },
      { pagina: "trabalho-a-tempo-parcial" },
      { pagina: "horas-de-trabalho" },
      { pagina: "teletrabalho" },
      { pagina: "acidentes-de-trabalho-mortais" },
      { pagina: "trabalhadores-pobres" },
    ],
  },
];

const CONJUNTURA: ConfigSeccao[] = [
  {
    id: "c-atividade",
    titulo: "Atividade económica",
    texto: "O crescimento do PIB e os indicadores mensais que mostram, antes dele, para onde vai a economia.",
    fontes: [
      { pagina: "crescimento-do-pib" },
      { pagina: "indicador-coincidente-da-atividade" },
      { pagina: "indicador-de-atividade-economica" },
      { pagina: "industria" },
      { pagina: "vendas-no-comercio" },
      { pagina: "vendas-de-cimento" },
    ],
  },
  {
    id: "c-precos",
    titulo: "Preços",
    texto: "A inflação, a que fica sem os preços que mais mexem, e os preços dos alimentos, da energia, das fábricas e das rendas.",
    fontes: [
      { pagina: "inflacao" },
      { pagina: "inflacao-subjacente" },
      { pagina: "precos-dos-alimentos" },
      { pagina: "precos-da-energia" },
      { pagina: "precos-na-producao-industrial" },
      { pagina: "aumento-das-rendas" },
    ],
  },
  {
    id: "c-consumo",
    titulo: "Consumo e confiança",
    texto: "O que as famílias gastam, quanto pedem emprestado para consumir, que parte desse crédito está em atraso em cada região, como veem a economia e o turismo.",
    regioes: "vencido-consumo-regiao",
    regioesNoFim: true,
    fontes: [
      { pagina: "consumo" },
      { pagina: "indicador-de-consumo-privado" },
      { pagina: "confianca-dos-consumidores" },
      { pagina: "credito-ao-consumo" },
      { pagina: "turismo" },
      { pagina: "receitas-do-turismo" },
    ],
  },
  {
    id: "c-juros",
    titulo: "Juros e crédito",
    texto: "As taxas do BCE e do mercado e o que custa pedir dinheiro aos bancos.",
    fontes: [
      { pagina: "taxa-de-juro-do-bce" },
      { pagina: "euribor", linha: /euribor1yd_$/i, nome: "Euribor a 12 meses" },
      { pagina: "juro-obrigacoes-10-anos" },
      { pagina: "taxa-credito-habitacao" },
      { pagina: "juro-do-credito-as-empresas" },
      { pagina: "novos-emprestimos-as-empresas" },
    ],
  },
  {
    id: "c-externo",
    titulo: "Contas com o exterior",
    texto: "O que Portugal vende e compra ao resto do mundo, as remessas dos emigrantes e o saldo da balança corrente.",
    fontes: [
      { pagina: "exportacoes-de-bens" },
      { pagina: "importacoes-de-bens" },
      { pagina: "exportacoes-de-servicos" },
      { pagina: "importacoes-de-servicos" },
      { pagina: "contas-com-o-exterior" },
      { pagina: "remessas-dos-emigrantes" },
    ],
  },
  {
    id: "c-empresas",
    titulo: "Empresas",
    texto: "O que as empresas faturam e produzem, quantas nascem e quantas fecham, como veem os próximos meses e que parte do crédito às empresas está em atraso em cada região.",
    regioes: "vencido-empresas-regiao",
    regioesNoFim: true,
    fontes: [
      { pagina: "volume-de-negocios" },
      { pagina: "producao-na-construcao" },
      { pagina: "empresas-criadas" },
      { pagina: "insolvencias" },
      { pagina: "clima-economico" },
      { pagina: "confianca-na-industria" },
    ],
  },
  {
    id: "c-energia",
    titulo: "Energia e combustíveis",
    texto: "O preço dos combustíveis nas bombas, o da eletricidade e do gás das famílias e a eletricidade que o país consome e produz com fontes renováveis.",
    fontes: [
      { pagina: "preco-da-gasolina" },
      { pagina: "preco-do-gasoleo" },
      { pagina: "preco-da-eletricidade" },
      { pagina: "preco-do-gas" },
      { pagina: "consumo-de-eletricidade" },
      { pagina: "eletricidade-renovavel" },
    ],
  },
  {
    id: "c-financas",
    titulo: "Finanças públicas",
    texto: "A dívida pública, os juros que custa, o saldo das contas públicas e quanto o Estado recebe e gasta.",
    fontes: [
      { pagina: "divida-publica" },
      { pagina: "divida-publica-em-euros" },
      { pagina: "saldo-orcamental" },
      { pagina: "juros-da-divida" },
      { pagina: "receita-publica" },
      { pagina: "despesa-publica" },
    ],
  },
];

export interface Painel {
  /** Endereço da página (sem a barra) e nome. */
  id: string;
  titulo: string;
  /** O tema do site (ícone e caminho). */
  tema: string;
  resumo: string;
  descricao: string;
  seccoes: ConfigSeccao[];
  /** Os cartões da imagem de partilha da página inteira, pelo slug (o da página, «bp-<série>» ou «<página>-<linha>»). */
  imagem: string[];
}

export const PAINEIS: Painel[] = [
  {
    id: "conjuntura",
    titulo: "Conjuntura económica",
    tema: "economia",
    resumo: "Atividade, preços, consumo, juros, contas com o exterior, empresas, energia e finanças públicas: os últimos valores oficiais da economia portuguesa, lado a lado, com a evolução dos últimos dez anos.",
    descricao: "A economia portuguesa agora: crescimento do PIB, indicadores de atividade, inflação, consumo, confiança, juros, exportações, importações, balança corrente, empresas, combustíveis, eletricidade e dívida pública, com os últimos valores do INE, do Banco de Portugal, do Eurostat, do BCE e da Comissão Europeia.",
    seccoes: CONJUNTURA,
    imagem: ["crescimento-do-pib", "indicador-coincidente-da-atividade", "inflacao", "inflacao-subjacente", "confianca-dos-consumidores", "taxa-de-juro-do-bce", "juro-obrigacoes-10-anos", "contas-com-o-exterior", "divida-publica"],
  },
  {
    id: "habitacao",
    titulo: "Mercado da habitação",
    tema: "habitacao",
    resumo: "Crédito, juros, prestações, vendas, preços, construção e o peso da casa no orçamento das famílias: os últimos valores oficiais do mercado da habitação, lado a lado, com a evolução dos últimos dez anos.",
    descricao: "O mercado da habitação em Portugal num só sítio: crédito vencido, novos créditos, taxas de juro e Euribor, taxa fixa, mista ou variável, prestações, casas vendidas, preços das casas novas e usadas, avaliação bancária, construção e o peso da habitação no rendimento, com os últimos valores do Banco de Portugal, do INE, do Eurostat e do BCE.",
    seccoes: HABITACAO,
    imagem: ["credito-a-habitacao", "taxa-credito-habitacao", "bp-12710766", "bp-12710797", "transacoes", "preco-das-casas", "avaliacao-bancaria", "licencas-de-construcao", "construcao"],
  },
  {
    id: "trabalho",
    titulo: "Mercado de trabalho",
    tema: "emprego-e-rendimentos",
    resumo: "Emprego, desemprego, ofertas de emprego, salários e condições de trabalho: os últimos valores oficiais, lado a lado, com a evolução dos últimos dez anos.",
    descricao: "O mercado de trabalho em Portugal num só sítio: emprego, taxa de desemprego, desemprego jovem e registado, ofertas de emprego, vagas, salário médio, líquido e mínimo e condições de trabalho, com os últimos valores do INE, do IEFP e do Eurostat.",
    seccoes: TRABALHO,
    imagem: ["desemprego", "emprego", "desemprego-jovem", "desemprego-registado", "ofertas-de-emprego-no-iefp", "salario-medio", "salario-minimo", "salario-real", "contratos-temporarios"],
  },
];

/** Os últimos 10 anos da série, para a pequena linha; o valor e a variação vêm da série toda. */
function deSerie(base: Omit<CartaoPainel, "ultimo" | "variacao" | "serie" | "casas" | "unidade" | "freq">, s: SerieCliente): CartaoPainel | null {
  const ultimo = [...s.pontos].reverse().find((x) => x[1] !== null) as Ponto | undefined;
  if (!ultimo) return null;
  const corte = anterior(ultimo[0], s.freq, POR_ANO[s.freq] * 10);
  return {
    ...base,
    unidade: s.unidade,
    casas: s.casas,
    freq: s.freq,
    ultimo,
    variacao: variacaoSerie(s),
    serie: { ...s, pontos: s.pontos.filter((x) => x[0] > corte) },
  };
}

function cartao(f: Fonte): CartaoPainel | null {
  if ("bportugal" in f) {
    const cat = catalogoBPortugal();
    const ind = cat.indicadores[f.bportugal];
    const ficheiro = path.resolve(process.env.DADOS_DIR ?? path.resolve(process.cwd(), "..", "data"), "bportugal", `${f.bportugal}.json`);
    if (!ind || !existsSync(ficheiro)) return null;
    const copia = JSON.parse(readFileSync(ficheiro, "utf-8")) as CopiaBP;
    const nome = f.nome ?? ind.nome;
    const s = serieBP(copia, ind, cat, nome, nome);
    // As séries que o Banco de Portugal publica com dados de outra entidade (o INE) levam as duas na fonte
    const outra = copia.entidade === "Instituto Nacional de Estatística" ? "INE" : copia.entidade;
    const fonte = outra && outra !== "Banco de Portugal" ? `Banco de Portugal / ${outra}` : "Banco de Portugal";
    return deSerie({
      slug: `bp-${f.bportugal}`, id: s.id, nome, pergunta: nome, tema: ind.tema, fonte,
      proxima: null, publicado: null, atualizado: copia.atualizado ?? null, soEntrou: false, href: urlIndicadorBP(f.bportugal),
    }, s);
  }
  const p = paginaPorSlug(f.pagina);
  if (!p) return null;
  const r = resumo(p);
  if (!("linha" in f)) return { ...r, nome: f.nome ?? r.nome, href: `/indicadores/${p.slug}` };
  const m = modeloPagina(f.pagina);
  const s = m?.vistas[0].grupos.flatMap((g) => g.series).find((x) => f.linha.test(x.id));
  if (!s) return null;
  return deSerie({ ...r, slug: `${p.slug}-${s.id}`, nome: f.nome, pergunta: f.nome, href: `/indicadores/${p.slug}` }, { ...s, nome: f.nome });
}

/** Os membros de um grupo do Banco de Portugal por região, no último período que todos têm. */
function regioes(grupo: string): RegioesPainel | null {
  const cat = catalogoBPortugal();
  const g = cat.grupos[grupo];
  if (!g) return null;
  const pasta = path.resolve(process.env.DADOS_DIR ?? path.resolve(process.cwd(), "..", "data"), "bportugal");
  const membros = g.membros.map((m) => {
    const f = path.resolve(pasta, `${m}.json`);
    return existsSync(f) ? { m, c: JSON.parse(readFileSync(f, "utf-8")) as CopiaBP } : null;
  }).filter((x): x is { m: string; c: CopiaBP } => x !== null);
  if (!membros.length) return null;
  // O período mais recente com valor em todas as regiões (uma região atrasada não fica de fora)
  const ultimos = membros.map(({ c }) => [...c.pontos].reverse().find((p) => p[1] !== null)?.[0] ?? "");
  const periodo = ultimos.reduce((a, b) => (b < a ? b : a));
  const ind = cat.indicadores[membros[0].m];
  const s = serieBP(membros[0].c, ind, cat);
  const linhas = membros.map(({ m, c }) => {
    const i = c.pontos.findIndex((p) => p[0] === periodo);
    const antes = i >= 0 ? c.pontos.find((p) => p[0] === anterior(periodo, c.freq, POR_ANO[c.freq]))?.[1] ?? null : null;
    return { nome: cat.indicadores[m]?.rotulo_grupo ?? m, valor: i >= 0 ? (c.pontos[i][1] as number) : NaN, antes: antes as number | null };
  }).filter((l) => Number.isFinite(l.valor));
  return { nome: g.nome, explicacao: ind.explicacao ?? "", href: urlIndicadorBP(membros[0].m), unidade: s.unidade, casas: s.casas, periodo, freq: s.freq, linhas };
}

export function seccoesDoPainel(id: string): SeccaoPainel[] {
  const p = PAINEIS.find((x) => x.id === id);
  if (!p) return [];
  return p.seccoes.map((s) => ({
    id: s.id,
    titulo: s.titulo,
    texto: s.texto,
    cartoes: s.fontes.map((f) => {
      const c = cartao(f);
      // Um cartão que não se encontra (página retirada, série sem valores) sai do painel, com aviso na compilação
      if (!c) console.warn(`Painel ${id}: sem dados para ${JSON.stringify(f, (_, v) => (v instanceof RegExp ? String(v) : v))}`);
      return c;
    }).filter((c): c is CartaoPainel => c !== null),
    regioes: s.regioes ? regioes(s.regioes) : null,
    regioesNoFim: s.regioesNoFim ?? false,
    ligacoes: s.ligacoes ?? [],
  })).filter((s) => s.cartoes.length > 0);
}

/** A imagem de partilha da página inteira: o primeiro cartão de cada secção, com o valor, a variação e a linha. */
export function cartaoPainel(id: string): CartaoPartilha | null {
  const p = PAINEIS.find((x) => x.id === id);
  if (!p) return null;
  const seccoes = seccoesDoPainel(id);
  const porSlug = new Map(seccoes.flatMap((s) => s.cartoes).filter((c) => typeof c.ultimo[1] === "number").map((c) => [c.slug, c]));
  for (const sl of p.imagem) if (!porSlug.has(sl)) console.warn(`Painel ${id}: o cartão «${sl}» da imagem de partilha não existe`);
  const escolhidos = p.imagem.map((sl) => porSlug.get(sl)).filter((c): c is CartaoPainel => !!c);
  // Se faltar algum, entram os primeiros das secções; a grelha fica sempre cheia (3 colunas)
  for (const s of seccoes) {
    const c = s.cartoes[0];
    if (c && escolhidos.length < 9 && porSlug.has(c.slug) && !escolhidos.some((x) => x.slug === c.slug)) escolhidos.push(c);
  }
  escolhidos.splice(escolhidos.length - (escolhidos.length % 3));
  if (escolhidos.length < 3) return null;
  const fontes = [...new Set(escolhidos.flatMap((c) => c.fonte.split(/\s*\/\s*/)))].sort((a, b) => a.localeCompare(b, "pt"));
  return {
    titulo: `${p.titulo} em Portugal`,
    subtitulo: "Os últimos valores oficiais, lado a lado, com a variação e a linha dos últimos anos.",
    fonte: `${fontes.length > 1 ? "Fontes" : "Fonte"}: ${lista(fontes)}`,
    endereco: `lusometro.pt/${p.id}`,
    ficheiro: p.id,
    visual: { tipo: "numeros", colunas: 3, itens: escolhidos.map((c) => itemDeResumo(c)) },
  };
}
