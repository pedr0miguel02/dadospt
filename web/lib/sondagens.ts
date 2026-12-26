/** Sondagens depositadas na ERC: os tipos de data/temas/sondagens.json, os nomes dos partidos e as contas que o navegador também faz. */

export type Sigla = "AD" | "CH" | "PS" | "IL" | "L" | "CDU" | "BE" | "PAN" | "OBN";
export interface Sondagem {
  /** O número do depósito na ERC. */
  n: string;
  /** Primeiro e último dia do trabalho de campo. */
  campo: [string, string];
  modo: string; cliente: string[]; pessoas: number; erro: number; resposta: number;
  v: Partial<Record<Sigla, number>>;
  /** Partidos que a fonte indica como «menos de 1 %». */
  menos1?: Sigla[];
  /** Indecisos ou sem resposta, em percentagem dos inquiridos. */
  ns: number | null;
  /** Quem disse que não iria votar, quando a fonte não o retirou das percentagens. */
  nv?: number;
  /** As percentagens já distribuem os indecisos pelos partidos. */
  distribuidos: boolean;
  /** Acrescentados na página: empresa, título e ligação do depósito. */
  e: string; t: string; u: string; d: string | null;
}
export interface Deposito { n: string; a: number; d: string | null; e: string; t: string; u: string }
export interface DadosSondagens { fonte: string; pagina: string; atualizado: string; partidos: Sigla[]; eleicao: { data: string; votantes: number; v: Record<Sigla, number> }; depositos: Deposito[]; sondagens: Omit<Sondagem, "e" | "t" | "u" | "d">[]; por_ler: string[] }

export const LISTAS: Record<Sigla, { nome: string; cor: string }> = {
  AD: { nome: "Aliança Democrática (PSD e CDS‑PP)", cor: "psd" }, CH: { nome: "Chega", cor: "ch" }, PS: { nome: "Partido Socialista", cor: "ps" }, IL: { nome: "Iniciativa Liberal", cor: "il" },
  L: { nome: "Livre", cor: "livre" }, CDU: { nome: "CDU (PCP e PEV)", cor: "cdu" }, BE: { nome: "Bloco de Esquerda", cor: "be" }, PAN: { nome: "Pessoas‑Animais‑Natureza", cor: "pan" }, OBN: { nome: "Outros, brancos e nulos", cor: "outros" },
};
export const CURTO: Record<Sigla, string> = { AD: "AD", CH: "CH", PS: "PS", IL: "IL", L: "L", CDU: "CDU", BE: "BE", PAN: "PAN", OBN: "Outros" };

/** A margem de um valor num inquérito a n pessoas (95 %), pela fórmula da amostra aleatória simples: a mesma da margem máxima, que corresponde a um valor de 50 %. */
export const margem = (v: number, n: number) => 1.96 * Math.sqrt((v * (100 - v)) / n);

export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
/** Com as casas decimais da fonte: 29 fica 29 e 29,4 fica 29,4. */
export const comoNaFonte = (v: number, casas: number) => num(v, casas);
/** Quantas casas decimais usa a empresa nesta sondagem. */
export const casasDe = (s: Pick<Sondagem, "v">) => (Object.values(s.v).some((x) => !Number.isInteger(x)) ? 1 : 0);
export const pct = (v: number, c = 1) => `${num(v, c)}\u00a0%`;

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const MES3 = MESES.map((m) => m.slice(0, 3));
export const dia = (d: string) => Date.parse(`${d}T12:00:00Z`) / 86400000;
/** «9 de novembro a 4 de dezembro de 2026». */
export function periodo([a, b]: [string, string]): string {
  const [ya, ma, da] = a.split("-").map(Number), [yb, mb, db] = b.split("-").map(Number);
  if (a === b) return `${db} de ${MESES[mb - 1]} de ${yb}`;
  if (ya === yb && ma === mb) return `${da} a ${db} de ${MESES[mb - 1]} de ${yb}`;
  return `${da} de ${MESES[ma - 1]}${ya === yb ? "" : ` de ${ya}`} a ${db} de ${MESES[mb - 1]} de ${yb}`;
}
export const dataCurta = (d: string) => { const [y, m, x] = d.split("-").map(Number); return `${x}\u00a0${MES3[m - 1]}\u00a0${y}`; };
export const lista = (l: string[]) => (l.length < 2 ? l[0] ?? "" : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
