/** Os contratos das câmaras em cada ano, sem ficheiros: serve no navegador. */
export interface LinhaMunicipio { nome: string; slug: string | null; zona: string; n: number; valor: number; ajuste: number }
export interface AnoCamaras { ano: number; camaras: number; n: number; valor: number; ajusteN: number; ajusteValor: number; /** O valor de todos os contratos do país nesse ano. */ pais: number; ate?: string }
