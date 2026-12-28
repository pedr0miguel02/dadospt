/** Os chefes do Governo desde 1820 (lib/chefes.ts). */
export type Regime = "antes" | "monarquia" | "republica" | "ditadura" | "democracia";
export const REGIMES: { id: Regime; nome: string; curto: string; anos: string; cor: string }[] = [
  { id: "antes", nome: "Da revolução liberal à guerra civil", curto: "Revolução e guerra civil", anos: "1820 a 1834", cor: "#a36f18" },
  { id: "monarquia", nome: "Monarquia Constitucional", curto: "Monarquia", anos: "1834 a 1910", cor: "#2f62c4" },
  { id: "republica", nome: "Primeira República", curto: "Primeira República", anos: "1910 a 1926", cor: "#128a5a" },
  { id: "ditadura", nome: "Ditadura Militar e Estado Novo", curto: "Ditadura", anos: "1926 a 1974", cor: "#7447a8" },
  { id: "democracia", nome: "Democracia", curto: "Democracia", anos: "desde 1974", cor: "#cf3c54" },
];
/** Um tempo seguido à frente do Governo, com um ou mais governos. `fim` nulo: em funções. */
export interface Mandato {
  nome: string; curto: string; cargo: string; regime: Regime; inicio: string; fim: string | null; governos: number;
  /** Na guerra civil: o governo absolutista ou o liberal. */
  lado?: "a" | "l";
  /** A fonte só dá o mês. */
  mes?: boolean; nota?: string;
}
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" });
/** «36 anos e 235 dias», «44 dias», «menos de um dia». */
export function duracao(d: number): string {
  if (d < 1) return "menos de um dia";
  const a = Math.floor(d / 365.25), r = Math.floor(d - a * 365.25);
  if (!a) return `${n0(d)} ${d === 1 ? "dia" : "dias"}`;
  return `${a} ${a === 1 ? "ano" : "anos"}${r ? ` e ${r} ${r === 1 ? "dia" : "dias"}` : ""}`;
}
/** Em anos ou meses, para frases: «36 anos», «8 meses», «91 dias». */
export function porAlto(d: number): string {
  if (d < 150) return `${n0(d)} ${d === 1 ? "dia" : "dias"}`;
  if (d < 700) { const m = Math.round(d / 30.44); return `${m} ${m === 1 ? "mês" : "meses"}`; }
  const a = d / 365.25; return `${a.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: a < 10 ? 1 : 0 })} anos`;
}
