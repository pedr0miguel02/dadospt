/** Os tribunais judiciais (lib/tribunais.ts; pipeline/tribunais.py). */
export type TipoProcesso = "civeis" | "penais" | "tutelares" | "laborais" | "laboraisPenais" | "militares";
export interface Movimento { entrados: (number | null)[]; findos: (number | null)[]; pendentes: (number | null)[] }
export interface DadosTribunais {
  fonte: string; url: string; atualizado: string; anos: number[];
  movimento: Record<TipoProcesso, Movimento>;
  duracao: Record<"declarativas" | "executivas" | "acidentes" | "contrato", (number | null)[]>;
  tribunais: (number | null)[];
  /** Por ano: homens e mulheres. «Sup»: nos tribunais superiores. */
  pessoal: Record<string, Partial<Record<"juizes" | "juizesSup" | "mp" | "mpSup" | "oficiais" | "oficiaisSup", [number, number]>>>;
  /** Código da comarca («11N») → nome; «PT» é o país. */
  comarcas: Record<string, string>;
  /** Por ano e comarca: cíveis, penais, tutelares e laborais. */
  duracaoComarca: Record<string, Record<string, (number | null)[]>>; resolucaoComarca: Record<string, Record<string, (number | null)[]>>;
}
export const REFORMA = 2014;
// Lei n.º 62/2013 e Decreto-Lei n.º 49/2014: as comarcas são os distritos e as regiões autónomas, menos nestes concelhos
const NORTE = ["1101", "1102", "1103", "1104", "1107", "1108", "1112", "1113", "1114", "1116"], OESTE = ["1105", "1109", "1110", "1111", "1115"], SUL = ["1502", "1503", "1504", "1506", "1507", "1510"], ESTE = ["1301", "1302", "1303", "1305", "1307", "1309", "1310", "1311"];
export function comarcaDoConcelho(c: string): string {
  if (NORTE.includes(c)) return "11N"; if (OESTE.includes(c)) return "11O"; if (SUL.includes(c)) return "11"; if (ESTE.includes(c)) return "13E";
  return c.startsWith("3") ? "3" : c.startsWith("4") ? "2" : c.slice(0, 2);
}
