/** [NIF, nome, tem ficha em «Contratos à lupa» (1 como entidade, 2 como empresa, 3 nas duas), o concelho, se for uma câmara municipal] */
export type NomeRecente = [nif: string | null, nome: string, ficha: number, camara?: string];
/** [número no BASE, publicação, celebração, entidade, empresa (-1 pessoa singular, -2 vários, -3 de outro país), valor, procedimento, objeto, concelhos, CPV] */
export type ContratoRecente = [string, string, string, number, number, number, string, string, string[], string];

/** Os concelhos de um contrato: os do local de execução e o da câmara que o celebrou (há câmaras que só indicam «Portugal» como local). */
export function concelhosDe(c: ContratoRecente, nomes: NomeRecente[]): string[] {
  const camara = nomes[c[3]]?.[3];
  return camara && !c[8].includes(camara) ? [...c[8], camara] : c[8];
}
export const ehDoConcelho = (c: ContratoRecente, nomes: NomeRecente[], codigo: string) => c[8].includes(codigo) || nomes[c[3]]?.[3] === codigo;
