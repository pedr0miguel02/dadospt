/** Funções partilhadas pelas peças da página Portugal no mundo. */
import { numero } from "@/lib/formato";
import type { IndicadorLeve } from "@/lib/mundoComum";
import { nomePais } from "@/lib/paisesMundo";

export const nome = (iso: string) => (iso === "EU" ? "União Europeia" : iso === "1W" ? "Mundo" : nomePais(iso));

/** "53 146 dólares internacionais", "6,0 %", "4,5 % do PIB" */
export function valorTxt(v: number, i: { casas: number; unidade: string }) {
  const n = numero(v, i.casas);
  return i.unidade.startsWith("%") ? `${n} ${i.unidade}` : `${n} ${i.unidade}`;
}
/** Só o número, com o símbolo de percentagem quando a unidade é só "%". */
export function valorCurto(v: number, i: { casas: number; unidade: string }) {
  return `${numero(v, i.casas)}${i.unidade === "%" ? " %" : ""}`;
}

/** Os países do melhor para o pior (ou, sem melhor nem pior, do valor mais alto para o mais baixo), com o lugar (os empates partilham o lugar). */
export function ordenar(i: Pick<IndicadorLeve, "polaridade">, pontos: [string, number, string][]) {
  const desc = i.polaridade !== "menos_melhor";
  const xs = [...pontos].sort((a, b) => (desc ? b[1] - a[1] : a[1] - b[1]));
  let lugar = 0;
  return xs.map(([pais, valor, ano], k) => {
    if (k === 0 || xs[k - 1][1] !== valor) lugar = k + 1;
    return { pais, valor, ano, lugar };
  });
}
