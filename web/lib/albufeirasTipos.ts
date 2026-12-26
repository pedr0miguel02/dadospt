/** Os dados do boletim semanal de albufeiras (APA), partilhados entre o servidor e o navegador. */

export interface BaciaBoletim {
  /** Percentagem armazenada; null quando a bacia não teve dados nessa semana. */
  atual: number | null;
  /** Média de armazenamento do mesmo mês desde 1990/91. */
  media: number;
}

export interface Boletim {
  data: string;
  volume_hm3: number;
  capacidade_hm3: number;
  percentagem: number;
  variacao_hm3: number | null;
  variacao_pct: number | null;
  classes: Record<string, number> | null;
  albufeiras_com_dados: number | null;
  albufeiras_monitorizadas: number | null;
  bacias: Record<string, BaciaBoletim>;
  url: string;
}

export interface DadosAlbufeiras {
  fonte: string;
  pagina: string;
  bacias: { id: string; nome: string }[];
  boletins: Boletim[];
  atualizado: string;
  lido: string;
}

export const CLASSES_ALBUFEIRAS = ["0-20", "21-40", "41-50", "51-60", "61-80", "81-100"] as const;

/** O ano hidrológico começa a 1 de outubro: "2026-12-07" → 2026 (o de 2026/27). */
export function anoHidrologico(data: string): number {
  const a = Number(data.slice(0, 4));
  return Number(data.slice(5, 7)) >= 10 ? a : a - 1;
}

/** Dias desde 1 de outubro do ano hidrológico. */
export function diaHidrologico(data: string): number {
  const ano = anoHidrologico(data);
  return Math.round((Date.parse(`${data}T12:00:00Z`) - Date.parse(`${ano}-10-01T12:00:00Z`)) / 86_400_000);
}

const CURTOS: Record<string, string> = { cavado: "Cávado", oeste: "Oeste", alentejo: "Alentejo", barlavento: "Barlavento", sotavento: "Sotavento" };
/** O nome curto da bacia, como no mapa do boletim, para debaixo dos tubos. */
export const nomeCurtoBacia = (b: { id: string; nome: string }) => CURTOS[b.id] ?? b.nome;
