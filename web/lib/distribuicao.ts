/**
 * Contas das distribuições (histogramas, caixas e violinos): quartis, limites das caixas, intervalos redondos e densidade.
 * Só arrumam valores publicados pelas fontes, um a um; não fazem indicadores novos. Serve no servidor e no navegador.
 */
export interface Item { id: string; nome: string; v: number }
export interface Grupo { id: string; nome: string; itens: Item[] }

/** O valor abaixo do qual fica a parte `p` (0 a 1) da lista já ordenada, com interpolação (a definição do Excel e do R). */
export function quantil(ord: number[], p: number): number {
  if (!ord.length) return NaN;
  const h = (ord.length - 1) * p, i = Math.floor(h);
  return ord[i] + (h - i) * ((ord[i + 1] ?? ord[i]) - ord[i]);
}

export interface Caixa { n: number; min: number; q1: number; med: number; q3: number; max: number; /** Pontas dos bigodes: o último valor a menos de 1,5 vezes a altura da caixa. */ de: number; ate: number; soltos: Item[] }

export function caixa(itens: Item[]): Caixa | null {
  if (!itens.length) return null;
  const o = itens.map((i) => i.v).sort((a, b) => a - b), q1 = quantil(o, 0.25), med = quantil(o, 0.5), q3 = quantil(o, 0.75), folga = (q3 - q1) * 1.5;
  const dentro = o.filter((v) => v >= q1 - folga && v <= q3 + folga), de = Math.min(dentro[0], q1), ate = Math.max(dentro[dentro.length - 1], q3);
  return { n: o.length, min: o[0], q1, med, q3, max: o[o.length - 1], de, ate, soltos: itens.filter((i) => i.v < de || i.v > ate) };
}

/** Um passo redondo (1, 2, 2,5 ou 5 vezes uma potência de dez) para partir `alcance` em cerca de `n` bocados. */
export function passoRedondo(alcance: number, n: number): number {
  const b = alcance / Math.max(1, n), p = 10 ** Math.floor(Math.log10(b || 1)), r = b / p;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p;
}

/** As marcas redondas de um eixo entre `lo` e `hi`. */
export function marcas(lo: number, hi: number, n: number): number[] {
  const p = passoRedondo(hi - lo, n), r: number[] = [];
  for (let v = Math.ceil(lo / p - 1e-9) * p; v <= hi + p * 1e-6; v += p) r.push(Number(v.toPrecision(12)));
  return r;
}

export interface Intervalo { de: number; ate: number; itens: Item[] }

/** Intervalos iguais de limites redondos; cada valor cai no intervalo que começa nele ou antes dele. */
export function intervalos(itens: Item[], alvo: number, passoMinimo = 0): Intervalo[] {
  if (!itens.length) return [];
  const vs = itens.map((i) => i.v), lo = Math.min(...vs), hi = Math.max(...vs);
  if (hi === lo) return [{ de: lo, ate: hi, itens }];
  const p = Math.max(passoMinimo, passoRedondo(hi - lo, alvo)), k0 = Math.floor(lo / p + 1e-9), n = Math.floor(hi / p + 1e-9) - k0 + 1;
  const r: Intervalo[] = Array.from({ length: n }, (_, i) => ({ de: Number(((k0 + i) * p).toPrecision(12)), ate: Number(((k0 + i + 1) * p).toPrecision(12)), itens: [] }));
  for (const i of itens) r[Math.min(n - 1, Math.floor(i.v / p + 1e-9) - k0)].itens.push(i);
  return r;
}

/** Quando poucos valores são muito maiores do que os outros (a população dos concelhos), a escala passa a logarítmica. */
export function pedeLog(vs: number[]): boolean {
  const o = [...vs].sort((a, b) => a - b), med = quantil(o, 0.5);
  return o.length > 20 && o[0] > 0 && med > 0 && o[o.length - 1] / med > 12;
}

/** Densidade suave (núcleo gaussiano, largura de Silverman) em `n` pontos entre `lo` e `hi`; o máximo é 1. */
export function densidade(vs: number[], lo: number, hi: number, n = 60): number[] {
  const o = [...vs].sort((a, b) => a - b), m = o.reduce((s, v) => s + v, 0) / o.length, dp = Math.sqrt(o.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, o.length - 1));
  const iq = (quantil(o, 0.75) - quantil(o, 0.25)) / 1.34, h = Math.max(0.9 * (Math.min(dp, iq || dp) || (hi - lo) / 20) * o.length ** -0.2, (hi - lo) / 120);
  const d = Array.from({ length: n }, (_, i) => { const x = lo + ((hi - lo) * i) / (n - 1); return o.reduce((s, v) => s + Math.exp(-0.5 * ((x - v) / h) ** 2), 0); }), t = Math.max(...d) || 1;
  return d.map((v) => v / t);
}

/** Correlação de Spearman: quanto a ordem numa medida acompanha a ordem na outra (de -1 a 1). */
export function spearman(a: number[], b: number[]): number {
  const postos = (v: number[]) => { const o = v.map((x, i) => [x, i] as const).sort((x, y) => x[0] - y[0]), r = new Array<number>(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; };
  const x = postos(a), y = postos(b), n = x.length, mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let c = 0, vx = 0, vy = 0;
  for (let i = 0; i < n; i++) { c += (x[i] - mx) * (y[i] - my); vx += (x[i] - mx) ** 2; vy += (y[i] - my) ** 2; }
  return vx && vy ? c / Math.sqrt(vx * vy) : 0;
}

/** Os números grandes de um eixo em milhões («150 M»), para caberem num telemóvel; o valor certo está em cada coluna e em cada caixa. */
export function noEixo(v: number, maior: number, formatar: (v: number) => string): string {
  return maior >= 2e6 ? (v === 0 ? "0" : `${(v / 1e6).toLocaleString("pt-PT", { maximumSignificantDigits: 3, useGrouping: "always" }).replace(/\s/g, "\u00a0")}\u00a0M`) : formatar(v);
}
