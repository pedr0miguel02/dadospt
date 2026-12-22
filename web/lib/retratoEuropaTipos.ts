/** Um indicador no retrato de Portugal na Europa. O lugar conta do melhor (1) para o pior. */
export interface PontoRetrato { slug: string; nome: string; tema: string; periodo: string; lugar: number; de: number; antes: { lugar: number; de: number } | null; melhorQueUE: boolean | null }
