/** Os filtros de cada indicador na fonte (sexo, idade, tipo…): ver pipeline/filtros_eurostat.py e filtros_ine.py. */
export interface CategoriaFiltro { cod: string; nome: string; grupo?: string; nivel?: number }
export interface FiltroFonte {
  /** Dimensão na fonte: «sex» no Eurostat, «3» (Dim3) no INE. */
  id: string;
  nome: string;
  categorias: CategoriaFiltro[];
  /** O valor mais recente de cada categoria (a primeira é a do indicador), em texto do período. */
  ultimo?: { periodo: string; valores: (number | null)[]; /** O valor da União Europeia em cada categoria, no mesmo período. */ ue?: (number | null)[] };
}
export type OrigemFiltros =
  | { tipo: "eurostat"; dataset: string; fixos: Record<string, string>; escala: number }
  | { tipo: "ine"; varcd: string; base: Record<string, string>; territorio: number }
  /** As séries de cada categoria estão num ficheiro do site; só se divide por um filtro de cada vez. */
  | { tipo: "bportugal"; ficheiro: string; series: Record<string, string> };
export interface FiltrosIndicador { origem: OrigemFiltros; filtros: FiltroFonte[] }

/** Os escalões de consumo vêm da fonte com o do indicador à frente: aqui ficam do menor para o maior, com o conjunto de todos no fim. */
export function porEscalao<T extends { nome: string }>(f: Pick<FiltroFonte, "id">, categorias: T[]): T[] {
  if (f.id !== "nrg_cons") return categorias;
  const desde = (n: string) => (/^todos/i.test(n) ? Infinity : /^menos/i.test(n) ? 0 : Number(/\d[\d\s]*/.exec(n)?.[0].replace(/\s/g, "") ?? 0));
  return [...categorias].sort((a, b) => desde(a.nome) - desde(b.nome));
}
