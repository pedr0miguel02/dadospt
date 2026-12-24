/** O que cada hospital fez, para a ficha (app/dados/hospitais.json). */
export type MedidaHospital = "urgencias" | "consultas" | "cirurgias" | "partos" | "trabalhadores" | "espera" | "divida";
export interface FichaHospital { n: string; m: Partial<Record<MedidaHospital, [string, number][]>> }
