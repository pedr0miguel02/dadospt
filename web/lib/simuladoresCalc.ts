/**
 * Contas dos simuladores (poder de compra, IMI, escudos). Corre no servidor e no navegador.
 * Os dados vêm das fontes oficiais (INE, Autoridade Tributária); as contas são as do próprio
 * simulador, explicadas em cada página.
 */

import { numero } from "./formato";

// ——— Poder de compra (IPC do INE) ———

export interface AnoIpc {
  ano: number;
  /** Taxa de variação média anual do IPC (%), tal como o INE a publica. */
  media: number;
  /** Taxa de variação homóloga do IPC em dezembro (%). */
  dezembro: number | null;
}

/**
 * Fator que leva um montante do ano `de` ao ano `para`: o produto de (1 + taxa média anual) nos
 * anos seguintes ao de partida, até ao de chegada (ou o inverso, se a chegada for anterior).
 */
export function fatorInflacao(anos: AnoIpc[], de: number, para: number): number {
  const taxa = new Map(anos.map((a) => [a.ano, a.media]));
  const [a, b] = de <= para ? [de, para] : [para, de];
  let f = 1;
  for (let y = a + 1; y <= b; y++) f *= 1 + (taxa.get(y) ?? 0) / 100;
  return de <= para ? f : 1 / f;
}

/** Os passos da conta, ano a ano, de `de` até `para` (no sentido do tempo escolhido). */
export function passosInflacao(anos: AnoIpc[], de: number, para: number, montante: number): { ano: number; taxa: number | null; fator: number; valor: number }[] {
  const taxa = new Map(anos.map((a) => [a.ano, a.media]));
  const passo = de <= para ? 1 : -1;
  const r: { ano: number; taxa: number | null; fator: number; valor: number }[] = [{ ano: de, taxa: null, fator: 1, valor: montante }];
  let f = 1;
  for (let y = de + passo; passo > 0 ? y <= para : y >= para; y += passo) {
    // Ao recuar no tempo, divide-se pela inflação do ano que se deixa para trás
    const t = passo > 0 ? taxa.get(y) ?? 0 : taxa.get(y + 1) ?? 0;
    f = passo > 0 ? f * (1 + t / 100) : f / (1 + t / 100);
    r.push({ ano: y, taxa: t, fator: f, valor: montante * f });
  }
  return r;
}

/** Arredondamento ao cêntimo (meio cêntimo arredonda para cima). */
export function aoCentimo(v: number): number {
  return Math.round((v + Number.EPSILON * Math.sign(v)) * 100) / 100;
}

// ——— Escudos e euros ———

/** Taxa de conversão irrevogável: 1 euro = 200,482 escudos (Regulamento (CE) n.º 2866/98 do Conselho). */
export const ESCUDOS_POR_EURO = 200.482;

/** Escudos → euros, com o valor exato e o arredondado ao cêntimo (Regulamento (CE) n.º 1103/97, art. 5.º). */
export function escudosParaEuros(escudos: number): { exato: number; arredondado: number } {
  const exato = escudos / ESCUDOS_POR_EURO;
  return { exato, arredondado: aoCentimo(exato) };
}

/** Euros → escudos, com o valor exato e o arredondado ao centavo. */
export function eurosParaEscudos(euros: number): { exato: number; arredondado: number } {
  const exato = euros * ESCUDOS_POR_EURO;
  return { exato, arredondado: aoCentimo(exato) };
}

/** Escrita tradicional do escudo, com o cifrão no lugar da vírgula: 1 000$00, 498$80. */
export function escudo(v: number): string {
  const centavos = Math.round(Math.abs(v) * 100);
  const inteiros = Math.floor(centavos / 100);
  const resto = String(centavos % 100).padStart(2, "0");
  return `${v < 0 ? "−" : ""}${numero(inteiros, 0)}$${resto}`;
}

// ——— IMI ———

export interface TaxaImi {
  /** Taxa dos prédios urbanos (%). Sem valor quando o município só fixou taxas por freguesia. */
  taxa: number | null;
  /** Taxa dos prédios rústicos (%). */
  rusticos?: number;
  /** Taxas por freguesia (prédios urbanos), quando o município as diferencia. */
  freguesias?: Record<string, number>;
  /** Dedução fixa do IMI familiar, em euros, por número de dependentes («1», «2», «3» = 3 ou mais). */
  deducao?: Record<string, number>;
}

export interface EstimativaImi {
  coleta: number;
  deducao: number;
  imposto: number;
  /** Prestações em que o imposto se paga (CIMI, art. 120.º). */
  prestacoes: string[];
}

/** Meses de pagamento (CIMI, art. 120.º, na redação da Lei n.º 71/2018). */
export function prestacoesImi(imposto: number): string[] {
  if (imposto <= 0) return [];
  if (imposto <= 100) return ["maio"];
  if (imposto <= 500) return ["maio", "novembro"];
  return ["maio", "agosto", "novembro"];
}

/** IMI anual estimado: VPT × taxa, menos a dedução do IMI familiar (nunca abaixo de zero). */
export function estimarImi(vpt: number, taxa: number, deducao = 0): EstimativaImi {
  const coleta = aoCentimo((vpt * taxa) / 100);
  const d = Math.min(deducao, coleta);
  const imposto = aoCentimo(coleta - d);
  return { coleta, deducao: d, imposto, prestacoes: prestacoesImi(imposto) };
}

// ——— Crédito à habitação ———

/** Prestação constante (método francês, o habitual em Portugal): capital, taxa anual nominal (%) e meses. */
export function prestacaoCredito(capital: number, tanPct: number, meses: number): number {
  if (meses <= 0 || capital <= 0) return 0;
  const i = tanPct / 100 / 12;
  if (Math.abs(i) < 1e-12) return capital / meses;
  return (capital * i) / (1 - (1 + i) ** -meses);
}

export interface AnoCredito { ano: number; capital: number; juros: number; selo: number; divida: number }

/** O plano de pagamentos, somado por ano do contrato (1.º ano, 2.º ano...). */
export function planoCredito(capital: number, tanPct: number, meses: number, taxaSelo = 0): { prestacao: number; anos: AnoCredito[]; juros: number; selo: number } {
  const p = prestacaoCredito(capital, tanPct, meses);
  const i = tanPct / 100 / 12;
  let divida = capital;
  const anos: AnoCredito[] = [];
  let jurosTotal = 0;
  for (let m = 1; m <= meses; m++) {
    const juros = divida * i;
    const amort = Math.min(divida, p - juros);
    divida = Math.max(0, divida - amort);
    jurosTotal += juros;
    const k = Math.ceil(m / 12);
    if (!anos[k - 1]) anos[k - 1] = { ano: k, capital: 0, juros: 0, selo: 0, divida: 0 };
    anos[k - 1].capital += amort;
    anos[k - 1].juros += juros;
    anos[k - 1].selo += juros * taxaSelo;
    anos[k - 1].divida = divida;
  }
  return { prestacao: p, anos, juros: jurosTotal, selo: jurosTotal * taxaSelo };
}
