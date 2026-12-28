/** O preço grossista da eletricidade e a produção de cada quarto de hora (REN Data Hub), para o servidor e para o navegador. */
export interface DiaPrecos { dia: string; /** €/MWh em cada quarto de hora, a começar à meia‑noite; faltam os que ainda não estão publicados. */ precos: number[] }
export type FonteMercado = "hidrica" | "eolica" | "solar" | "biomassa" | "outra" | "ondas" | "gas" | "carvao" | "baterias" | "importacao";
export interface DadosMercado { lido: string; fonte: string; url: string; dias: DiaPrecos[]; producao: { dia: string; consumo: number[]; bombagem: number[]; exportacao: number[]; cargaBaterias: number[] } & Record<FonteMercado, number[]>; mensal: { desde: string; valores: (number | null)[] } }
export interface Horarios { desde: string; precos: (number | null)[] }
export interface SolDe { crepusculoInicio: string; nasce: string; poe: string; crepusculoFim: string }

export const FONTES_MERCADO: { id: FonteMercado; nome: string; cor: string; renovavel: boolean }[] = [
  { id: "hidrica", nome: "Hídrica", cor: "var(--elt-agua)", renovavel: true }, { id: "eolica", nome: "Eólica", cor: "var(--elt-vento)", renovavel: true }, { id: "solar", nome: "Solar", cor: "var(--elt-sol)", renovavel: true },
  { id: "biomassa", nome: "Biomassa", cor: "var(--elt-biomassa)", renovavel: true }, { id: "ondas", nome: "Ondas", cor: "var(--elt-geotermia)", renovavel: true }, { id: "gas", nome: "Gás natural", cor: "var(--elt-gas)", renovavel: false },
  { id: "carvao", nome: "Carvão", cor: "var(--elt-carvao)", renovavel: false }, { id: "outra", nome: "Outra térmica", cor: "var(--elt-petroleo)", renovavel: false }, { id: "baterias", nome: "Baterias", cor: "var(--elt-nuclear)", renovavel: false }, { id: "importacao", nome: "Importação", cor: "var(--elt-outros)", renovavel: false },
];
/** De €/MWh para cêntimos por kWh. */
export const cent = (v: number, c = 1) => (v / 10).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c });
/** O quarto de hora número 57 é às 14h15. */
export const horaDe = (q: number) => `${Math.floor(q / 4) % 24}h${String((q % 4) * 15).padStart(2, "0")}`;
/** Nos domingos em que a hora muda, os quartos de hora depois da mudança andam uma hora para a frente (março) ou para trás (outubro). */
export function quartoCerto(dia: string, q: number): number {
  const d = new Date(`${dia}T12:00Z`), m = d.getUTCMonth(), ultimoDomingo = d.getUTCDay() === 0 && d.getUTCDate() > 24;
  return ultimoDomingo && m === 2 && q >= 4 ? q + 4 : ultimoDomingo && m === 9 && q >= 8 ? q - 4 : q;
}
/** O conjunto de n horas seguidas com a média mais baixa. */
export function maisBarata(p: number[], horas: number): { i: number; media: number } | null {
  const n = horas * 4;
  if (p.length < n) return null;
  let s = p.slice(0, n).reduce((a, b) => a + b, 0), m = s, i = 0;
  for (let k = n; k < p.length; k++) { s += p[k] - p[k - n]; if (s < m - 1e-9) { m = s; i = k - n + 1; } }
  return { i, media: m / n };
}
/** Os limites das cores, em €/MWh: zero ou menos, e depois de quatro em quatro cêntimos. */
export const CLASSES_PRECO = [0.01, 40, 80, 120, 160, 200];
export const classePreco = (v: number) => { const k = CLASSES_PRECO.findIndex((c) => v < c); return k < 0 ? CLASSES_PRECO.length : k; };
