export interface Parcela { nome: string; valor: number }
export interface ResumoAno { ano: string; total: number; n: number; garantias: number; beneficiarios: number; tipos: Record<string, number> }
export interface AnoApoios {
  ano: string; total: number; n: number; coletivas: number; concentracao: number[]; natureza: Record<string, number>;
  dadores: { nome: string; valor: number; n: number; tipo: string; recebe: Parcela[] }[];
  recebe: { nome: string; valor: number; n: number; de: Parcela[] }[];
  maiores: { nome: string; valor: number; de: string; data: string; para: string }[];
}
/** Nome, euros, quantos (apoios ou impostos) e o índice, em `de`, de quem mais deu ou do imposto maior. */
export type LinhaLista = [string, number, number, number];
export interface ListaDinheiro { ano: string; minimo: number; de: string[]; linhas: LinhaLista[] }
export interface DadosBeneficios {
  ano: string; url: string; pagina: string; nomes: Record<string, string>; n: number; total: number; atualizado: string;
  impostos: Record<string, [number, number]>;
  maiores: Parcela[];
  concentracao: number[];
  beneficios: { sigla: string; total: number; itens: [string, number, string][] }[];
}
