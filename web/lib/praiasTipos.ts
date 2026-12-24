/** Tipos da página das praias (sem módulos do servidor). */

export type TipoPraia = "costeira" | "interior" | "transicao";

export interface Praia { nome: string; tipo: TipoPraia; concelho: string; lat: number; lon: number }

export const NOME_TIPO: Record<TipoPraia, string> = {
  costeira: "Costeira",
  interior: "Interior",
  transicao: "De transição",
};
