/** A qualidade do ar nas estações da APA (data/meteorologia/qualidade-ar.json). Sem módulos do servidor. */

export type Poluente = "NO2" | "PM10" | "PM2.5" | "O3";

export interface Estacao { nome: string; lat: number; lon: number; rede: string }

export interface DadosAr {
  /** As horas (UTC) de início de cada média horária, da mais antiga para a mais recente. */
  horas: string[];
  estacoes: Record<string, Estacao>;
  /** Por poluente e estação, um valor (µg/m³) por hora, ou null sem medição válida. */
  valores: Record<Poluente, Record<string, (number | null)[]>>;
  /** O ano até ao último dia completo, por poluente e estação (só estações com 75 % das horas). */
  ano?: { ano: number; ate: string; contas: Record<Poluente, Record<string, Record<string, number>>> };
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

/** O que a lei limita, por regra: o valor de hoje e o de 2030. Hoje: Decreto-Lei n.º 102/2010; 2030: Diretiva (UE) 2024/2881, anexo I. */
export interface Regra {
  id: string; pol: Poluente; nome: string; unidade: "µg/m³" | "dias" | "horas" | "vezes";
  hoje: { campo: string; limite: number; texto: string } | null;
  em2030: { campo: string; limite: number; texto: string };
}
export const REGRAS: Regra[] = [
  { id: "no2-media", pol: "NO2", nome: "Dióxido de azoto, média do ano", unidade: "µg/m³",
    hoje: { campo: "media", limite: 40, texto: "Até 40 µg/m³" }, em2030: { campo: "media", limite: 20, texto: "Até 20 µg/m³" } },
  { id: "no2-horas", pol: "NO2", nome: "Dióxido de azoto, horas acima de 200 µg/m³", unidade: "horas",
    hoje: { campo: "h200", limite: 18, texto: "Até 18 horas por ano" }, em2030: { campo: "h200", limite: 3, texto: "Até 3 horas por ano" } },
  { id: "pm10-media", pol: "PM10", nome: "Partículas PM10, média do ano", unidade: "µg/m³",
    hoje: { campo: "media", limite: 40, texto: "Até 40 µg/m³" }, em2030: { campo: "media", limite: 20, texto: "Até 20 µg/m³" } },
  { id: "pm10-dias", pol: "PM10", nome: "Partículas PM10, dias acima do limite", unidade: "dias",
    hoje: { campo: "d50", limite: 35, texto: "Até 35 dias por ano acima de 50 µg/m³" }, em2030: { campo: "d45", limite: 18, texto: "Até 18 dias por ano acima de 45 µg/m³" } },
  { id: "pm25-media", pol: "PM2.5", nome: "Partículas PM2,5, média do ano", unidade: "µg/m³",
    hoje: { campo: "media", limite: 25, texto: "Até 25 µg/m³" }, em2030: { campo: "media", limite: 10, texto: "Até 10 µg/m³" } },
  { id: "pm25-dias", pol: "PM2.5", nome: "Partículas PM2,5, dias acima do limite", unidade: "dias",
    hoje: null, em2030: { campo: "d25", limite: 18, texto: "Até 18 dias por ano acima de 25 µg/m³" } },
  { id: "o3-dias", pol: "O3", nome: "Ozono, dias acima de 120 µg/m³", unidade: "dias",
    hoje: { campo: "d120", limite: 25, texto: "Até 25 dias por ano, em média de três anos" }, em2030: { campo: "d120", limite: 18, texto: "Até 18 dias por ano, em média de três anos" } },
];

/** "Rede de Qualidade do Ar de Lisboa e Vale do Tejo" → "Lisboa e Vale do Tejo". */
export const nomeRede = (rede: string) => rede.replace(/^Rede de Qualidade do Ar (do |da |de |dos |das )?/i, "").trim() || rede;

/** As redes de norte a sul (a ordem do mapa). */
export const ORDEM_REDES = ["Norte", "Centro", "Lisboa e Vale do Tejo", "Alentejo", "Algarve", "Açores", "Madeira"];
