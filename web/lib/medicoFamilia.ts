/** Utentes com e sem médico de família: os tipos de data/temas/medico-familia.json. Sem módulos do servidor. */

/** Até junho de 2026: [inscritos, com médico, sem médico, sem médico por opção]. */
export type Antes = [number, number, number, number];
/** Desde julho de 2026: [inscritos, com médico, sem médico, sem médico por opção, sem direito a médico de família]. */
export type Depois = [number, number, number, number, number];
export interface UnidadeMF { n: string; r: string; lon: number; lat: number; a: (Antes | null)[]; pt: Depois[]; es: Depois[] }
export interface DadosMF { lido: string; url: string; antes: { meses: string[]; v: Antes[] }; mesesUls: string[]; depois: { meses: string[]; pt: Depois[]; es: Depois[] }; uls: UnidadeMF[] }

export type Nacao = "todas" | "pt" | "es";
export const CONTINENTE = "Portugal continental";
export const juntar = (u: { pt: Depois[]; es: Depois[] }, i: number, q: Nacao): Depois => (q === "todas" ? (u.pt[i].map((v, j) => v + u.es[i][j]) as Depois) : u[q][i]);
/** A taxa que o SNS publica: sem médico, entre os que têm direito a médico e não o recusaram. */
export const semMedico = (d: Depois | Antes) => (d[2] / (d[1] + d[2])) * 100;
const DE: Record<string, string> = { "Alentejo Central": "do", Algarve: "do", "Alto Alentejo": "do", "Alto Ave": "do", "Alto Minho": "do", "Arco Ribeirinho": "do", Arrábida: "da", "Baixo Alentejo": "do", "Baixo Mondego": "do", "Cova da Beira": "da", "Estuário do Tejo": "do", Guarda: "da", Lezíria: "da", "Litoral Alentejano": "do", "Médio Ave": "do", "Médio Tejo": "do", Nordeste: "do", Oeste: "do", "Póvoa de Varzim e Vila do Conde": "da", "Região de Aveiro": "da", "Região de Leiria": "da", "Tâmega e Sousa": "do" };
export const nomeMF = (n: string) => (n === CONTINENTE ? n : `ULS ${DE[n] ?? "de"} ${n}`);
/** «Na ULS do Oeste», «em Portugal continental». */
export const emMF = (n: string) => (n === CONTINENTE ? `em ${n}` : `na ${nomeMF(n)}`);
