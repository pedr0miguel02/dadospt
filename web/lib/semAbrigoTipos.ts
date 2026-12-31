/** O inquérito anual da ENIPSSA (data/temas/sem-abrigo.json, gravado por pipeline/pipeline/sem_abrigo.py). Sem módulos do servidor. */
export type RegiaoSemAbrigo = "norte" | "centro" | "aml" | "alentejo" | "algarve";
export interface AnoSemAbrigo {
  ano: number;
  total: number;
  semTeto: number;
  semCasa: number;
  /** Concelhos com resposta e, desses, os que a ENIPSSA contou. */
  respostas: number;
  contadas: number;
  nota: string | null;
  /** Variação nos concelhos com resposta neste ano e no anterior, publicada pela ENIPSSA: total, sem teto e sem casa, em percentagem. */
  variacao: [number, number, number] | null;
  /** Pessoas que passaram a ter habitação permanente durante o ano. */
  saidas: number | null;
  porMil: Partial<Record<RegiaoSemAbrigo | "continente", number>> | null;
  /** Total, sem teto e sem casa em cada região (NUTS II de 2013). */
  regioes: Record<RegiaoSemAbrigo, [number, number, number]>;
  /** O dia em que o relatório foi posto no site da ENIPSSA. */
  publicado: string | null;
  url: string;
}
export interface DadosSemAbrigo { concelhos: number; anos: AnoSemAbrigo[] }
export const REGIOES_SEM_ABRIGO: [RegiaoSemAbrigo, string][] = [["norte", "Norte"], ["centro", "Centro"], ["aml", "Área Metropolitana de Lisboa"], ["alentejo", "Alentejo"], ["algarve", "Algarve"]];
/** Cada concelho em cada ano: total, sem teto e sem casa. −1 é um número que a ENIPSSA não divulga por ser pequeno; −2, um concelho sem valor. */
export interface ConcelhosSemAbrigo { /** O ficheiro Excel da ENIPSSA de cada ano. */ ficheiros: Record<string, string>; anos: number[]; concelhos: Record<string, [number, number, number][]> }
