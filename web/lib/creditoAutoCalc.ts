/**
 * Crédito automóvel (crédito aos consumidores, Decreto-Lei n.º 133/2009): a prestação constante
 * (método francês), com um valor residual opcional na última prestação, o imposto do selo (sobre o
 * montante do crédito, verba 17.2 da Tabela Geral; sobre os juros e as comissões, 4 %, verbas 17.3.1 e
 * 17.3.4), o montante total a pagar (MTIC) e a TAEG, a taxa anual que iguala o que se recebe ao que se
 * paga (Anexo I do Decreto-Lei n.º 133/2009, com meses de 1/12 de ano).
 */
import type { TaxasSelo } from "./taxasLegaisTipos";

export interface DadosAuto {
  preco: number;
  entrada: number;
  meses: number;
  /** Taxa anual nominal, em %. */
  tan: number;
  comissaoAbertura: number;
  /** Comissão de processamento de cada prestação. */
  comissaoMensal: number;
  /** Seguro obrigatório pelo crédito, pago de uma vez no início. */
  seguro: number;
  /** Valor residual pago com a última prestação (0 se não houver). */
  residual: number;
}
export interface MesAuto { mes: number; juros: number; capital: number; selo: number; divida: number; pago: number }
export interface AnoAuto { ano: number; capital: number; juros: number; selo: number; comissoes: number; divida: number }
export interface ResultadoAuto {
  capital: number;
  prestacao: number;
  /** O que se paga no 1.º mês: prestação, imposto do selo dos juros, comissão e o imposto dela. */
  pagamento1: number;
  meses: MesAuto[];
  anos: AnoAuto[];
  juros: number;
  seloJuros: number;
  seloCapital: number;
  seloComissoes: number;
  comissoes: number;
  seguro: number;
  residual: number;
  /** Montante total imputado ao consumidor: o crédito mais todos os encargos. */
  mtic: number;
  /** TAEG, em %. */
  taeg: number;
}

const c = (v: number) => Math.round(v * 100) / 100;

/** A taxa de juro anual que iguala os fluxos (em meses, a partir do mês 0), por bissecção. */
export function taegDeFluxos(fluxos: number[]): number {
  const vpl = (r: number) => fluxos.reduce((s, f, k) => s + f / (1 + r) ** k, 0);
  let lo = -0.0099, hi = 0.2;
  if (vpl(lo) * vpl(hi) > 0) return NaN;
  for (let n = 0; n < 200; n++) {
    const m = (lo + hi) / 2;
    if (vpl(lo) * vpl(m) <= 0) hi = m; else lo = m;
  }
  return ((1 + (lo + hi) / 2) ** 12 - 1) * 100;
}

export function calcularAuto(d: DadosAuto, selo: TaxasSelo): ResultadoAuto | null {
  const capital = d.preco - d.entrada;
  if (capital <= 0 || d.meses <= 0 || d.residual >= capital) return null;
  const i = d.tan / 100 / 12;
  const n = d.meses;
  const residual = Math.max(0, d.residual);
  const prestacao = Math.abs(i) < 1e-12 ? (capital - residual) / n : ((capital - residual * (1 + i) ** -n) * i) / (1 - (1 + i) ** -n);
  const tJuros = selo.juros / 100, tCom = selo.comissoes / 100;
  const taxaCapital = n >= 12 ? (n >= 60 ? selo.credito_consumo.cinco_anos : selo.credito_consumo.ano) : selo.credito_consumo.mes * n;
  const seloCapital = c((capital * taxaCapital) / 100);
  const comAbertura = d.comissaoAbertura * (1 + tCom);

  const meses: MesAuto[] = [];
  const anos: AnoAuto[] = [];
  let divida = capital, juros = 0, seloJuros = 0;
  const fluxos = [capital - comAbertura - seloCapital - d.seguro];
  for (let m = 1; m <= n; m++) {
    const j = divida * i;
    let amort = prestacao - j;
    if (m === n) amort = divida;
    divida = Math.max(0, divida - amort);
    const s = j * tJuros;
    const pago = j + amort + s + d.comissaoMensal * (1 + tCom);
    juros += j; seloJuros += s;
    meses.push({ mes: m, juros: j, capital: amort, selo: s, divida, pago });
    fluxos.push(-pago);
    const k = Math.ceil(m / 12);
    if (!anos[k - 1]) anos[k - 1] = { ano: k, capital: 0, juros: 0, selo: 0, comissoes: 0, divida: 0 };
    anos[k - 1].capital += amort; anos[k - 1].juros += j; anos[k - 1].selo += s; anos[k - 1].comissoes += d.comissaoMensal * (1 + tCom); anos[k - 1].divida = divida;
  }
  const comissoes = d.comissaoAbertura + d.comissaoMensal * n;
  const seloComissoes = comissoes * tCom;
  const mtic = capital + juros + seloJuros + seloCapital + comissoes + seloComissoes + d.seguro;
  return {
    capital, prestacao: c(prestacao), pagamento1: c(meses[0].pago), meses, anos,
    juros: c(juros), seloJuros: c(seloJuros), seloCapital, seloComissoes: c(seloComissoes), comissoes: c(comissoes), seguro: d.seguro, residual,
    mtic: c(mtic), taeg: taegDeFluxos(fluxos),
  };
}
