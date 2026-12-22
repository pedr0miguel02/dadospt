/**
 * Comprar ou arrendar: o património de quem compra e de quem arrenda, partindo os dois do mesmo dinheiro. Quem gasta menos num ano
 * põe a diferença a render. As subidas dos preços e da renda e o rendimento da poupança são hipóteses de quem usa o simulador.
 */
import { prestacaoCredito } from "./simuladoresCalc";

export interface EntradaCR {
  preco: number;
  renda: number;
  /** Parte do preço paga com dinheiro próprio, em percentagem. */
  entrada: number;
  /** Taxa anual nominal do crédito, em percentagem. */
  taxa: number;
  prazo: number;
  /** IMT, imposto do selo da compra e do crédito. */
  impostos: number;
  /** IMI, condomínio, seguros e obras no primeiro ano. */
  custos: number;
  casaSobe: number;
  rendaSobe: number;
  poupanca: number;
}
export interface AnoCR {
  ano: number; casa: number; divida: number; poupCompra: number; comprar: number; arrendar: number;
  /** O que cada um gasta com a casa nesse ano. */
  gastaCompra: number; gastaRenda: number; renda: number;
}
export interface ResultadoCR { inicial: number; prestacao: number; jurosPrimeiroMes: number; anos: AnoCR[]; cruza: number | null }

export function comprarOuArrendar(e: EntradaCR, horizonte = 40): ResultadoCR {
  const credito = e.preco * (1 - e.entrada / 100), meses = e.prazo * 12, i = e.taxa / 1200;
  const prestacao = credito > 0 ? prestacaoCredito(credito, e.taxa, meses) : 0;
  const inicial = e.preco - credito + e.impostos, r = e.poupanca / 100;
  let divida = credito, poupCompra = 0, poupRenda = inicial, casa = e.preco;
  const anos: AnoCR[] = [{ ano: 0, casa, divida, poupCompra, comprar: casa - divida, arrendar: inicial, gastaCompra: 0, gastaRenda: 0, renda: e.renda }];
  for (let a = 1; a <= horizonte; a++) {
    let pago = 0;
    for (let m = 0; m < 12 && divida > 0.005; m++) { const juros = divida * i, p = Math.min(prestacao, divida + juros); divida = Math.max(0, divida + juros - p); pago += p; }
    const cresce = (1 + e.rendaSobe / 100) ** (a - 1), renda = e.renda * cresce;
    const gastaCompra = pago + e.custos * cresce, gastaRenda = renda * 12, dif = gastaCompra - gastaRenda;
    // A diferença junta-se mês a mês: rende, em média, metade do ano
    poupCompra = poupCompra * (1 + r) + Math.max(0, -dif) * (1 + r / 2);
    poupRenda = poupRenda * (1 + r) + Math.max(0, dif) * (1 + r / 2);
    casa *= 1 + e.casaSobe / 100;
    anos.push({ ano: a, casa, divida, poupCompra, comprar: casa - divida + poupCompra, arrendar: poupRenda, gastaCompra, gastaRenda, renda });
  }
  // O primeiro ano a partir do qual quem comprou fica sempre à frente
  let cruza: number | null = null;
  for (let k = anos.length - 1; k > 0 && anos[k].comprar >= anos[k].arrendar; k--) cruza = anos[k].ano;
  return { inicial, prestacao, jurosPrimeiroMes: credito * i, anos, cruza };
}
