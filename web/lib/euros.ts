/** Valores em euros escritos por extenso curto ("4,34 mil M€", "45,5 M€", "617 mil €"), com o sinal nos negativos. */
export function euros(v: number): string {
  const a = Math.abs(v);
  const s = v < 0 ? "−" : "";
  if (a >= 999_995_000) return `${s}${(a / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })} mil M€`;
  if (a >= 999_950) return `${s}${(a / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} M€`;
  if (a >= 1e3) return `${s}${Math.round(a / 1e3).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ")} mil €`;
  return `${s}${Math.round(a).toLocaleString("pt-PT", { useGrouping: "always" })} €`;
}
/** "34 %", "3,4 %" abaixo de 10, "< 0,1 %" quando é quase nada. */
export function percentagem(p: number): string {
  if (p > 0 && p < 0.05) return "< 0,1 %";
  return `${p.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: Math.abs(p) < 9.95 ? 1 : 0 })} %`;
}
/** O mesmo valor para o meio de uma frase: «4,34 mil milhões de euros», «45,5 milhões de euros», «617 mil euros». */
export const porExtenso = (t: string) => t.replace(/(\d)([\s\u00a0])mil[\s\u00a0]M€/g, "$1$2mil milhões de euros").replace(/(\d)([\s\u00a0])M€/g, (m, d: string, e: string, i: number, s: string) => `${d}${e}${/(^|[^\d.,])1$/.test(s.slice(0, i + 1)) ? "milhão" : "milhões"} de euros`).replace(/(\d)([\s\u00a0])mil[\s\u00a0]€/g, "$1$2mil euros");
export const eurosExtenso = (v: number) => porExtenso(euros(v));
