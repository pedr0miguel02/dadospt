/**
 * IRS de um ano de rendimentos (2025, a entregar em 2026; 2026, a entregar em 2027), para quem tem
 * rendimentos de trabalho dependente (categoria A) ou pensões (categoria H), residente no Continente.
 *
 * Tudo vem do Código do IRS, na redação de cada ano, como a Autoridade Tributária e Aduaneira (AT) o
 * publica no Portal das Finanças, e dos folhetos da AT:
 * - taxas gerais (art.º 68.º): 2025 na redação da Lei n.º 55-A/2025; 2026 na do Decreto-Lei n.º
 *   212/2026, que a AT dá como as taxas de 2026 ("Sistema Fiscal Português, Taxas aplicáveis 2026");
 * - taxa adicional de solidariedade (art.º 68.º-A), dedução específica de 8,54 × IAS (art.os 25.º e
 *   53.º), mínimo de existência (art.º 70.º), IRS Jovem (art.º 12.º-B);
 * - deduções à coleta (art.os 78.º a 78.º-F, 84.º; art.º 21.º do EBF para os PPR), com os valores do
 *   folheto "Deduções, benefícios fiscais e taxas — IRS 2025" e, em 2026, os mesmos artigos (a renda
 *   de casa sobe por fases: Lei n.º 36/2024).
 * O imposto calcula-se como na lei: a parte do rendimento coletável até ao limite do maior escalão que
 * nele cabe vai à taxa média (coluna B) desse escalão, o resto à taxa normal (coluna A) do seguinte.
 */

export type AnoIRS = 2025 | 2026;
export const ANOS_IRS: AnoIRS[] = [2025, 2026];

export interface ParametrosIRS {
  ano: AnoIRS;
  /** Ano da entrega da declaração. */
  entrega: number;
  ias: number;
  /** Limites superiores dos escalões, taxa normal (A, um por escalão) e média (B, até ao limite). */
  limites: number[];
  taxaA: number[];
  taxaB: number[];
  minimoExistencia: number;
  /** Renda de casa (art.º 78.º-E): limite geral e limite para quem está no 1.º escalão. */
  rendaLimite: number;
  rendaLimiteBaixo: number;
  /** Onde a AT publica as taxas desse ano. */
  fonte: string;
  fonteNome: string;
  /** Avisos próprios do ano. */
  aviso?: string;
}

const AT = "https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/Folhetos_informativos/Documents";

export const PARAMETROS: Record<AnoIRS, ParametrosIRS> = {
  2025: {
    ano: 2025,
    entrega: 2026,
    ias: 522.5,
    limites: [8059, 12160, 17233, 22306, 28400, 41629, 44987, 83696],
    taxaA: [12.5, 16, 21.5, 24.4, 31.4, 34.9, 43.1, 44.6, 48],
    taxaB: [12.5, 13.68, 15.982, 17.897, 20.794, 25.277, 26.607, 34.929],
    minimoExistencia: 12180,
    rendaLimite: 700,
    rendaLimiteBaixo: 1000,
    fonte: `${AT}/IRS_deducoes_2025.pdf`,
    fonteNome: "Deduções, benefícios fiscais e taxas, IRS 2025",
  },
  2026: {
    ano: 2026,
    entrega: 2027,
    ias: 537.13,
    limites: [8342, 12587, 17838, 23089, 29397, 43090, 46566, 86634],
    taxaA: [12.2, 15.2, 20.7, 23.6, 30.6, 34.6, 43.1, 44.6, 48],
    taxaB: [12.2, 13.212, 15.416, 17.277, 20.136, 24.732, 26.103, 34.658],
    minimoExistencia: 12880,
    rendaLimite: 750,
    rendaLimiteBaixo: 1050,
    fonte: `${AT}/SFP-Taxas-2026.pdf`,
    fonteNome: "Sistema Fiscal Português, Taxas aplicáveis 2026",
    aviso: "Rendimentos de 2026, a declarar em 2027: a lei ainda pode mudar até lá.",
  },
};

/** Taxa adicional de solidariedade (art.º 68.º-A): 2,5 % de 80 000 € a 250 000 €, 5 % acima. */
const SOLIDARIEDADE = [{ de: 80000, ate: 250000, taxa: 2.5 }, { de: 250000, ate: Infinity, taxa: 5 }];
const DEDUCAO_ESPECIFICA_IAS = 8.54;
const LIMITE_JOVEM_IAS = 55;
/** IRS Jovem: percentagem isenta por ano de obtenção de rendimentos (1.º a 10.º). */
export const JOVEM_PERCENTAGEM = [100, 75, 75, 75, 50, 50, 50, 25, 25, 25];
/** PPR (art.º 21.º do EBF): limite pela idade, menos de 35 anos, de 35 a 50 e mais de 50. */
const limitePPR = (idade: number) => (idade < 35 ? 400 : idade <= 50 ? 350 : 300);

export interface Titular {
  /** Rendimento bruto anual de trabalho dependente (salários, subsídios e prémios). */
  trabalho: number;
  /** Pensões brutas anuais. */
  pensoes: number;
  /** Contribuições obrigatórias para a Segurança Social (ou CGA) sobre o trabalho. */
  contribuicoes: number;
  /** IRS retido na fonte durante o ano. */
  retido: number;
  idade: number;
  /** IRS Jovem: ano de obtenção de rendimentos (1 a 10), ou null. */
  jovem: number | null;
  /** Valor aplicado em PPR no ano. */
  ppr: number;
}

export interface Agregado {
  ano: AnoIRS;
  titulares: Titular[];
  /** Casados ou unidos de facto: tributação conjunta (só com dois titulares). */
  conjunta: boolean;
  /** Idades dos dependentes a 31 de dezembro. */
  dependentes: number[];
  ascendentes: number;
  monoparental: boolean;
  /** Despesas do agregado no ano (o que se pagou). */
  despesasGerais: number;
  saude: number;
  educacao: number;
  rendas: number;
  lares: number;
  /** Dedução por exigência de fatura, como aparece no e-fatura (15 % do IVA). */
  ivaFaturas: number;
}

export interface Parcela {
  nome: string;
  valor: number;
  detalhe?: string;
}

export interface ResultadoIRS {
  rendimentoBruto: number;
  isentoJovem: number;
  deducaoEspecifica: number;
  minimoExistencia: number;
  rendimentoColetavel: number;
  /** Escalão (1 a 9) do rendimento coletável (por titular, na conjunta). */
  escalao: number;
  taxaMarginal: number;
  coleta: number;
  adicional: number;
  deducoes: Parcela[];
  /** Soma das deduções sujeitas ao limite global e o limite (null: sem limite). */
  limiteGlobal: number | null;
  cortadoPeloLimite: number;
  totalDeducoes: number;
  imposto: number;
  retido: number;
  /** Positivo: a pagar; negativo: reembolso. */
  saldo: number;
  taxaEfetiva: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Coleta do art.º 68.º para um rendimento coletável (por titular, na conjunta). */
export function coletaGeral(p: ParametrosIRS, rc: number): number {
  if (rc <= 0) return 0;
  let k = -1;
  for (let i = 0; i < p.limites.length; i++) if (rc > p.limites[i]) k = i;
  if (k < 0) return (rc * p.taxaA[0]) / 100;
  return (p.limites[k] * p.taxaB[k]) / 100 + ((rc - p.limites[k]) * p.taxaA[k + 1]) / 100;
}

export function escalaoDe(p: ParametrosIRS, rc: number): number {
  let k = 0;
  for (let i = 0; i < p.limites.length; i++) if (rc > p.limites[i]) k = i + 1;
  return k + 1;
}

function adicionalSolidariedade(rc: number): number {
  return SOLIDARIEDADE.reduce((s, e) => s + (Math.max(0, Math.min(rc, e.ate) - e.de) * e.taxa) / 100, 0);
}

/** Abatimento do mínimo de existência (art.º 70.º, n.os 2 e 3), por titular. */
export function abatimentoMinimo(p: ParametrosIRS, brutos: number, deducoesEspecificas: number): number {
  const vr = Math.max(p.minimoExistencia, 1.5 * 14 * p.ias);
  const t1 = p.taxaA[0] / 100;
  const ldg = 250 / t1;
  const lim1 = p.limites[0];
  const L = vr - ldg / 3.6 + lim1 / 3.6;
  let a: number;
  if (brutos <= vr) a = vr - (deducoesEspecificas + ldg);
  else if (brutos <= L) a = vr - 2.6 * (brutos - vr) - (deducoesEspecificas + ldg);
  else a = L - lim1 - 1.35 * (brutos - L) - deducoesEspecificas;
  return Math.max(0, Math.min(a, brutos - deducoesEspecificas));
}

interface ContaTitular {
  brutos: number;
  isento: number;
  de: number;
  /** Rendimento líquido sujeito a imposto e o rendimento líquido com o isento (para a taxa). */
  liquido: number;
  liquidoTotal: number;
}

function contaTitular(p: ParametrosIRS, t: Titular): ContaTitular {
  const deBase = DEDUCAO_ESPECIFICA_IAS * p.ias;
  const isento = t.jovem && t.idade <= 35 ? Math.min((t.trabalho * JOVEM_PERCENTAGEM[t.jovem - 1]) / 100, LIMITE_JOVEM_IAS * p.ias) : 0;
  const deTrabalhoTotal = t.trabalho > 0 ? Math.min(t.trabalho, Math.max(deBase, t.contribuicoes)) : 0;
  const deTrabalho = t.trabalho > 0 ? Math.min(t.trabalho - isento, Math.max(deBase, t.contribuicoes)) : 0;
  const dePensoes = t.pensoes > 0 ? Math.min(t.pensoes, deBase) : 0;
  return {
    brutos: t.trabalho + t.pensoes,
    isento,
    de: deTrabalhoTotal + dePensoes,
    liquido: Math.max(0, t.trabalho - isento - deTrabalho) + t.pensoes - dePensoes,
    liquidoTotal: t.trabalho - deTrabalhoTotal + t.pensoes - dePensoes,
  };
}

/** Dedução dos dependentes e ascendentes (art.º 78.º-A), por inteiro; metade na tributação separada. */
export function deducaoDependentes(idades: number[], ascendentes: number): number {
  const ordem = [...idades].sort((a, b) => b - a);
  let d = 0;
  ordem.forEach((idade, i) => {
    d += 600;
    if (i === 0) { if (idade <= 3) d += 126; } else if (idade <= 6) d += 300;
  });
  d += ascendentes === 1 ? 635 : ascendentes * 525;
  return d;
}

/**
 * Uma declaração: um titular, ou dois na tributação conjunta. `fracao` é a parte do agregado que
 * cabe a esta declaração (1; 0,5 em cada uma das duas declarações da tributação separada).
 */
function declaracao(p: ParametrosIRS, a: Agregado, titulares: Titular[], fracao: number, aplicaMinimo: boolean): ResultadoIRS {
  const contas = titulares.map((t) => contaTitular(p, t));
  const abat = contas.map((c) => (aplicaMinimo ? abatimentoMinimo(p, c.brutos, c.de) : 0));
  const rc = contas.reduce((s, c, i) => s + Math.max(0, c.liquido - abat[i]), 0);
  const rcTotal = contas.reduce((s, c, i) => s + Math.max(0, c.liquidoTotal - abat[i]), 0);
  const divisor = titulares.length;
  // Os rendimentos isentos do IRS Jovem contam para a taxa (art.º 12.º-B, n.º 4, e art.º 22.º, n.º 4)
  const q = rcTotal / divisor;
  const taxaMedia = q > 0 ? coletaGeral(p, q) / q : 0;
  const coleta = r2(taxaMedia * rc);
  const adicional = r2(adicionalSolidariedade(rc / divisor) * divisor);
  const rcPorTitular = rc / divisor;

  // Deduções à coleta (pela ordem do art.º 78.º)
  const deducoes: Parcela[] = [];
  const dep = deducaoDependentes(a.dependentes, a.ascendentes) * fracao;
  if (dep > 0) deducoes.push({ nome: "Dependentes e ascendentes", valor: r2(dep), detalhe: "art.º 78.º-A" });
  const gerais = a.monoparental
    ? Math.min(a.despesasGerais * fracao * 0.45, 335 * fracao)
    : Math.min(a.despesasGerais * fracao * 0.35, 250 * divisor);
  if (gerais > 0) deducoes.push({ nome: "Despesas gerais familiares", valor: r2(gerais), detalhe: a.monoparental ? "45 %, até 335 €" : "35 %, até 250 € por titular" });

  // Sujeitas ao limite global (art.º 78.º, n.º 7)
  const limitadas: Parcela[] = [];
  const saude = Math.min(a.saude * fracao * 0.15, 1000 * fracao);
  if (saude > 0) limitadas.push({ nome: "Saúde", valor: r2(saude), detalhe: "15 %, até 1 000 €" });
  const educacao = Math.min(a.educacao * fracao * 0.3, 800 * fracao);
  if (educacao > 0) limitadas.push({ nome: "Educação e formação", valor: r2(educacao), detalhe: "30 %, até 800 €" });
  const limRenda = rcPorTitular <= p.limites[0]
    ? p.rendaLimiteBaixo
    : rcPorTitular <= 30000
      ? p.rendaLimite + (p.rendaLimiteBaixo - p.rendaLimite) * ((30000 - rcPorTitular) / (30000 - p.limites[0]))
      : p.rendaLimite;
  const rendas = Math.min(a.rendas * fracao * 0.15, limRenda * fracao);
  if (rendas > 0) limitadas.push({ nome: "Renda da casa", valor: r2(rendas), detalhe: `15 %, até ${Math.round(limRenda)} €` });
  const lares = Math.min(a.lares * fracao * 0.25, 403.75 * fracao);
  if (lares > 0) limitadas.push({ nome: "Lares", valor: r2(lares), detalhe: "25 %, até 403,75 €" });
  const iva = Math.min(a.ivaFaturas * fracao, 250 * fracao);
  if (iva > 0) limitadas.push({ nome: "Exigência de fatura (IVA)", valor: r2(iva), detalhe: "até 250 €" });
  const ppr = titulares.reduce((s, t) => s + Math.min(t.ppr * 0.2, limitePPR(t.idade)), 0);
  if (ppr > 0) limitadas.push({ nome: "PPR", valor: r2(ppr), detalhe: "20 %, até 400, 350 ou 300 € pela idade" });

  let limiteGlobal: number | null = null;
  const lim1 = p.limites[0];
  if (rcPorTitular > lim1) {
    limiteGlobal = rcPorTitular > 80000 ? 1000 : 1000 + 1500 * ((80000 - rcPorTitular) / (80000 - lim1));
    if (a.dependentes.length >= 3) limiteGlobal *= 1 + 0.05 * a.dependentes.length;
    limiteGlobal = r2(limiteGlobal * fracao);
  }
  const somaLimitadas = limitadas.reduce((s, x) => s + x.valor, 0);
  const cortado = limiteGlobal !== null ? Math.max(0, somaLimitadas - limiteGlobal) : 0;
  deducoes.push(...limitadas);

  const bruto = deducoes.reduce((s, x) => s + x.valor, 0) - cortado;
  const coletaTotal = coleta + adicional;
  const totalDeducoes = r2(Math.min(bruto, coletaTotal));
  const imposto = r2(Math.max(0, coletaTotal - totalDeducoes));
  const retido = titulares.reduce((s, t) => s + t.retido, 0);
  const rendimentoBruto = contas.reduce((s, c) => s + c.brutos, 0);
  return {
    rendimentoBruto,
    isentoJovem: r2(contas.reduce((s, c) => s + c.isento, 0)),
    deducaoEspecifica: r2(contas.reduce((s, c) => s + c.de, 0)),
    minimoExistencia: r2(abat.reduce((s, x) => s + x, 0)),
    rendimentoColetavel: r2(rc),
    escalao: escalaoDe(p, q),
    taxaMarginal: p.taxaA[escalaoDe(p, q) - 1],
    coleta: r2(coleta),
    adicional,
    deducoes,
    limiteGlobal,
    cortadoPeloLimite: r2(cortado),
    totalDeducoes,
    imposto,
    retido: r2(retido),
    saldo: r2(imposto - retido),
    taxaEfetiva: rendimentoBruto > 0 ? (imposto / rendimentoBruto) * 100 : 0,
  };
}

export interface Simulacao {
  /** Um titular, ou casados com tributação conjunta. */
  principal: ResultadoIRS;
  /** Casados: as duas declarações da tributação separada e a soma. */
  separada?: { titulares: ResultadoIRS[]; imposto: number; saldo: number };
  conjunta?: ResultadoIRS;
}

export function simularIRS(a: Agregado): Simulacao {
  const p = PARAMETROS[a.ano];
  const n = a.titulares.length;
  // O mínimo de existência não se aplica se o agregado ganhar mais de 2,2 × 14 × IAS por titular (art.º 70.º, n.º 4)
  const brutos = a.titulares.reduce((s, t) => s + t.trabalho + t.pensoes, 0);
  const aplicaMinimo = brutos <= 2.2 * 14 * p.ias * n;
  if (n === 1) return { principal: declaracao(p, a, a.titulares, 1, aplicaMinimo) };
  const conjunta = declaracao(p, a, a.titulares, 1, aplicaMinimo);
  const sep = a.titulares.map((t) => declaracao(p, a, [t], 0.5, aplicaMinimo));
  const separada = { titulares: sep, imposto: r2(sep.reduce((s, x) => s + x.imposto, 0)), saldo: r2(sep.reduce((s, x) => s + x.saldo, 0)) };
  return { principal: a.conjunta ? conjunta : sep[0], separada, conjunta };
}
