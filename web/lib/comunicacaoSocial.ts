/** Donos dos órgãos de comunicação social: os tipos de data/temas/donos-media.json e as contas que o navegador também faz. */

/** 0 publicação periódica, 1 rádio, 2 televisão, 3 rádio ou televisão só na internet, 4 agência ou empresa noticiosa. */
export type TipoOrgao = 0 | 1 | 2 | 3 | 4;
export interface Orgao {
  t: TipoOrgao;
  /** O nome do órgão. Vazio nos registos que só contam para os totais. */
  n: string;
  /** A empresa proprietária (posição em `empresas`), ou -1 se for uma pessoa singular. */
  o: number;
  /** Concelho da sede de redação (publicações), da licença (rádios) ou da sede (internet). */
  c?: string;
  /** Âmbito, conteúdo, periodicidade (ou frequência), suporte e, com 1, registo suspenso. */
  a?: string; k?: string; r?: string; s?: string; x?: 1;
}
/** Rendimentos, resultado líquido, capital próprio e passivo, em euros; «c» se a entidade pediu confidencialidade. */
export type Contas = [number, number, number, number] | ["c"];
export interface Empresa {
  n: string;
  /** Natureza jurídica, se a comunicação social é a atividade principal e o identificador no Portal da Transparência. */
  j?: string; m?: 0 | 1; p?: string;
  /** Quem a detém: posição em `empresas` (ou -1, pessoa singular), % do capital e, se for diferente, % dos votos. */
  d?: [number, number, number?][];
  c?: Record<string, Contas>;
  /** Quem está no topo, seguindo participações de 50 % ou mais. */
  g?: number;
}
export interface DadosMedia { fonte: string; listas: string; portal: string; ate: string; atualizado: string; orgaos: Orgao[]; empresas: Empresa[] }

export const TIPOS: { um: string; varios: string; curto: string }[] = [
  { um: "publicação periódica", varios: "publicações periódicas", curto: "Imprensa e online" }, { um: "rádio", varios: "rádios", curto: "Rádio" }, { um: "canal de televisão", varios: "canais de televisão", curto: "Televisão" },
  { um: "serviço só na internet", varios: "serviços só na internet", curto: "Só na internet" }, { um: "empresa noticiosa", varios: "empresas noticiosas", curto: "Agências" },
];
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;
/** Uma participação como a fonte a escreve: 99,79 % ou 100 %. */
export const parte = (v: number) => { const c = Math.round(v * 100); return pct(c / 100, c % 100 === 0 ? 0 : c % 10 === 0 ? 1 : 2); };
/** O nome por que se conhece uma empresa: «SIC», «Impresa». */
export const nomeCurto = (n: string) => n.replace(/ \(.*/, "").split(/ [-–] |,| - /)[0].trim();
/** Euros por extenso nas frases: «155,6 milhões de euros». */
export function euros(v: number): string {
  const a = Math.abs(v), s = v < 0 ? "−" : "";
  return a >= 1e6 ? `${s}${num(a / 1e6, 1)} ${a >= 1.95e6 ? "milhões" : "milhão"} de euros` : a >= 1000 ? `${s}${num(a / 1000)} mil euros` : `${s}${num(a)} euros`;
}
/** Nos gráficos: «155,6 M€» ou «820 mil €». */
export const curto = (v: number) => { const a = Math.abs(v), s = v < 0 ? "−" : ""; return a >= 1e6 ? `${s}${num(a / 1e6, 1)}\u00a0M€` : `${s}${num(a / 1000)}\u00a0mil\u00a0€`; };
/** A frequência de uma rádio em MHz, se for de FM. */
export function mhz(r?: string): number | null {
  const m = r?.replace(",", ".").match(/(\d{2,3}(?:\.\d+)?)\s*(MHz)?/i), v = m ? Number(m[1]) : NaN;
  return v >= 87 && v <= 108.1 ? v : null;
}
export const semAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
