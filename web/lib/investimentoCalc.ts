/**
 * Simulador de investimento: juros compostos com um montante inicial, entregas mensais (que podem
 * crescer todos os anos), comissões anuais, imposto sobre os ganhos e inflação.
 *
 * Mês a mês: o saldo rende à taxa mensal equivalente à anual ((1 + t)^(1/12) − 1), paga a comissão
 * mensal equivalente à anual e recebe a entrega do mês (no fim do mês). O imposto (28 %, taxa
 * liberatória dos juros e das mais-valias, art.os 71.º e 72.º do Código do IRS) paga-se:
 * - todos os anos, sobre os juros do ano (depósitos, obrigações com cupão);
 * - só no fim, sobre a diferença entre o valor final e o que se investiu (fundos e ações que se
 *   vendem no fim; os fundos de acumulação não pagam nada antes da venda).
 * O valor em euros de hoje desconta a inflação escolhida, ano a ano.
 */

export type QuandoImposto = "anual" | "fim";

export interface EntradaInvestimento {
  inicial: number;
  mensal: number;
  /** Aumento das entregas mensais em cada ano, em %. */
  aumento: number;
  anos: number;
  /** Rentabilidade anual antes de comissões e impostos, em %. */
  taxa: number;
  /** Comissões anuais sobre o saldo (gestão, guarda), em %. */
  comissao: number;
  /** Imposto sobre os ganhos, em %. */
  imposto: number;
  quando: QuandoImposto;
  /** Inflação anual, em %. */
  inflacao: number;
}

export interface AnoInvestimento {
  ano: number;
  /** Total entregue até ao fim do ano (inicial + entregas). */
  investido: number;
  /** Saldo no fim do ano (depois das comissões e, no imposto anual, do imposto). */
  saldo: number;
  /** Saldo em euros de hoje. */
  real: number;
  juros: number;
  comissoes: number;
  impostos: number;
}

export interface ResultadoInvestimento {
  anos: AnoInvestimento[];
  investido: number;
  /** O que se investiu, com cada entrega em euros de hoje (descontada a inflação até ao mês em que se fez). */
  investidoReal: number;
  /** Valor no fim, antes do imposto final (no imposto "fim"). */
  bruto: number;
  impostos: number;
  comissoes: number;
  /** Valor no fim, com tudo pago. */
  final: number;
  ganho: number;
  /** O valor final em euros de hoje. */
  real: number;
  /** Rentabilidade anual efetiva depois de comissões e impostos (sem inflação), em %. */
  taxaLiquida: number;
}

export function simularInvestimento(e: EntradaInvestimento): ResultadoInvestimento {
  const meses = Math.max(0, Math.round(e.anos * 12));
  const tm = Math.pow(1 + e.taxa / 100, 1 / 12) - 1;
  const cm = 1 - Math.pow(1 - Math.min(99, Math.max(0, e.comissao)) / 100, 1 / 12);
  const imp = Math.min(100, Math.max(0, e.imposto)) / 100;
  let saldo = Math.max(0, e.inicial);
  let investido = saldo;
  let mensal = Math.max(0, e.mensal);
  let jurosAno = 0;
  let comAno = 0;
  let comTotal = 0;
  let impTotal = 0;
  let deflator = 1;
  let investidoReal = saldo;
  const inflMensal = Math.pow(1 + e.inflacao / 100, 1 / 12);
  const anos: AnoInvestimento[] = [{ ano: 0, investido, saldo, real: saldo, juros: 0, comissoes: 0, impostos: 0 }];
  for (let m = 1; m <= meses; m++) {
    const juros = saldo * tm;
    const comissao = (saldo + juros) * cm;
    saldo += juros - comissao;
    jurosAno += juros;
    comAno += comissao;
    comTotal += comissao;
    saldo += mensal;
    investido += mensal;
    investidoReal += mensal / Math.pow(inflMensal, m);
    if (m % 12 === 0 || m === meses) {
      let impostoAno = 0;
      if (e.quando === "anual") {
        impostoAno = Math.max(0, jurosAno - comAno) * imp;
        saldo -= impostoAno;
        impTotal += impostoAno;
      }
      deflator *= Math.pow(1 + e.inflacao / 100, (m % 12 === 0 ? 12 : m % 12) / 12);
      anos.push({ ano: Math.ceil(m / 12), investido, saldo, real: saldo / deflator, juros: jurosAno, comissoes: comAno, impostos: impostoAno });
      jurosAno = 0;
      comAno = 0;
      if (m % 12 === 0) mensal *= 1 + e.aumento / 100;
    }
  }
  const bruto = saldo;
  let final = saldo;
  if (e.quando === "fim") {
    const imposto = Math.max(0, saldo - investido) * imp;
    final -= imposto;
    impTotal += imposto;
  }
  return {
    anos,
    investido,
    investidoReal,
    bruto,
    impostos: impTotal,
    comissoes: comTotal,
    final,
    ganho: final - investido,
    real: final / deflator,
    taxaLiquida: taxaInterna(e, final, meses) * 100,
  };
}

/**
 * A taxa anual constante que, com as mesmas entregas, chegaria ao mesmo valor final: a
 * rentabilidade líquida efetiva (por bissecção).
 */
function taxaInterna(e: EntradaInvestimento, final: number, meses: number): number {
  const valor = (t: number) => {
    const tm = Math.pow(1 + t, 1 / 12) - 1;
    let s = Math.max(0, e.inicial);
    let mensal = Math.max(0, e.mensal);
    for (let m = 1; m <= meses; m++) {
      s = s * (1 + tm) + mensal;
      if (m % 12 === 0) mensal *= 1 + e.aumento / 100;
    }
    return s;
  };
  let a = -0.99;
  let b = 1;
  if (meses === 0) return 0;
  for (let i = 0; i < 80; i++) {
    const c = (a + b) / 2;
    if (valor(c) < final) a = c; else b = c;
  }
  return (a + b) / 2;
}

/** A entrega mensal (do primeiro ano) que chega a `objetivo` no fim (em euros do fim, ou de hoje). */
export function mensalPara(e: EntradaInvestimento, objetivo: number, emEurosDeHoje: boolean): number | null {
  const chega = (mensal: number) => {
    const r = simularInvestimento({ ...e, mensal });
    return emEurosDeHoje ? r.real : r.final;
  };
  if (chega(0) >= objetivo) return 0;
  let b = 1000;
  while (chega(b) < objetivo) { b *= 2; if (b > 1e9) return null; }
  let a = 0;
  for (let i = 0; i < 60; i++) {
    const c = (a + b) / 2;
    if (chega(c) < objetivo) a = c; else b = c;
  }
  return Math.ceil(b);
}

/** Anos para duplicar o dinheiro a uma taxa anual (exato, não a regra dos 72). */
export function anosParaDuplicar(taxa: number): number | null {
  return taxa > 0 ? Math.log(2) / Math.log(1 + taxa / 100) : null;
}
