/** Os tipos da página do PISA. Sem leitura de ficheiros: serve ao servidor e ao navegador. */
export type Disciplina = "leitura" | "matematica" | "ciencias";
export const DISCIPLINAS: Record<Disciplina, { nome: string; a: string }> = { leitura: { nome: "Leitura", a: "em leitura" }, matematica: { nome: "Matemática", a: "em matemática" }, ciencias: { nome: "Ciências", a: "em ciências" } };
export interface Notas {
  /** País → nota média em cada edição (null: não entrou). */
  media: Record<string, (number | null)[]>;
  erro: Record<string, number | null>;
  /** País → em cada edição, quantos em cem ficam abaixo do nível 2 e quantos chegam ao 5 ou ao 6. */
  extremos: Record<string, ([number, number] | null)[]>;
  raparigas: (number | null)[]; rapazes: (number | null)[];
  /** Portugal, em cada edição: a nota média de cada quarto dos alunos, do que tem menos recursos em casa ao que tem mais. */
  origem: (number[] | null)[];
}
export interface DadosPisa { ciclos: number[]; ocde: string[]; nomes: Record<string, string>; reserva: string[]; notas: Record<Disciplina, Notas> }
export const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" });
/** Um tremor sempre igual para o mesmo ponto: os traços parecem feitos à mão e não mudam de uma visita para a outra. */
export const tremor = (i: number, j = 0) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return (x - Math.floor(x) - 0.5) * 2; };
