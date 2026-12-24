/** O que a página dos censos manda para o navegador. */
export interface LugarCensos {
  /** População em cada censo. */
  p: (number | null)[];
  /** Homens e mulheres por grupo de idades, por ano. */
  i: Record<string, [number[], number[]]>;
  /** Pessoas com o básico, o secundário e o superior completos, por ano. */
  e: Record<string, [number, number, number]>;
  /** Solteiros, casados, viúvos, e separados ou divorciados. */
  c: ([number, number, number, number] | null)[];
  /** Pessoas de nacionalidade estrangeira. */
  x: (number | null)[];
  /** A população com os limites de então, nos censos em que as idades vêm com os de hoje: é a base da instrução e dos estrangeiros. */
  b?: Record<string, number>;
}
export const CIVIL = [{ nome: "Solteiros", cor: "var(--cat-4)" }, { nome: "Casados", cor: "var(--cat-1)" }, { nome: "Viúvos", cor: "var(--cat-0)" }, { nome: "Separados ou divorciados", cor: "var(--cat-3)" }];
export const NIVEIS = [{ nome: "Superior", cor: "var(--cat-1)" }, { nome: "Secundário", cor: "var(--cat-2)" }, { nome: "Básico", cor: "var(--cat-5)" }, { nome: "Nenhum completo, com as crianças", cor: "var(--cen-nada)" }];
/** De cem pessoas, quantas têm cada nível (superior, secundário, básico, nenhum); as sobras do arredondamento vão para as maiores. */
export function cemPor(e: [number, number, number], total: number): number[] {
  const l = [e[2], e[1], e[0], Math.max(0, total - e[0] - e[1] - e[2])].map((v) => (v / total) * 100), b = l.map(Math.floor), falta = 100 - b.reduce((s, v) => s + v, 0);
  for (const i of l.map((v, k) => [v - b[k], k]).sort((x, y) => y[0] - x[0]).slice(0, falta).map((x) => x[1])) b[i]++;
  return b;
}
export const indiceMaximo = (p: (number | null)[]) => p.reduce<number>((m, v, i) => ((v ?? 0) >= (p[m] ?? 0) ? i : m), 0);
/** A população a que se referem a instrução e a nacionalidade. */
export const baseCenso = (x: LugarCensos, ano: number, i: number) => x.b?.[ano] ?? x.p[i];
