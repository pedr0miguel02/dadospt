export interface Titulo { n: string; t: "concessao" | "experimental" | "prospecao"; pedido: boolean; s: string[]; q: string | null; a: number | null; g: [number, number][][] }
/** Longitude, latitude, rocha, uso (0 ornamental, 1 industrial, 2 os dois), situação, nome, titular, concelho. */
export type Pedreira = [number, number, number, number, string, string, string | null, string | null];
/** Longitude, latitude, nome, estado da recuperação, minério, substância, hectares, concelho. */
export type MinaAntiga = [number, number, string, string, string, string | null, number | null, string | null];
/** Longitude, latitude, nome, temperatura, composição, uso, situação. */
export type Agua = [number, number, string, number | null, string, string, string];
export interface DadosMinas { titulos: Titulo[]; rochas: string[]; pedreiras: Pedreira[]; antigas: MinaAntiga[]; aguas: Agua[]; uranio: [number, number, string, string | null][] }

export type TipoCentral = "eolica" | "solar" | "hidrica" | "cogeracao" | "termica";
export interface Central { n: string; t: TipoCentral; q: string | null; l: string | null; sub: string | null; lic: number | null; exp: number | null; mw: number | null; ha: number | null; funciona: boolean }
/** Longitude, latitude, central, ano, e nos aerogeradores o raio das pás (m) e a potência (kW). */
export type PontoCentral = [number, number, number, number | null, (number | null)?, (number | null)?];
export interface DadosCentrais { centrais: Central[]; pontos: PontoCentral[] }
export const TIPOS_CENTRAL: Record<TipoCentral, { nome: string; um: string; cor: string }> = {
  eolica: { nome: "Aerogeradores", um: "Parque eólico", cor: "var(--geo-vento)" },
  solar: { nome: "Centrais solares", um: "Central solar", cor: "var(--geo-sol)" },
  hidrica: { nome: "Barragens e mini-hídricas", um: "Central hídrica", cor: "var(--geo-agua)" },
  cogeracao: { nome: "Cogeração", um: "Cogeração", cor: "var(--geo-calor)" },
  termica: { nome: "Biomassa e biogás", um: "Central a biomassa ou biogás", cor: "var(--geo-verde)" },
};

/** Os elementos na posição que têm na tabela periódica: símbolo, coluna e linha. */
export const ELEMENTOS: Record<string, [string, number, number]> = {
  Lítio: ["Li", 1, 1], Berílio: ["Be", 2, 1], Enxofre: ["S", 16, 2], Escândio: ["Sc", 3, 3], Titânio: ["Ti", 4, 3], Manganês: ["Mn", 7, 3], Ferro: ["Fe", 8, 3], Cobalto: ["Co", 9, 3], Cobre: ["Cu", 11, 3], Zinco: ["Zn", 12, 3], Arsénio: ["As", 15, 3],
  Rubídio: ["Rb", 1, 4], Nióbio: ["Nb", 5, 4], Molibdénio: ["Mo", 6, 4], Prata: ["Ag", 11, 4], Estanho: ["Sn", 14, 4], Antimónio: ["Sb", 15, 4], Césio: ["Cs", 1, 5], Bário: ["Ba", 2, 5], "Terras raras": ["TR", 3, 5], Tântalo: ["Ta", 5, 5], Tungsténio: ["W", 6, 5], Ouro: ["Au", 11, 5], Chumbo: ["Pb", 14, 5],
};
