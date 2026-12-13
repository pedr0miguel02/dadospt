/** Tipos de "Desde o 25 de Abril" (sem módulos do servidor). */
import type { Candidatura } from "./eleicoesCalc";

export interface GovernoD {
  /** Número romano do Governo. */
  n: string;
  tipo: "provisorio" | "constitucional";
  pm: string;
  inicio: string;
  /** Até à posse do seguinte; null no Governo em funções. */
  fim: string | null;
  /** Os partidos com membros no Governo (ids de lib/partidos); vazio nos provisórios e nos de iniciativa presidencial. */
  partidos: string[];
  nota?: string;
}

export interface PresidenteD { nome: string; curto: string; inicio: string; fim: string | null }

export interface EleicaoD { id: string; data: string; constituinte: boolean; cands: Candidatura[] }

export interface DadosDemocracia {
  inicio: string;
  hoje: string;
  governos: GovernoD[];
  presidentes: PresidenteD[];
  eleicoes: EleicaoD[];
}

export const nomeGoverno = (g: GovernoD) => `${g.n} Governo ${g.tipo === "provisorio" ? "Provisório" : "Constitucional"}`;
