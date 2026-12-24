/** Tipos do desemprego registado por concelho (sem módulos do servidor). */

export type Parte = "sexo" | "duracao" | "procura" | "idade" | "escolaridade" | "novos" | "colocacoes" | "motivos";

export interface DetalheDesemprego {
  total: number;
  /** Os que se inscreveram ao longo do mês. */
  novos: number;
  colocacoes: number;
  partes: Record<Parte, number[]>;
}

export interface VariacaoConcelho { codigo: string; agora: number; antes: number }

export interface DadosDesemprego {
  /** O último mês com os dados por concelho ("2026-10"). */
  mes: string;
  rotulos: Record<Parte, string[]>;
  continente: DetalheDesemprego;
  detalhe: Record<string, DetalheDesemprego>;
  /** O total do país e das partes no último mês. */
  pais: { portugal: number; continente: number; acores: number; madeira: number };
  /** O total do continente mês a mês (soma dos concelhos). */
  serieContinente: [string, number][];
  /** O total de cada concelho no último mês e no mesmo mês do ano anterior. */
  variacoes: VariacaoConcelho[];
  concelhos: { codigo: string; nome: string; distrito: string }[];
  distritos: { codigo: string; nome: string }[];
  fonte: string;
  url: string;
}
