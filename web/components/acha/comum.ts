/** O que as respostas do jogo partilham. */
import { numero } from "@/lib/formato";

export interface Props<P> { p: P; r: { pontos: number } | undefined; dar: (r: { pontos: number; disse: string; era: string }) => void }
export function baralhar<T>(l: readonly T[]): T[] {
  const n = [...l];
  for (let i = n.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [n[i], n[j]] = [n[j], n[i]]; }
  return n;
}
export const com = (v: number, casas: number, sufixo: string) => `${numero(v, casas)}${sufixo ? ` ${sufixo}` : ""}`;
/** 100 pontos até `cheio` de erro, a descer até zero em `longe`. */
export const pontuar = (erro: number, cheio: number, longe: number) => (erro <= cheio ? 100 : Math.max(0, 100 * (1 - (erro - cheio) / (longe - cheio))));
export const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
