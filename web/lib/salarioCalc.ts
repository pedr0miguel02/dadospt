/**
 * Salário líquido de um trabalhador por conta de outrem: retenção na fonte de IRS pelas tabelas
 * oficiais do continente, dos Açores e da Madeira (com as de pessoa com deficiência), Segurança
 * Social, subsídios de férias e de Natal (inteiros ou em duodécimos), subsídio de alimentação,
 * IRS Jovem, trabalho suplementar, prémios e outros descontos.
 *
 * 2026: continente, Despacho n.º 233-A/2026; Açores, Despacho n.º 1179/2026; Madeira, Despacho
 * n.º 19/2026 da Secretaria Regional das Finanças (retificado pela Declaração de Retificação
 * n.º 10/2026). Novembro de 2026 a metade: Despachos n.º 12523-A/2026, 12610-A/2026 e 434/2026.
 * 2027: provisório. Enquanto as tabelas de 2027 não forem publicadas, usam-se as de 2026; os
 * limites do subsídio de alimentação seguem o valor anunciado para a Administração Pública.
 * Quando forem publicadas as tabelas de 2027, substituem-se aqui.
 */

type Abater = number | { taxa: number; fator: number; base: number };

interface Linha {
  /** Limite superior do escalão (remuneração mensal); null no último. */
  ate: number | null;
  taxa: number;
  /** Parcela a abater: fixa, ou taxa × fator × (base − R) nos primeiros escalões. */
  abater: Abater;
  /** Parcela adicional a abater por dependente. */
  dependente: number;
}

export type Situacao = "nao-casado" | "casado-dois" | "casado-unico";
export type Regiao = "continente" | "acores" | "madeira";
type NumeroTabela = "I" | "II" | "III" | "IV" | "V" | "VI" | "VII";

/** Linha da tabela: [limite, taxa, parcela a abater], com a parcela como número ou [taxa, fator, base]. */
type Bruta = [number | null, number, number | [number, number, number]];

function tabela(dependente: number, linhas: Bruta[]): Linha[] {
  return linhas.map(([ate, taxa, abater], i) => ({
    ate,
    taxa,
    abater: typeof abater === "number" ? abater : { taxa: abater[0], fator: abater[1], base: abater[2] },
    // O primeiro escalão (taxa 0) não tem parcela por dependente
    dependente: i === 0 ? 0 : dependente,
  }));
}

/** Tabelas I a VII (trabalho dependente) de 2026, transcritas dos despachos. */
const TABELAS: Record<Regiao, Record<NumeroTabela, Linha[]>> = (() => {
  // Continente: Despacho n.º 233-A/2026
  const contI: Bruta[] = [
    [920, 0, 0], [1042, 0.125, [0.125, 2.6, 1273.85]], [1108, 0.157, [0.157, 1.35, 1554.83]], [1154, 0.157, 94.71],
    [1212, 0.212, 158.18], [1819, 0.241, 193.33], [2119, 0.311, 320.66], [2499, 0.349, 401.19], [3305, 0.3836, 487.66],
    [5547, 0.3969, 531.62], [20221, 0.4495, 823.4], [null, 0.4717, 1272.31],
  ];
  // Açores: Despacho n.º 1179/2026
  const acoI: Bruta[] = [
    [966, 0, 0], [1042, 0.0875, [0.0875, 2.6, 1337.54]], [1108, 0.1099, [0.1099, 1.35, 1652.49]], [1154, 0.1099, 80.79],
    [1212, 0.1484, 125.22], [1819, 0.1687, 149.83], [2119, 0.2177, 238.97], [2499, 0.2443, 295.34], [3305, 0.2685, 355.82],
    [5547, 0.2779, 386.89], [20221, 0.3146, 590.47], [null, 0.3302, 905.92],
  ];
  // Madeira: Despacho n.º 19/2026 da Secretaria Regional das Finanças, com a Declaração de Retificação n.º 10/2026
  const madI: Bruta[] = [
    [980, 0, 0], [1028, 0.0872, [0.0872, 2.6, 1356.92]], [1099, 0.1204, [0.1204, 1.35, 1696.78]], [1201, 0.1204, 97.17],
    [1623, 0.1763, 164.31], [2332, 0.223, 240.11], [3203, 0.2242, 242.91], [3614, 0.2727, 398.26], [6585, 0.2778, 416.7],
    [6954, 0.2802, 432.51], [21411, 0.2924, 517.35], [null, 0.3278, 1275.3],
  ];
  return {
    continente: {
      I: tabela(21.43, contI),
      II: tabela(34.29, contI),
      III: tabela(42.86, [
        [991, 0, 0], [1042, 0.125, [0.125, 2.6, 1372.15]], [1108, 0.125, [0.125, 1.35, 1677.85]], [1119, 0.125, 96.17],
        [1432, 0.1272, 98.64], [1962, 0.157, 141.32], [2240, 0.1938, 213.53], [2773, 0.2277, 289.47], [3389, 0.257, 370.72],
        [5965, 0.2881, 476.12], [20265, 0.3843, 1049.96], [null, 0.4717, 2821.13],
      ]),
      IV: tabela(0, [
        [1694, 0, 0], [2063, 0.212, 359.13], [2492, 0.311, 563.37], [4487, 0.349, 658.07], [4753, 0.3836, 813.33],
        [6687, 0.3969, 876.55], [20468, 0.4495, 1228.29], [null, 0.4717, 1682.68],
      ]),
      V: tabela(42.86, [
        [1938, 0, 0], [2063, 0.2132, 413.19], [2854, 0.311, 614.96], [4504, 0.349, 723.42], [6826, 0.3836, 879.26],
        [7048, 0.3969, 970.05], [20468, 0.4495, 1340.78], [null, 0.4717, 1795.17],
      ]),
      VI: tabela(21.43, [
        [1668, 0, 0], [2068, 0.2049, 341.78], [2497, 0.241, 416.44], [3107, 0.311, 591.23], [4504, 0.349, 709.3],
        [6826, 0.3836, 865.14], [7048, 0.3969, 955.93], [20468, 0.4495, 1326.66], [null, 0.4717, 1781.05],
      ]),
      VII: tabela(42.86, [
        [2325, 0, 0], [3494, 0.2277, 529.41], [3761, 0.257, 631.79], [6687, 0.2881, 748.76], [20468, 0.4244, 1660.2],
        [null, 0.4717, 2628.34],
      ]),
    },
    acores: {
      I: tabela(21.43, acoI),
      II: tabela(34.29, acoI),
      III: tabela(42.86, [
        [1226, 0, 0], [1267, 0.0728, 89.26], [1602, 0.0964, 119.17], [1962, 0.1099, 140.8], [2240, 0.1357, 191.42],
        [2900, 0.1594, 244.51], [3389, 0.1799, 303.96], [5965, 0.2017, 377.85], [20265, 0.271, 791.23], [null, 0.3302, 1990.92],
      ]),
      IV: tabela(0, [
        [2119, 0, 0], [2492, 0.2177, 464.51], [2748, 0.2443, 530.8], [3012, 0.2685, 597.31], [4883, 0.2779, 625.63],
        [20468, 0.3102, 783.36], [null, 0.3255, 1096.53],
      ]),
      V: tabela(42.86, [
        [2339, 0, 0], [2488, 0.2177, 511.64], [3479, 0.2443, 577.83], [3728, 0.2685, 662.03], [6687, 0.2779, 697.08],
        [20468, 0.3102, 913.08], [null, 0.3255, 1226.25],
      ]),
      VI: tabela(21.43, [
        [2143, 0, 0], [2790, 0.1687, 363.67], [3215, 0.2177, 500.38], [3479, 0.2443, 585.9], [5915, 0.2685, 670.1],
        [6687, 0.2779, 725.71], [20468, 0.3102, 941.71], [null, 0.3255, 1254.88],
      ]),
      VII: tabela(42.86, [
        [2897, 0, 0], [4503, 0.1594, 461.79], [6818, 0.1799, 554.11], [6916, 0.2017, 702.75], [20468, 0.2926, 1331.42],
        [null, 0.3255, 2004.82],
      ]),
    },
    madeira: {
      I: tabela(21.43, madI),
      II: tabela(34.29, madI),
      III: tabela(42.86, [
        [997, 0, 0], [1099, 0.0872, [0.0872, 1.35, 1819.64]], [1141, 0.0872, 84.84], [1857, 0.1033, 103.22],
        [2485, 0.1091, 114], [3331, 0.1236, 150.04], [3895, 0.1404, 206.01], [6673, 0.1595, 280.41], [6878, 0.2213, 692.81],
        [21411, 0.2493, 885.4], [null, 0.3278, 2566.17],
      ]),
      IV: tabela(0, [
        [2053, 0, 0], [2591, 0.149, 305.9], [3622, 0.1863, 402.55], [4668, 0.2289, 556.85], [7066, 0.2616, 709.5],
        [7168, 0.2752, 805.6], [21625, 0.3058, 1024.95], [null, 0.3278, 1500.7],
      ]),
      V: tabela(42.86, [
        [2345, 0, 0], [2591, 0.1382, 324.08], [3622, 0.1863, 448.71], [4668, 0.2289, 603.01], [7066, 0.2616, 755.66],
        [7168, 0.2752, 851.76], [21625, 0.3058, 1071.11], [null, 0.3278, 1546.86],
      ]),
      VI: tabela(21.43, [
        [2019, 0, 0], [2528, 0.1566, 316.18], [3049, 0.1768, 367.25], [4272, 0.1781, 371.22], [5734, 0.228, 584.4],
        [7066, 0.2595, 765.03], [7550, 0.2752, 875.97], [21625, 0.3058, 1107], [null, 0.3278, 1582.75],
      ]),
      VII: tabela(42.86, [
        [3061, 0, 0], [4668, 0.0883, 270.29], [7066, 0.1334, 480.82], [7168, 0.2503, 1306.84], [21625, 0.281, 1526.9],
        [null, 0.3278, 2538.95],
      ]),
    },
  };
})();

export interface RegrasAno {
  ano: number;
  provisorio: boolean;
  /** Limite diário isento do subsídio de alimentação: em dinheiro e em cartão ou vale. */
  alimentacao: { dinheiro: number; cartao: number };
  /** Salário mínimo (retribuição mínima mensal garantida) em cada região. */
  salarioMinimo: Record<Regiao, number>;
  /** Indexante dos apoios sociais: o limite do IRS Jovem é 55 vezes o IAS. */
  ias: number;
  iasProvisorio: boolean;
  /** Mês (1 a 12) em que a retenção é só metade, quando há ajustamento excecional. */
  mesMetade: number | null;
  tabelas: Record<Regiao, string>;
}

export const REGRAS: Record<string, RegrasAno> = {
  "2026": {
    ano: 2026,
    provisorio: false,
    alimentacao: { dinheiro: 6.15, cartao: 10.455 },
    salarioMinimo: { continente: 920, acores: 966, madeira: 980 },
    ias: 537.13,
    iasProvisorio: false,
    mesMetade: 11,
    tabelas: {
      continente: "Despacho n.º 233-A/2026, de 6 de janeiro (e Despacho n.º 12523-A/2026, para novembro)",
      acores: "Despacho n.º 1179/2026, de 3 de fevereiro (e Despacho n.º 12610-A/2026, para novembro)",
      madeira: "Despacho n.º 19/2026, de 20 de janeiro, da Secretaria Regional das Finanças, retificado pela Declaração de Retificação n.º 10/2026 (e Despacho n.º 434/2026, para novembro)",
    },
  },
  "2027": {
    ano: 2027,
    provisorio: true,
    alimentacao: { dinheiro: 6.45, cartao: 10.965 },
    // Açores: o nacional mais 5 %; Madeira: o de 2026, enquanto o de 2027 não for fixado
    salarioMinimo: { continente: 970, acores: 1018.5, madeira: 980 },
    ias: 555.39,
    iasProvisorio: true,
    mesMetade: null,
    tabelas: {
      continente: "as de 2026 (Despacho n.º 233-A/2026), enquanto as de 2027 não forem publicadas",
      acores: "as de 2026 (Despacho n.º 1179/2026), enquanto as de 2027 não forem publicadas",
      madeira: "as de 2026 (Despacho n.º 19/2026), enquanto as de 2027 não forem publicadas",
    },
  },
};

/** Taxas da Segurança Social no regime geral (Código dos Regimes Contributivos, artigo 53.º): trabalhador e empresa. */
export const TAXA_SS = 0.11;
export const TAXA_SS_EMPRESA = 0.2375;
/** Taxa da empresa com trabalhador com deficiência, contrato sem termo e capacidade de trabalho inferior a 80 %. */
export const TAXA_SS_EMPRESA_DEFICIENCIA = 0.119;

/** Parcelas a acrescentar à parcela a abater (n.º 5 dos despachos de 2026, iguais nas três regiões). */
const POR_DEPENDENTE_DEFICIENCIA = { "casado-dois": 42.41, outro: 84.82 };
const CONJUGE_DEFICIENCIA = 135.71;

/** IRS Jovem (Código do IRS, artigo 12.º-B): percentagem isenta em cada fase, até 55 vezes o IAS por ano. */
export const IRS_JOVEM = [
  { valor: "0", rotulo: "Não", pct: 0 },
  { valor: "1", rotulo: "1.º ano de rendimentos (100 %)", pct: 1 },
  { valor: "2", rotulo: "2.º ao 4.º ano (75 %)", pct: 0.75 },
  { valor: "3", rotulo: "5.º ao 7.º ano (50 %)", pct: 0.5 },
  { valor: "4", rotulo: "8.º ao 10.º ano (25 %)", pct: 0.25 },
] as const;
export const IRS_JOVEM_VEZES_IAS = 55;

/** Prémios isentos de IRS e de Segurança Social até 6 % da retribuição base anual (salário base × 14). */
export const PREMIO_LIMITE_ISENCAO = 0.06;

const centimos = (v: number) => Math.round((v + Number.EPSILON * Math.sign(v)) * 100) / 100;

export interface Perfil {
  regiao: Regiao;
  situacao: Situacao;
  dependentes: number;
  /** Titular com grau de incapacidade de 60 % ou mais. */
  deficiencia: boolean;
  /** Quantos dos dependentes têm grau de incapacidade de 60 % ou mais. */
  dependentesDeficiencia: number;
  /** Casado, único titular, com cônjuge sem rendimentos e grau de incapacidade de 60 % ou mais. */
  conjugeDeficiencia: boolean;
}

export function numeroTabela(p: Pick<Perfil, "situacao" | "dependentes" | "deficiencia">): NumeroTabela {
  if (!p.deficiencia) return p.situacao === "casado-unico" ? "III" : p.situacao === "nao-casado" && p.dependentes > 0 ? "II" : "I";
  if (p.situacao === "casado-unico") return "VII";
  if (p.dependentes === 0) return "IV";
  return p.situacao === "nao-casado" ? "V" : "VI";
}

/** Retenção na fonte de IRS sobre uma remuneração mensal R (ou sobre um subsídio, autonomamente). */
export function retencaoIRS(R: number, p: Perfil): { valor: number; taxa: number; linha: Linha } {
  const t = TABELAS[p.regiao][numeroTabela(p)];
  const linha = t.find((l) => l.ate === null || R <= l.ate) ?? t[t.length - 1];
  // Três ou mais dependentes: menos um ponto percentual na taxa marginal (n.º 5, alínea h)
  const taxa = p.dependentes >= 3 && linha.taxa > 0 ? linha.taxa - 0.01 : linha.taxa;
  const abater = typeof linha.abater === "number" ? linha.abater : linha.abater.taxa * linha.abater.fator * (linha.abater.base - R);
  const extra =
    Math.min(p.dependentesDeficiencia, p.dependentes) * (p.situacao === "casado-dois" ? POR_DEPENDENTE_DEFICIENCIA["casado-dois"] : POR_DEPENDENTE_DEFICIENCIA.outro) +
    (p.situacao === "casado-unico" && p.conjugeDeficiencia ? CONJUGE_DEFICIENCIA : 0);
  const valor = linha.taxa === 0 ? 0 : Math.max(0, R * taxa - abater - linha.dependente * p.dependentes - extra);
  return { valor: centimos(valor), taxa, linha };
}

/** Declive da retenção logo acima do salário mínimo, na tabela I de cada região: taxa × (1 + fator) da 2.ª linha. */
function declivoInicio(regiao: Regiao): number {
  const a = TABELAS[regiao].I[1].abater;
  return typeof a === "number" ? TABELAS[regiao].I[1].taxa : a.taxa * (1 + a.fator);
}

/**
 * Retenção com as regras do ano. Num ano provisório (tabelas do ano anterior), a retenção começa no
 * salário mínimo desse ano e da região, com a mesma progressão inicial das tabelas oficiais: as
 * tabelas isentam sempre o salário mínimo, e o mínimo de existência sobe com ele. Assim, o salário
 * mínimo novo não aparece com IRS e o líquido nunca desce quando o bruto sobe.
 */
export function retencaoAno(R: number, p: Perfil, ano: string): { valor: number; taxa: number; limitada: boolean; ultimoEscalao: boolean } {
  const r = REGRAS[ano];
  const base = retencaoIRS(R, p);
  const ultimoEscalao = base.linha.ate === null;
  if (!r.provisorio) return { valor: base.valor, taxa: base.taxa, limitada: false, ultimoEscalao };
  const teto = centimos(declivoInicio(p.regiao) * Math.max(0, R - r.salarioMinimo[p.regiao]));
  return base.valor > teto
    ? { valor: teto, taxa: base.taxa, limitada: true, ultimoEscalao }
    : { valor: base.valor, taxa: base.taxa, limitada: false, ultimoEscalao };
}

export type Duodecimos = "nao" | "metade" | "todos";
/** Prémio regular (com Segurança Social), ocasional (sem) ou ocasional com a isenção até 6 %. */
export type TipoPremio = "regular" | "ocasional" | "isento";

export interface Pessoa extends Perfil {
  ano: string;
  bruto: number;
  /** Subsídio de alimentação por dia, forma de pagamento e dias por mês. */
  alimentacao: number;
  formaAlimentacao: "dinheiro" | "cartao";
  dias: number;
  duodecimos: Duodecimos;
  /** A empresa paga a taxa reduzida de Segurança Social do trabalhador com deficiência. */
  ssEmpresaReduzida: boolean;
  /** Fase do IRS Jovem: índice de IRS_JOVEM (0 = não tem). */
  jovem: number;
  /** Trabalho suplementar num mês: horas em dias úteis, em quantos dias, e horas em dias de descanso ou feriados. */
  horasUteis: number;
  diasSuplementar: number;
  horasDescanso: number;
  /** Período normal de trabalho por semana, para o valor da hora. */
  horasSemana: number;
  /** Prémio pago uma vez no ano, no mês indicado. */
  premio: number;
  premioMes: number;
  premioTipo: TipoPremio;
  /** Outros descontos por mês, por exemplo a quota sindical. */
  outrosDescontos: number;
}

/** Valores de partida dos campos acrescentados (situação comum: nada disto se aplica). */
export const EXTRAS: Omit<Pessoa, "ano" | "bruto" | "situacao" | "dependentes" | "alimentacao" | "formaAlimentacao" | "dias" | "duodecimos"> = {
  regiao: "continente",
  deficiencia: false,
  dependentesDeficiencia: 0,
  conjugeDeficiencia: false,
  ssEmpresaReduzida: false,
  jovem: 0,
  horasUteis: 0,
  diasSuplementar: 0,
  horasDescanso: 0,
  horasSemana: 40,
  premio: 0,
  premioMes: 3,
  premioTipo: "ocasional",
  outrosDescontos: 0,
};

export interface Mes {
  mes: number;
  bruto: number;
  /** Duodécimos dos subsídios pagos neste mês. */
  duodecimos: number;
  /** Subsídio pago por inteiro (ou a parte que não foi em duodécimos) neste mês. */
  subsidio: number;
  nomeSubsidio: string | null;
  alimentacao: number;
  alimentacaoTributavel: number;
  /** Trabalho suplementar pago neste mês e horas. */
  suplementar: number;
  horasSuplementares: number;
  /** Prémio pago neste mês e a parte isenta (regime dos 6 %). */
  premio: number;
  premioIsento: number;
  /** Rendimento isento de IRS pelo IRS Jovem, na retenção deste mês. */
  isentoJovem: number;
  irs: number;
  ss: number;
  /** Segurança Social a cargo da empresa (23,75 %, ou 11,9 % com a redução para deficiência). */
  ssEmpresa: number;
  /** Outros descontos (quotas sindicais e semelhantes). */
  outros: number;
  /** Tudo o que a empresa gasta: remunerações, subsídio de alimentação e a sua parte da Segurança Social. */
  custoEmpresa: number;
  /** O que o Estado recebe: IRS retido e as duas partes da Segurança Social. */
  estado: number;
  /** O que entra na conta: remunerações líquidas, mais o subsídio de alimentação em dinheiro, menos outros descontos. */
  naConta: number;
  /** Subsídio de alimentação no cartão (não passa pela conta). */
  cartao: number;
  metade: boolean;
}

/** Valor da hora (Código do Trabalho, artigo 271.º): (salário × 12) / (52 × horas por semana). */
export function valorHora(p: Pick<Pessoa, "bruto" | "horasSemana">): number {
  return p.horasSemana > 0 ? (p.bruto * 12) / (52 * p.horasSemana) : 0;
}

/**
 * Trabalho suplementar de um mês (Código do Trabalho, artigo 268.º): em dia útil, mais 25 % na
 * primeira hora de cada dia e 37,5 % nas seguintes; em dia de descanso ou feriado, mais 50 %. Acima
 * das 100 horas no ano, 50 %, 75 % e 100 %. horasAntes: horas já feitas no ano.
 */
export function trabalhoSuplementar(p: Pessoa, horasAntes: number): { valor: number; horas: number } {
  const horas = Math.max(0, p.horasUteis) + Math.max(0, p.horasDescanso);
  if (horas <= 0 || p.bruto <= 0) return { valor: 0, horas: 0 };
  const vh = valorHora(p);
  const acima = Math.min(1, Math.max(0, (horasAntes + horas - 100) / horas));
  const acr = (ate100: number, depois: number) => ate100 * (1 - acima) + depois * acima;
  const uteis = Math.max(0, p.horasUteis);
  // Uma "primeira hora" por dia; sem dias indicados, conta-se o máximo legal de 2 horas por dia útil
  const dias = p.diasSuplementar > 0 ? p.diasSuplementar : Math.ceil(uteis / 2);
  const primeiras = Math.min(uteis, dias);
  const seguintes = uteis - primeiras;
  const valor = vh * (primeiras * (1 + acr(0.25, 0.5)) + seguintes * (1 + acr(0.375, 0.75)) + Math.max(0, p.horasDescanso) * (1 + acr(0.5, 1)));
  return { valor: centimos(valor), horas };
}

/** Mês do subsídio de férias e do de Natal (o Código do Trabalho manda pagar o de Natal até 15 de dezembro). */
export const MES_FERIAS = 6;
export const MES_NATAL = 12;
/** Mês de férias habitual: sem subsídio de alimentação nem trabalho suplementar. */
export const MES_SEM_TRABALHO = 8;

/** O mês, com tudo: m = 1 a 12, ou null para um mês normal (sem subsídios, prémio nem ajustamentos). */
export function calcularMes(p: Pessoa, m: number | null, horasAntes = 0): Mes {
  const r = REGRAS[p.ano];
  const limite = p.formaAlimentacao === "cartao" ? r.alimentacao.cartao : r.alimentacao.dinheiro;
  const alimentacao = centimos(p.alimentacao * p.dias);
  const alimentacaoTributavel = centimos(Math.max(0, p.alimentacao - limite) * p.dias);
  const parteDuo = p.duodecimos === "todos" ? 1 : p.duodecimos === "metade" ? 0.5 : 0;
  // Cada subsídio vale um mês de salário; a parte em duodécimos paga-se em 12 frações iguais
  const duodecimos = centimos(((2 * p.bruto) * parteDuo) / 12);
  const subsidio = m === MES_FERIAS || m === MES_NATAL ? centimos(p.bruto * (1 - parteDuo)) : 0;
  const nomeSubsidio = subsidio > 0 ? (m === MES_FERIAS ? "subsídio de férias" : "subsídio de Natal") : null;
  const sup = trabalhoSuplementar(p, horasAntes);

  // Prémio: entra na remuneração do mês em que é pago (Código do IRS, artigo 99.º-C, n.º 2)
  const premio = m !== null && m === p.premioMes && p.premio > 0 ? centimos(p.premio) : 0;
  const premioIsento = p.premioTipo === "isento" ? centimos(Math.min(premio, PREMIO_LIMITE_ISENCAO * 14 * p.bruto)) : 0;
  const premioTributavel = premio - premioIsento;
  // Segurança Social só nos prémios com caráter regular (Código dos Regimes Contributivos, artigos 46.º e 47.º)
  const premioSS = p.premioTipo === "regular" ? premio : 0;

  // IRS: a remuneração do mês e, à parte, os subsídios e o trabalho suplementar (artigo 99.º-C, n.os 5 e 8)
  const R = p.bruto + alimentacaoTributavel + premioTributavel;
  const retR = retencaoAno(R, p, p.ano);
  const taxaR = R > 0 ? retR.valor / R : 0;
  const retS = retencaoAno(p.bruto, p, p.ano).valor;
  const taxaS = p.bruto > 0 ? retS / p.bruto : 0;
  // IRS Jovem: a taxa é a da remuneração inteira, aplicada só à parte não isenta (artigo 99.º-F, n.º 4);
  // cada remuneração isenta no máximo 1/14 do limite anual de 55 IAS
  const pctJovem = IRS_JOVEM[p.jovem]?.pct ?? 0;
  const tetoJovem = pctJovem > 0 ? (IRS_JOVEM_VEZES_IAS * r.ias) / 14 : 0;
  const isentoMes = pctJovem > 0 ? Math.min(pctJovem * (R + sup.valor), tetoJovem) : 0;
  const isentoR = R + sup.valor > 0 ? (isentoMes * R) / (R + sup.valor) : 0;
  const isentoSup = isentoMes - isentoR;
  const isentoSubsidio = pctJovem > 0 ? Math.min(pctJovem * p.bruto, tetoJovem) : 0;

  let irs = pctJovem > 0 ? centimos(taxaR * (R - isentoR)) : retR.valor;
  // Trabalho suplementar: metade da taxa efetiva da remuneração do mês
  irs += centimos(0.5 * taxaR * (sup.valor - isentoSup));
  const irsSubsidioInteiro = pctJovem > 0 ? centimos(taxaS * (p.bruto - isentoSubsidio)) : retS;
  // Duodécimos: em cada pagamento, a parte proporcional do imposto do subsídio inteiro (artigo 99.º-C, n.º 6)
  irs += centimos(irsSubsidioInteiro * 2 * parteDuo / 12);
  if (subsidio > 0) irs += centimos(irsSubsidioInteiro * (1 - parteDuo));
  // Novembro de 2026: metade da retenção, exceto acima do penúltimo escalão
  const metade = m !== null && r.mesMetade === m && !retR.ultimoEscalao;
  if (metade) irs = centimos(irs / 2);
  const isentoJovem = centimos(isentoMes + isentoSubsidio * (2 * parteDuo / 12 + (subsidio > 0 ? 1 - parteDuo : 0)));

  const baseSS = p.bruto + alimentacaoTributavel + duodecimos + subsidio + sup.valor + premioSS;
  const ss = centimos(baseSS * TAXA_SS);
  const taxaEmpresa = p.deficiencia && p.ssEmpresaReduzida ? TAXA_SS_EMPRESA_DEFICIENCIA : TAXA_SS_EMPRESA;
  const ssEmpresa = centimos(baseSS * taxaEmpresa);
  const custoEmpresa = centimos(p.bruto + duodecimos + subsidio + alimentacao + sup.valor + premio + ssEmpresa);
  const dinheiro = p.formaAlimentacao === "dinheiro" ? alimentacao : 0;
  const cartao = p.formaAlimentacao === "cartao" ? alimentacao : 0;
  const outros = centimos(Math.max(0, p.outrosDescontos));
  const naConta = centimos(p.bruto + duodecimos + subsidio + dinheiro + sup.valor + premio - irs - ss - outros);
  return {
    mes: m ?? 0, bruto: p.bruto, duodecimos, subsidio, nomeSubsidio, alimentacao, alimentacaoTributavel,
    suplementar: sup.valor, horasSuplementares: sup.horas, premio, premioIsento, isentoJovem,
    irs: centimos(irs), ss, ssEmpresa, outros, custoEmpresa, estado: centimos(irs + ss + ssEmpresa), naConta, cartao, metade,
  };
}

export interface Ano {
  meses: Mes[];
  bruto: number;
  irs: number;
  ss: number;
  ssEmpresa: number;
  custoEmpresa: number;
  estado: number;
  naConta: number;
  cartao: number;
  alimentacao: number;
  suplementar: number;
  horasSuplementares: number;
  premio: number;
  isentoJovem: number;
  outros: number;
}

/** O ano inteiro, mês a mês. No mês de férias (agosto) não há subsídio de alimentação nem trabalho suplementar. */
export function calcularAno(p: Pessoa): Ano {
  let horas = 0;
  const meses = Array.from({ length: 12 }, (_, i) => {
    const ferias = i + 1 === MES_SEM_TRABALHO;
    const m = calcularMes(ferias ? { ...p, alimentacao: 0, horasUteis: 0, horasDescanso: 0 } : p, i + 1, horas);
    horas += m.horasSuplementares;
    return m;
  });
  const soma = (f: (m: Mes) => number) => centimos(meses.reduce((a, m) => a + f(m), 0));
  return {
    meses,
    bruto: soma((m) => m.bruto + m.duodecimos + m.subsidio + m.alimentacaoTributavel + m.suplementar + m.premio),
    irs: soma((m) => m.irs),
    ss: soma((m) => m.ss),
    ssEmpresa: soma((m) => m.ssEmpresa),
    custoEmpresa: soma((m) => m.custoEmpresa),
    estado: soma((m) => m.estado),
    naConta: soma((m) => m.naConta),
    cartao: soma((m) => m.cartao),
    alimentacao: soma((m) => m.alimentacao),
    suplementar: soma((m) => m.suplementar),
    horasSuplementares: soma((m) => m.horasSuplementares),
    premio: soma((m) => m.premio),
    isentoJovem: soma((m) => m.isentoJovem),
    outros: soma((m) => m.outros),
  };
}

/** Bruto mensal necessário para que, num mês normal, entre na conta um dado valor (procura por bissecção). */
export function brutoPara(liquido: number, p: Omit<Pessoa, "bruto">): number | null {
  const f = (b: number) => calcularMes({ ...p, bruto: b }, null).naConta;
  let a = 0;
  let b = 200000;
  if (f(b) < liquido) return null;
  if (f(a) >= liquido) return 0;
  for (let k = 0; k < 60; k++) {
    const c = (a + b) / 2;
    if (f(c) >= liquido) b = c; else a = c;
  }
  return Math.ceil(b * 100) / 100;
}
