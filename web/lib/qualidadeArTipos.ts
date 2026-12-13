/** A qualidade do ar nas estações da APA (data/meteorologia/qualidade-ar.json). Sem módulos do servidor. */

export type Poluente = "NO2" | "PM10" | "PM2.5" | "O3";

export interface Estacao { nome: string; lat: number; lon: number; rede: string }

export interface DadosAr {
  /** As horas (UTC) de início de cada média horária, da mais antiga para a mais recente. */
  horas: string[];
  estacoes: Record<string, Estacao>;
  /** Por poluente e estação, um valor (µg/m³) por hora, ou null sem medição válida. */
  valores: Record<Poluente, Record<string, (number | null)[]>>;
  fonte: string;
  paginas: { medicoes: string; estacoes: string };
  licenca: string;
  atualizado: string;
  lido: string;
}

/** Por ordem de apresentação. `limite`: o valor-limite ou limiar legal para médias horárias (Decreto-Lei n.º 102/2010). */
export const POLUENTES: { id: Poluente; nome: string; formula: string; limite: number | null; limiteNome: string | null }[] = [
  { id: "NO2", nome: "Dióxido de azoto", formula: "NO₂", limite: 200, limiteNome: "valor-limite horário" },
  { id: "PM10", nome: "Partículas PM10", formula: "PM10", limite: null, limiteNome: null },
  { id: "PM2.5", nome: "Partículas PM2,5", formula: "PM2,5", limite: null, limiteNome: null },
  { id: "O3", nome: "Ozono", formula: "O₃", limite: 180, limiteNome: "limiar de informação ao público" },
];

/** "Rede de Qualidade do Ar de Lisboa e Vale do Tejo" → "Lisboa e Vale do Tejo". */
export const nomeRede = (rede: string) => rede.replace(/^Rede de Qualidade do Ar (do |da |de |dos |das )?/i, "").trim() || rede;

/** As redes de norte a sul (a ordem do mapa). */
export const ORDEM_REDES = ["Norte", "Centro", "Lisboa e Vale do Tejo", "Alentejo", "Algarve", "Açores", "Madeira"];
