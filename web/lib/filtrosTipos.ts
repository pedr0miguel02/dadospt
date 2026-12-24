/** Os filtros de cada indicador na fonte (sexo, idade, tipo…): ver pipeline/filtros_eurostat.py e filtros_ine.py. */
export interface CategoriaFiltro { cod: string; nome: string; grupo?: string; nivel?: number }
export interface FiltroFonte {
  /** Dimensão na fonte: «sex» no Eurostat, «3» (Dim3) no INE. */
  id: string;
  nome: string;
  categorias: CategoriaFiltro[];
  /** O valor mais recente de cada categoria (a primeira é a do indicador), em texto do período. */
  ultimo?: { periodo: string; valores: (number | null)[] };
}
export type OrigemFiltros =
  | { tipo: "eurostat"; dataset: string; fixos: Record<string, string>; escala: number }
  | { tipo: "ine"; varcd: string; base: Record<string, string>; territorio: number }
  /** As séries de cada categoria estão num ficheiro do site; só se divide por um filtro de cada vez. */
  | { tipo: "bportugal"; ficheiro: string; series: Record<string, string> };
export interface FiltrosIndicador { origem: OrigemFiltros; filtros: FiltroFonte[] }
