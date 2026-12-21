/** As contas de uma câmara desde 2003, como a página as passa ao navegador (ver contasLongas.ts). */
export interface LinhaHistorico {
  chave: string;
  nome: string;
  /** 0: capítulo; 1: parte do capítulo de cima. */
  nivel: 0 | 1;
  valores: (number | null)[];
  /** O peso da rubrica nas contas de todas as câmaras juntas, em décimas de ponto percentual. */
  todas?: (number | null)[];
}
export interface LadoHistorico {
  id: "r" | "d" | "i";
  nome: string;
  nomeTotal: string;
  total: (number | null)[];
  linhas: LinhaHistorico[];
}
export interface HistoricoContas { anos: string[]; lados: LadoHistorico[] }

/** [código, nome, primeiro ano com valores]. */
export type RubricaIndice = [string, string, number];
/** r: receita; d: despesa; b: balanço e resultados. */
export interface IndiceRubricas { r: RubricaIndice[]; d: RubricaIndice[]; b: RubricaIndice[] }
/** Uma rubrica nas câmaras que a usam: {código do município: [valor em cada ano]}. */
export interface RubricaTodas { anos: string[]; v: Record<string, (number | null)[]> }
