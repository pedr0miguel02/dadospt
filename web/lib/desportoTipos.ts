/** O desporto federado (lib/desporto.ts; pipeline/desporto.py). Pares: homens, mulheres. */
export type Par = [number, number] | null;
export interface DadosDesporto {
  fonte: string; url: string; atualizado: string; anos: number[]; praticantes: Record<string, Par[]>;
  anosDistritos: number[]; distritos: Record<string, Par[]>;
  anosClubes: number[]; clubes: Record<string, (number | null)[]>;
  anosTreinadores: number[]; treinadores: Record<string, Par[]>; anosArbitros: number[]; arbitros: Record<string, Par[]>;
}
export const soma = (p: Par | undefined) => (p ? p[0] + p[1] : 0);
export const quota = (p: Par | undefined) => (p && soma(p) ? (p[1] / soma(p)) * 100 : 0);
/** O nome com que se fala da modalidade a meio de uma frase. */
export const minuscula = (m: string) => (m === "Outras" ? "outras modalidades" : m.toLowerCase());
