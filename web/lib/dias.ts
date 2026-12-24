/** Séries com um valor por dia, guardadas como lista desde um dia inicial. Tudo em UTC, para não depender do relógio de quem vê. */
const DIA = 86_400_000;
export const diaDe = (inicio: string, k: number) => new Date(Date.parse(`${inicio}T00:00:00Z`) + k * DIA);
export const isoDe = (inicio: string, k: number) => diaDe(inicio, k).toISOString().slice(0, 10);
export const indiceDe = (inicio: string, iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / DIA);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const extenso = (iso: string, comAno = true) => { const [a, m, d] = iso.split("-").map(Number); return `${d}${d === 1 ? ".º" : ""} de ${MESES[m - 1]}${comAno ? ` de ${a}` : ""}`; };
export const diaSemana = (iso: string) => SEMANA[new Date(`${iso}T00:00:00Z`).getUTCDay()];
export const MESES_EIXO = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

/** Limites das classes pelos próprios valores, arredondados: a última classe são os dias mais extremos. */
export function limites(valores: (number | null)[], cortes = [0.2, 0.5, 0.8, 0.93, 0.985]): number[] {
  const l = valores.filter((v): v is number => v !== null).sort((a, b) => a - b);
  if (l.length < 10) return [];
  const q = cortes.map((c) => l[Math.floor(c * (l.length - 1))]), passo = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, l[l.length - 1]))) - 1) / (l[l.length - 1] < 50 ? 2 : 1);
  return [...new Set(q.map((v) => Math.round(v / passo) * passo))].filter((v) => v > l[0]);
}
/** Em que parte dos dias o valor foi menor, em percentagem. */
export function acimaDe(valores: (number | null)[], v: number): number { const l = valores.filter((x): x is number => x !== null); return (l.filter((x) => x < v).length / Math.max(1, l.length)) * 100; }
