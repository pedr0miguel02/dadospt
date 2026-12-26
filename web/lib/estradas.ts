/** Os acidentes na estrada: os tipos de data/temas/estradas.json e o que é comum às secções. Sem módulos do servidor. */
export interface Dim { n: string[]; v: Record<string, { V?: (number | null)[]; M?: (number | null)[]; FG?: (number | null)[] }> }
export interface PontoNegro { a: number; v: string; t: string; ac: number; m: number; g: number; l: number; c: string; r: number[]; lat: number; lon: number }
export interface DadosEstradas {
  lido: string; anos: number[]; /** Acidentes, vítimas, mortos, feridos graves e feridos leves de cada ano. */ pais: number[][];
  dims: Record<"mes" | "dia" | "hora" | "atm" | "lum" | "loc" | "via" | "nat" | "cat" | "ute" | "sexo" | "idade", Dim>;
  /** Por concelho: acidentes, vítimas e mortos de cada ano; `null` é segredo estatístico. */ concelhos: Record<string, (number | null)[][]>;
  anosPontos: number[]; pontos: PontoNegro[];
  /** Cada dia: [data, acidentes, mortos, feridos graves, feridos leves]. */ diario: { lido: string; ate: string; dias: [string, number, number, number, number][]; acumulado: Record<"Ac" | "VM" | "FG" | "FL", number[]> };
  europa: { anos: number[]; v: Record<string, (number | null)[]> };
}
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;
/** As maneiras de arrumar as pessoas que morreram, com nomes curtos e pela ordem em que aparecem. */
export const GRUPOS: { k: "cat" | "idade" | "via" | "nat"; n: string; curto: string; nomes: string[] }[] = [
  { k: "cat", n: "Tipo de utente", curto: "Veículo", nomes: ["A pé", "Automóvel ligeiro", "Veículo pesado", "Ciclomotor", "Motociclo", "Bicicleta ou trotinete", "Outros"] },
  { k: "idade", n: "Idade", curto: "Idade", nomes: ["Até 14 anos", "15 a 19", "20 a 24", "25 a 34", "35 a 44", "45 a 54", "55 a 64", "65 a 74", "75 ou mais", "Sem informação"] },
  { k: "via", n: "Tipo de estrada", curto: "Estrada", nomes: ["Autoestrada", "Rua", "Estrada municipal", "Estrada nacional", "Outras vias"] },
  { k: "nat", n: "O que aconteceu", curto: "Acidente", nomes: ["Atropelamento", "Colisão", "Despiste"] },
];
/** Que sinal leva cada estrada: autoestrada, itinerário (IP e IC) ou estrada nacional. */
export const sinal = (v: string): "a" | "i" | "n" => (/^A\d/.test(v) ? "a" : /^I[PC]\d/.test(v) ? "i" : "n");
export const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
export const dataLonga = (q: string) => new Date(`${q}T00:00:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "long", timeZone: "UTC" });
