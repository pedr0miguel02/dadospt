/** As alterações a contratos (data/contratos/alteracoes*.json, pipeline/contratos_alteracoes.py), sem ficheiros: serve no navegador. */
import type { NomeRecente } from "./recentesTipos";

/** [contrato, publicação, data do ato, entidade, empresa (-1 pessoa singular, -2 várias, -3 de outro país), objeto, preço inicial, preço antes, preço novo,
 *  prazo inicial, prazo novo, n.º de ordem, fundamento, tipo de ato, concelhos, CPV, tipo de contrato, 1 se o preço está por confirmar] */
export type LinhaAlteracao = [string, string, string, number, number, string, number, number, number, number | null, number | null, number, number, number, string[], string, string, number];
export interface PacoteAlteracoes { nomes: NomeRecente[]; linhas: LinhaAlteracao[]; fundamentos: [string, string][]; atos: string[] }
/** [contrato, entidade, empresa, objeto, tipo, celebração, preço inicial, prazo inicial, preço de agora, n.º de alterações, [[data, preço, prazo]…]] */
export type ContratoAlterado = [string, number, number, string, string, string, number, number | null, number, number, [string, number, number | null][]];
export interface ResumoAlteracoes {
  /** Até que dia a lista tem as alterações ao preço, lidas no Portal BASE depois do último ficheiro. */ preco_ate?: string; ate: string; desde: string; atualizado: string; url: string;
  trimestres: [string, number][];
  anos: { ano: number; n: number; contratos: number }[];
  /** [mês, alterações, euros a mais, euros a menos] */
  meses: [string, number, number, number][];
  doze: { n: number; contratos: number; duvida: number; sobe: number; desce: number; igual: number; mais: number; menos: number; acima50: number; comprecos: number };
  /** [alterações, com aumento, euros a mais, euros a menos, só o prazo] */
  grupos: Record<string, [number, number, number, number, number]>;
  /** [quinto da potência de dez do preço inicial, degrau de 5 % da variação, contratos] */
  grelha: [number, number, number][];
  maiores: ContratoAlterado[]; vezes: ContratoAlterado[]; seguidas: ContratoAlterado[];
  /** [entidade, contratos alterados, alterações, euros a mais] */
  entidades: [number, number, number, number][];
  nomes: NomeRecente[];
}
export const MOTIVOS: Record<string, { nome: string; texto: string; cor: number }> = {
  complementares: { nome: "Trabalhos, bens ou serviços complementares", texto: "o que se acrescentou ao que estava contratado", cor: 3 },
  imprevisto: { nome: "Circunstâncias imprevistas", texto: "alteração anormal e imprevisível das circunstâncias", cor: 5 },
  interesse: { nome: "Interesse público", texto: "necessidades novas ou uma nova ponderação das existentes", cor: 1 },
  precos: { nome: "Revisão de preços", texto: "atualização pelos custos, ordinária ou extraordinária", cor: 6 },
  previsto: { nome: "Prevista no próprio contrato", texto: "alteração prevista no contrato inicial", cor: 4 },
  prazo: { nome: "Prorrogação do prazo", texto: "prorrogação do prazo de conclusão", cor: 2 },
  objetiva: { nome: "Modificação objetiva", texto: "mudanças nos bens, nos serviços ou na concessão", cor: 4 },
  menos: { nome: "Trabalhos a menos", texto: "parte do contratado deixou de se fazer", cor: 2 },
  pequena: { nome: "Alteração pequena", texto: "de valor baixo ou que não muda o essencial do contrato", cor: 0 },
  cessao: { nome: "Mudança de empresa ou subcontratação", texto: "outra empresa ficou com o contrato ou com parte dele", cor: 0 },
  equilibrio: { nome: "Equilíbrio financeiro", texto: "compensação para repor as condições do contrato", cor: 0 },
  outros: { nome: "Outros motivos", texto: "motivos não incluídos nos anteriores", cor: 0 },
};
