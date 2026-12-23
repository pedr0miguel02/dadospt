/** Valores em euros escritos por extenso curto ("4,34 mil M€", "45,5 M€", "617 mil €"), com o sinal nos negativos. */
export function euros(v: number): string {
  const a = Math.abs(v);
  const s = v < 0 ? "−" : "";
  if (a >= 999_995_000) return `${s}${(a / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 2 })} mil M€`;
  if (a >= 999_950) return `${s}${(a / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 1 })} M€`;
  if (a >= 1e3) return `${s}${Math.round(a / 1e3).toLocaleString("pt-PT").replace(/\s/g, " ")} mil €`;
  return `${s}${Math.round(a).toLocaleString("pt-PT")} €`;
}
/** "34 %", "3,4 %" abaixo de 10, "< 0,1 %" quando é quase nada. */
export function percentagem(p: number): string {
  if (p > 0 && p < 0.05) return "< 0,1 %";
  return `${p.toLocaleString("pt-PT", { maximumFractionDigits: Math.abs(p) < 9.95 ? 1 : 0 })} %`;
}
