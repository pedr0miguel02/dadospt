/** Casamentos e divórcios: tipos e nomes (servem no navegador). */
export interface DadosCasamentos {
  atualizado: string; fonte: string; ano: number; anoDivorcios: number;
  meses: Record<string, (number | null)[]>;
  idade: { anos: number[]; primeiro: { h: (number | null)[]; m: (number | null)[] }; qualquer: { h: (number | null)[]; m: (number | null)[] }; divorcio: [number, number] };
  idades: { nomes: string[]; h: number[]; m: number[] };
  mesmoSexo: { anos: number[]; h: number[]; m: number[]; total: number[] };
  forma: { anos: number[]; civil: number[]; catolica: number[]; outra: number[] };
  /** Percentagem de católicos entre os casais que ficaram a viver em Portugal (a base dos valores por concelho). */
  catolicosResidentes: number;
  regime: { adquiridos: number; geral: number; separacao: number; outra: number };
  antes: Record<"h" | "m", { solteiro: number; viuvo: number; divorciado: number }>;
  duracao: number[]; fim: { anos: number[]; morte: number[]; divorcio: number[] }; divorcios: { anos: number[]; total: number[] };
  concelhos: Record<string, [number | null, number | null, number | null, number | null]>;
}
/** Quantos anos dura cada classe da duração do casamento, e o nome. A última não tem limite. */
export const DURACOES: [string, number, number][] = [["menos de 1 ano", 0, 1], ...Array.from({ length: 9 }, (_, i) => [i ? `${i + 1} anos` : "1 ano", i + 1, i + 2] as [string, number, number]), ["10 a 14 anos", 10, 15], ["15 a 19 anos", 15, 20], ["20 a 24 anos", 20, 25], ["25 a 29 anos", 25, 30], ["30 ou mais anos", 30, 40]];
