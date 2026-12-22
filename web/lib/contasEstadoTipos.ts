export type GrupoReceita = "contribuicoes" | "consumo" | "rendimento" | "resto";
/** e: milhões de euros; p: percentagem do PIB. Um valor por ano. */
export interface Serie2 { e: number[]; p: number[] }
export interface OrigemReceita extends Serie2 { id: string; nome: string; curto: string; grupo: GrupoReceita; explica: string }
export interface FuncaoDespesa extends Serie2 { id: string; nome: string; explica: string; partes: { id: string; nome: string; e: (number | null)[]; p: (number | null)[] }[] }
export interface DadosContas {
  anos: string[];
  origens: OrigemReceita[];
  funcoes: FuncaoDespesa[];
  receita: Serie2; despesa: Serie2; saldo: Serie2;
  carga: (number | null)[];
  paises: { ano: string; valores: Record<string, Record<string, number>> };
  urls: Record<string, string>;
  atualizado: string;
}
