/** Os meios de pagamento: os tipos de data/temas/pagamentos.json e as contas que o navegador também faz. */
import { MESES } from "./obitosTipos";

export type Operacao = "compras" | "levantamentos" | "transferencias" | "imediatas" | "debitos" | "comprasNacionais" | "comprasEstrangeiros" | "comprasLaFora" | "levantamentosEstrangeiros";
/** Em cada mês: q, milhares de operações; v, milhões de euros. */
export interface DadosPagamentos { lido: string; fonte: string; url: string; meses: string[]; operacoes: Record<Operacao, { q: (number | null)[]; v: (number | null)[] }>; cartoes: { anos: number[]; total: number[]; debito: number[]; credito: number[] } }

export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: "always" }).replace(/\u00a0| /g, "\u00a0");
export const eur = (v: number, c = 2) => `${num(v, c)}\u00a0€`;
export const pct = (v: number, c = 1) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c })}\u00a0%`;
export const nomeMes = (m: string) => `${MESES[+m.slice(5) - 1]} de ${m.slice(0, 4)}`;
export const diasDoMes = (m: string) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
/** Quantidades em palavras: 279 158 milhares passam a «279,2 milhões». */
export const muitos = (milhares: number) => (milhares >= 1000 ? `${num(milhares / 1000, 1)} milhões` : `${num(milhares)} mil`);
/** Valores em palavras: 9059,8 milhões passam a «9,1 mil milhões de euros». */
export const dinheiro = (milhoes: number) => (milhoes >= 1000 ? `${num(milhoes / 1000, 1)} mil milhões de euros` : `${num(milhoes, milhoes < 100 ? 1 : 0)} milhões de euros`);

/** Os totais dos anos com os doze meses publicados. */
export function anosCompletos(d: DadosPagamentos, o: Operacao): { ano: number; q: number | null; v: number | null }[] {
  const s = d.operacoes[o], por = new Map<number, { n: number; q: number; v: number }>();
  d.meses.forEach((m, i) => { const q = s.q[i], v = s.v[i], a = +m.slice(0, 4); if (!por.has(a)) por.set(a, { n: 0, q: 0, v: 0 }); if (q === null || v === null) return; const x = por.get(a)!; x.n++; x.q += q; x.v += v; });
  const u = d.meses.at(-1)!, ultimo = u.endsWith("-12") ? +u.slice(0, 4) : +u.slice(0, 4) - 1;
  return [...por].filter(([a]) => a >= 2000 && a <= ultimo).map(([ano, x]) => (x.n === 12 ? { ano, q: x.q, v: x.v } : { ano, q: null, v: null }));
}
/** Compras com cartão por cada levantamento em numerário, em cada ano completo. */
export const comprasPorLevantamento = (d: DadosPagamentos) => { const c = anosCompletos(d, "compras"), l = anosCompletos(d, "levantamentos"); return c.map((x, i) => ({ ano: x.ano, n: x.q! / l[i].q! })).filter((x) => Number.isFinite(x.n)); };
/** Cada mês em relação ao mês médio desse ano (100), por dia, para os meses terem o mesmo peso. */
export function sazonalidade(d: DadosPagamentos, o: Operacao): { ano: number; v: (number | null)[] }[] {
  const s = d.operacoes[o].q, por = new Map<number, (number | null)[]>();
  d.meses.forEach((m, i) => { const a = +m.slice(0, 4); if (a < 2001) return; if (!por.has(a)) por.set(a, Array(12).fill(null)); if (s[i] !== null) por.get(a)![+m.slice(5) - 1] = s[i]! / diasDoMes(m); });
  return [...por].map(([ano, v]) => { const c = v.filter((x) => x !== null), media = c.reduce((a, b) => a + b, 0) / c.length; return { ano, v: c.length === 12 ? v.map((x) => (x! / media) * 100) : Array(12).fill(null) }; }).filter((l) => l.v[0] !== null);
}
