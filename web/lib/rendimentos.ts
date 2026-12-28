/** O rendimento declarado no IRS por concelho: tipos e contas simples (servem no navegador). */
export type MedidaRend = "med" | "liq" | "irs" | "pct" | "gini" | "p8020";
export interface DadosRendimentos {
  atualizado: string; fonte: string; anos: number[]; pais: Record<MedidaRend, (number | null)[]>; concelhos: Record<string, Record<MedidaRend, (number | null)[]>>;
  /** Pessoas em cada um dos seis escalões de rendimento bruto declarado, no último ano. */
  escaloes: Record<string, (number | null)[]>;
  /** Os quatro valores que separam os cinco grupos iguais de contribuintes. */
  quintis: Record<string, (number | null)[]>;
  freguesias: Record<string, [string, number, number | null, number | null][]>;
}
export const ESCALOES = ["Menos de 5 000\u00a0€", "5 000 a 10\u00a0000\u00a0€", "10\u00a0000 a 13\u00a0500\u00a0€", "13\u00a0500 a 19\u00a0000\u00a0€", "19\u00a0000 a 32\u00a0500\u00a0€", "32\u00a0500\u00a0€ ou mais"];
export const e0 = (v: number) => `${Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" })}\u00a0€`;
export const p1 = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0%`;
/** Reparte 100 pontos pelas partes, para somarem sempre 100 (maior resto). */
export function centena(l: number[], total = 100): number[] { const s = l.reduce((a, b) => a + b, 0) || 1, x = l.map((v) => (v / s) * total), n = x.map(Math.floor), falta = total - n.reduce((a, b) => a + b, 0); x.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]).slice(0, falta).forEach(([, i]) => { n[i] += 1; }); return n; }
