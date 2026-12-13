/** O tempo medido nas estações do IPMA (data/meteorologia/observacoes.json). Sem módulos do servidor. */

export type Grandeza = "temperatura" | "vento" | "humidade" | "chuva";

export interface EstacaoMeteo { nome: string; lat: number; lon: number; regiao: "continente" | "acores" | "madeira" }

export interface DadosObservacoes {
  /** As horas (UTC) de cada observação, da mais antiga para a mais recente. */
  horas: string[];
  estacoes: Record<string, EstacaoMeteo>;
  /** Por grandeza e estação, um valor por hora (null sem medição). `rumo`: de onde vem o vento (1 ou 9 norte, 2 nordeste… 8 noroeste, 0 sem rumo). */
  valores: Record<Grandeza | "rumo", Record<string, (number | null)[]>>;
  fonte: string;
  url: string;
  atualizado: string;
  lido: string;
}
