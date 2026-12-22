/** O que a página Portugal no mundo partilha entre o servidor e o navegador (sem ler ficheiros). */

export type Polaridade = "mais_melhor" | "menos_melhor" | "neutra";
export interface IndicadorMundo {
  id: string;
  nome: string;
  tema: "economia" | "pessoas" | "estado" | "ambiente";
  unidade: string;
  casas: number;
  polaridade: Polaridade;
  escala: "lin" | "log";
  descricao: string;
  url: string;
  /** {país ISO 2: [ano, valor]}, o valor mais recente; "EU" é a União Europeia e "1W" o mundo. */
  ultimos: Record<string, [string, number]>;
}
export interface DadosMundo {
  /** {país ISO 2: {r: região do Banco Mundial, i: grupo de rendimento}} */
  paises: Record<string, { r: string; i: string }>;
  indicadores: IndicadorMundo[];
  fonte: string;
  licenca: string;
  url: string;
  atualizado: string;
}

/** Os países de língua portuguesa (membros da CPLP). */
export const CPLP = ["PT", "AO", "BR", "CV", "GW", "GQ", "MZ", "ST", "TL"];
export const TEMAS_MUNDO: { id: IndicadorMundo["tema"]; nome: string }[] = [
  { id: "economia", nome: "Economia e trabalho" },
  { id: "pessoas", nome: "Pessoas" },
  { id: "estado", nome: "Estado e saúde" },
  { id: "ambiente", nome: "Energia, ambiente e território" },
];

/** O indicador como a página o usa: os países com valor até quatro anos antes do de Portugal. */
export interface IndicadorLeve extends Omit<IndicadorMundo, "ultimos"> {
  /** O ano do valor de Portugal. */
  ano: string;
  /** [país, valor, ano], só países (sem as referências). */
  pontos: [string, number, string][];
  ue: [number, string] | null;
  mundo: [number, string] | null;
  /** Uma nota sobre o valor de Portugal noutra fonte oficial (ex.: a população do INE). */
  notaPt?: { fonte: string; valor: string; quando: string; explicacao: string; href: string };
}
