/** Os internamentos nos hospitais do SNS (data/temas/internamentos.json, ver pipeline/internamentos.py). Sem módulos do servidor. */

/** [internamentos, dias de internamento, óbitos, episódios de ambulatório] */
export type Valores = [number, number, number, number];
export interface DadosInternamentos {
  ultimoMes: string; fonte: string; url: string; atualizado: string;
  anos: string[]; capitulos: [number, string][]; idades: string[];
  /** ano → sexo (F, M e I, sem indicação) → idade → motivo */
  cubo: Record<string, Record<string, Valores[][]>>;
  /** motivo → internamentos de cada mês, de janeiro do primeiro ano a dezembro do último */
  meses: number[][];
  hospitais: [string, string][];
  /** ano → hospital → motivo → [internamentos, ambulatórios] */
  porHospital: Record<string, [number, number][][]>;
}
export type Quem = "T" | "F" | "M";
export const NOMES_IDADE = ["Menos de 1 ano", "1 a 4", "5 a 14", "15 a 24", "25 a 44", "45 a 64", "65 ou mais"];
export const MEDIDAS = [{ i: 0, titulo: "Internamentos", curto: "Internamentos", unidade: "internamentos" }, { i: 1, titulo: "Dias de internamento", curto: "Dias", unidade: "dias de internamento" }, { i: 2, titulo: "Óbitos no internamento", curto: "Óbitos", unidade: "óbitos" }] as const;

/** O nome corrente e a cor de cada capítulo da classificação internacional de doenças. */
export const MOTIVO: Record<number, { nome: string; cor: string }> = {
  1: { nome: "Doenças infeciosas", cor: "var(--s-castanho)" },
  2: { nome: "Tumores", cor: "var(--cat-1)" },
  3: { nome: "Sangue e imunidade", cor: "#a3324a" },
  4: { nome: "Diabetes, nutrição e metabolismo", cor: "var(--cat-5)" },
  5: { nome: "Saúde mental", cor: "var(--cat-6)" },
  6: { nome: "Sistema nervoso", cor: "var(--s-el)" },
  7: { nome: "Olhos", cor: "#5aa9d6" },
  8: { nome: "Ouvidos", cor: "#9a8fc9" },
  9: { nome: "Coração e circulação", cor: "var(--cat-3)" },
  10: { nome: "Aparelho respiratório", cor: "var(--cat-4)" },
  11: { nome: "Aparelho digestivo", cor: "var(--cat-2)" },
  12: { nome: "Pele", cor: "#d99a7a" },
  13: { nome: "Ossos, músculos e articulações", cor: "#6f8794" },
  14: { nome: "Rins, vias urinárias e genitais", cor: "var(--s-oliva)" },
  15: { nome: "Gravidez e parto", cor: "var(--int-rosa)" },
  16: { nome: "Período perinatal", cor: "#c98fb4" },
  17: { nome: "Malformações congénitas", cor: "#b59bbf" },
  18: { nome: "Sintomas sem diagnóstico", cor: "var(--cat-0)" },
  19: { nome: "Lesões e envenenamentos", cor: "var(--int-laranja)" },
  21: { nome: "Nascimentos e outros contactos", cor: "#4fb3a5" },
  22: { nome: "Códigos especiais (covid-19)", cor: "var(--tinta-3)" },
};
export const MESES_CURTOS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
export const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const diasDoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();

/** A soma de cada motivo para quem se escolheu. Os episódios sem sexo indicado só contam no total. */
export function somar(d: DadosInternamentos, ano: string, quem: Quem, idade: number | null): Valores[] {
  const out = d.capitulos.map(() => [0, 0, 0, 0] as Valores);
  for (const [sexo, porIdade] of Object.entries(d.cubo[ano])) {
    if (quem !== "T" && sexo !== quem) continue;
    porIdade.forEach((l, i) => { if (idade === null || idade === i) l.forEach((v, k) => { for (let m = 0; m < 4; m++) out[k][m] += v[m]; }); });
  }
  return out;
}
/** Internamentos por dia em cada mês do ano: o total do mês a dividir pelos dias do mês. */
export const porDia = (d: DadosInternamentos, motivo: number, ano: string): number[] => { const j = d.anos.indexOf(ano) * 12; return Array.from({ length: 12 }, (_, m) => d.meses[motivo][j + m] / diasDoMes(Number(ano), m)); };

export const nomeHospital = (n: string) => n.replace(/, E\.P\.E\.$/, "").replace(/^Unidade Local de Saúde/, "ULS").replace(/^Instituto Português Oncologia\s+F\. Gentil - /, "IPO de ").replace("IPO de Porto", "IPO do Porto").replace(/ \/ /g, "/").replace("Hospital de Cascais Dr. José de Almeida", "Hospital de Cascais");
