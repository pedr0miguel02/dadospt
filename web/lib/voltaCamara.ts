/**
 * Os contratos de cada câmara antes e depois das eleições (pipeline/contratos_mandatos.py), período de trinta dias a período, e a
 * comparação com a mesma câmara nos anos sem eleições. Sem ficheiros: serve na compilação e no navegador.
 *
 * Para comparar anos com ritmos diferentes, cada período divide-se pela média dos cinco primeiros, que acabam um mês antes da eleição. O que
 * a câmara fez em cada ano sem eleições, multiplicado pela média desta eleição, dá quantos contratos seriam ao mesmo ritmo.
 */
export type Tipo = "t" | "s";
/** Em cada ano, os contratos dos doze períodos de trinta dias: seis antes e seis depois. Nulo se o período ainda não está completo. */
export type Periodos = Record<Tipo, (number | null)[][]>;
export interface EleicoesCamaras { ate: string; anos: number[]; eleicoes: Record<string, string>; camaras: Record<string, Periodos> }
/** O mesmo, só com uma câmara. */
export interface EleicoesCamara { anos: number[]; eleicoes: Record<string, string>; x: Periodos }

/** Abaixo de cinco contratos por mês, ou com menos de sete anos para comparar, as diferenças são quase todas acaso. */
export const MINIMO_MES = 5, MINIMO_ANOS = 7;
export const ANTES = 5, DEPOIS = 6;
const media = (v: (number | null)[]) => v.slice(0, ANTES).reduce<number>((t, q) => t + (q ?? 0), 0) / ANTES;

export interface Comparacao {
  n: (number | null)[];
  /** Quantos anos sem eleições entram na comparação. */
  outros: number;
  /** Em cada período, quantos contratos seriam ao ritmo dos anos sem eleições: o mais baixo, o do meio e o mais alto. Nulo se não há com que comparar. */
  faixa: ([number, number, number] | null)[] | null;
}

export function comparar(d: EleicoesCamara, tipo: Tipo, ano: number): Comparacao {
  const n = d.x[tipo][d.anos.indexOf(ano)], b = media(n);
  const outros = d.anos.flatMap((a, i) => { const v = d.x[tipo][i], m = media(v); return a in d.eleicoes || m < MINIMO_MES ? [] : [v.map((q) => (q === null ? null : (q * b) / m))]; });
  if (b < MINIMO_MES || outros.length < MINIMO_ANOS) return { n, outros: outros.length, faixa: null };
  return { n, outros: outros.length, faixa: n.map((_, k) => {
    const v = outros.map((o) => o[k]).filter((q): q is number => q !== null).sort((x, y) => x - y), m = v.length / 2;
    return v.length < MINIMO_ANOS ? null : [v[0], v.length % 2 ? v[Math.floor(m)] : (v[m - 1] + v[m]) / 2, v[v.length - 1]];
  }) };
}
/** 1 se houve mais contratos do que em qualquer ano sem eleições, −1 se houve menos, 0 se ficou no meio deles. */
export const lado = (c: Comparacao, k: number): -1 | 0 | 1 => { const f = c.faixa?.[k], q = c.n[k]; return !f || q === null ? 0 : q > f[2] ? 1 : q < f[0] ? -1 : 0; };
/** A faixa em contratos inteiros, sem chegar ao número que ficou fora dela. */
export const inteiros = ([a, , b]: [number, number, number]): [number, number] => { const x = Math.ceil(a - 1e-9), y = Math.floor(b + 1e-9); return x <= y ? [x, y] : [y, y]; };

export interface ContaEleicao {
  ano: number;
  /** Câmaras com contratos suficientes para comparar. */
  camaras: number;
  /** As que, nos 30 dias antes, assinaram mais do que em qualquer ano sem eleições: [código, contratos, de, até], da maior diferença para a menor. */
  acima: [string, number, number, number][];
  /** As que, nos 30 dias depois, assinaram menos do que em qualquer ano sem eleições. */
  depois: number;
  /** Quantas haveria em cada caso só por coincidência: com dez anos para comparar, uma em cada onze. E o desvio-padrão desse número. */
  acaso: number; desvio: number;
}
export function contasEleicoes(d: EleicoesCamaras, tipo: Tipo): ContaEleicao[] {
  return Object.keys(d.eleicoes).map(Number).map((ano) => {
    const c = Object.entries(d.camaras).flatMap(([k, x]) => { const r = comparar({ ...d, x }, tipo, ano); return r.faixa?.[ANTES] && r.faixa[DEPOIS] ? [[k, r] as const] : []; });
    const p = c.map(([, r]) => 1 / (r.outros + 1));
    const acima = c.filter(([, r]) => lado(r, ANTES) === 1).sort(([a, x], [b, y]) => y.n[ANTES]! / y.faixa![ANTES]![2] - x.n[ANTES]! / x.faixa![ANTES]![2] || a.localeCompare(b));
    return {
      ano, camaras: c.length, acima: acima.map(([k, r]) => [k, r.n[ANTES]!, ...inteiros(r.faixa![ANTES]!)]), depois: c.filter(([, r]) => lado(r, DEPOIS) === -1).length,
      acaso: Math.round(10 * p.reduce((t, q) => t + q, 0)) / 10, desvio: Math.round(100 * Math.sqrt(p.reduce((t, q) => t + q * (1 - q), 0))) / 100,
    };
  });
}
/** Mais três desvios-padrão do que a coincidência: um número que o acaso quase nunca dá. */
export const acimaDoAcaso = (c: ContaEleicao) => c.acima.length > c.acaso + 3 * c.desvio;
