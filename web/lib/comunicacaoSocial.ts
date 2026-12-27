/** Donos dos órgãos de comunicação social: os tipos de data/temas/donos-media.json e as contas que o navegador também faz. */

/** 0 publicação periódica, 1 rádio, 2 televisão, 3 rádio ou televisão só na internet, 4 agência ou empresa noticiosa. */
export type TipoOrgao = 0 | 1 | 2 | 3 | 4;
export interface Orgao {
  t: TipoOrgao; n: string;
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
export const curto = (v: number) => { const a = Math.abs(v), s = v < 0 ? "−" : ""; return a >= 1e6 ? `${s}${num(a / 1e6, 1)}\u00a0M€` : a >= 1000 ? `${s}${num(a / 1000, a < 1e4 ? 1 : 0)}\u00a0mil\u00a0€` : `${s}${num(a)}\u00a0€`; };
/** A frequência de uma rádio em MHz, se for de FM. */
export function mhz(r?: string): number | null {
  const m = r?.replace(",", ".").match(/(\d{2,3}(?:\.\d+)?)\s*(MHz)?/i), v = m ? Number(m[1]) : NaN;
  return v >= 87 && v <= 108.1 ? v : null;
}
export const semAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** O que o navegador recebe de cada empresa. */
export type EmpresaMin = Pick<Empresa, "n" | "d" | "c" | "g" | "m" | "p">;
export const chaveOrgao = (o: Orgao) => `${o.t}|${o.n}|${o.c ?? ""}|${o.r ?? ""}`;
/** «Temático - Informação» → «Informação»; «Temático» fica como está. */
export const conteudo = (k?: string) => { const s = (k ?? "").replace(/^Temático(?: Desportivo)?\s*[-–]\s*/, "").replace(/\s*\/\s*/g, " e ").trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : ""; };
/** Um canal generalista ou de informação, de âmbito nacional ou regional, segundo o registo. */
export const canalPrincipal = (o: Orgao) => o.t === 2 && (o.a === "Nacional" || o.a === "Regional") && (o.k === "Generalista" || o.k === "Temático - Informação");
/** O conteúdo de um canal em grupos, a partir do que o registo diz («Temático - Cinema/ Séries» fica em «Cinema e séries»). */
const TEMAS_TV: [RegExp, string][] = [[/^Generalista/i, "Generalista"], [/Desport/i, "Desporto"], [/Informação/i, "Informação"], [/Cinema|Séries/i, "Cinema e séries"], [/Infantil/i, "Infantil e juvenil"], [/Entretenimento|Mulher/i, "Entretenimento"], [/Relig/i, "Religião"], [/Cultura|Hist/i, "Cultura e história"], [/Saúde/i, "Saúde"], [/Adultos/i, "Adultos"]];
export const temaTv = (o: Orgao) => TEMAS_TV.find(([r]) => r.test(o.k ?? ""))?.[1] ?? "Sem tema indicado";
/** Canais que o registo dá como «acesso com assinatura» e que a TDT também transmite, sem custos, desde dezembro de 2016 (ANACOM, perguntas frequentes sobre a TDT). */
const TAMBEM_NA_TDT = new Set(["RTP Notícias", "RTP Memória"]);
export const naTdt = (o: Orgao) => o.t === 2 && (/livre$/.test(o.r ?? "") || TAMBEM_NA_TDT.has(o.n));
/** As formas de acesso da Lei da Televisão, por palavras de todos os dias. */
export const acessoTv = (o: Orgao) => (naTdt(o) ? (o.a === "Regional" ? "Gratuito na TDT da região autónoma" : "Gratuito na TDT") : /assinatura$/.test(o.r ?? "") ? "Incluído na televisão paga" : "Pago à parte");
/** Os rendimentos de uma entidade num ano, se os declarou sem pedir confidencialidade. */
export const rendimentos = (e: EmpresaMin | undefined, ano: string): number | null => { const c = e?.c?.[ano]; return c && c[0] !== "c" ? (c[0] as number) : null; };
/** O lugar de um nome nos resultados da procura: o próprio nome, o começo do nome, o começo de uma palavra, o meio de uma palavra; 9 se não aparece. */
export function posicaoNome(nome: string, s: string): number {
  const n = semAcentos(nome); if (n === s) return 0; if (n.startsWith(`${s} `)) return 1; if (n.startsWith(s)) return 2;
  const i = n.indexOf(s); return i < 0 ? 9 : /[^a-z0-9]/.test(n[i - 1]) ? 3 : 4;
}
/** O que cada secção partilha: os registos (nulo enquanto não chegam), as empresas e os nomes dos concelhos. */
export interface Registos { orgaos: Orgao[] | null; E: EmpresaMin[]; lugares: Record<string, string> }
