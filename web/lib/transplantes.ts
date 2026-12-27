/** Transplantes e doação de órgãos: os tipos de data/temas/transplantes.json. Sem módulos do servidor. */
export interface DadosTransplantes { lido: string; url: string; trimestres: string[]; orgaos: string[]; feitos: number[][]; colhidos: number[][]; falecidos: number[]; vivos: number[] }
/** Um ano: `t`, os trimestres já publicados; por órgão, os transplantados e os colhidos. */
export interface AnoTransplantes { a: string; t: number; feitos: number[]; colhidos: number[]; falecidos: number; vivos: number }
export function anosTransplantes(d: DadosTransplantes): AnoTransplantes[] {
  return [...new Set(d.trimestres.map((t) => t.slice(0, 4)))].map((a) => {
    const k = d.trimestres.flatMap((t, i) => (t.startsWith(a) ? [i] : [])), s = (l: number[]) => k.reduce((x, i) => x + l[i], 0);
    return { a, t: k.length, feitos: d.feitos.map(s), colhidos: d.colhidos.map(s), falecidos: s(d.falecidos), vivos: s(d.vivos) };
  });
}
export const somaDe = (l: number[]) => l.reduce((a, b) => a + b, 0);
export const ATE_TRIMESTRE = ["", "de janeiro a março de ", "de janeiro a junho de ", "de janeiro a setembro de ", "em "];
