/** Tipos e grupos da máquina do tempo (sem módulos do servidor, para os componentes do navegador). */

export interface IndicadorMaquina {
  id: string;
  nome: string;
  grupo: string;
  sufixo: string;
  casas: number;
  href: string | null;
  /** Que valor de cada ano se mostra ("dezembro", "4.º trimestre", "soma dos 12 meses"); vazio nas séries anuais. */
  qual: string;
  valores: Record<number, number>;
  agora: { v: number; quando: string };
  min: number;
  max: number;
  /** Para o lado em que um valor maior é melhor (1), pior (-1) ou nenhum (0). */
  sentido: 1 | -1 | 0;
}

/** O mesmo, em linha: um valor por ano a partir de `de` (null onde falta). */
export interface SerieMaquina { id: string; n: string; g: string; s: string; c: number; h: string | null; q: string; de: number; v: (number | null)[]; b: 1 | -1 | 0; f: string }

export const GRUPOS_MAQUINA: { id: string; nome: string }[] = [
  { id: "pessoas", nome: "População" }, { id: "familia", nome: "Casamento e família" }, { id: "saude", nome: "Saúde" }, { id: "escola", nome: "Escola" },
  { id: "trabalho", nome: "Trabalho e rendimento" }, { id: "precos", nome: "Preços e juros" }, { id: "economia", nome: "Economia" }, { id: "estado", nome: "O Estado" },
  { id: "justica", nome: "Justiça" }, { id: "casa", nome: "Estradas, telefones e internet" }, { id: "energia", nome: "Energia e ambiente" }, { id: "campo", nome: "Agricultura e pescas" }, { id: "cultura", nome: "Cultura" },
];

export interface GovernoAno { pm: string; nome: string; partidos: { sigla: string; cor: string }[]; de: string; ate: string | null }
export interface EleicaoAno { titulo: string; data: string; href: string; primeiros: { nome: string; pct: number; cor: string }[] }
export interface Piramides { anos: number[]; grupos: string[]; h: number[][]; m: number[][] }
export interface PoliticaAno { governos: GovernoAno[]; presidentes: string[]; eleicoes: EleicaoAno[] }
export interface DadosMaquina {
  primeiro: number; ultimo: number;
  series: SerieMaquina[];
  piramides: Piramides;
  politica: Record<number, PoliticaAno>;
  /** Inflação média de cada ano, em percentagem (INE), para o valor do dinheiro. */
  inflacao: Record<number, number>;
  fontes: string[];
}
