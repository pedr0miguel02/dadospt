/** [NIF, nome, tem ficha em «Contratos à lupa» (1 como entidade, 2 como empresa, 3 nas duas)] */
export type NomeRecente = [string | null, string, number];
/** [número no BASE, publicação, celebração, entidade, empresa (-1 pessoa singular, -2 vários, -3 de outro país), valor, procedimento, objeto, concelhos, CPV] */
export type ContratoRecente = [string, string, string, number, number, number, string, string, string[], string];
