/** O mês em números: tipos e contas simples (servem no navegador). */
import { numero } from "./formato";

export interface SerieMes { slug: string; nome: string; tema: string; unidade: string; casas: number; fonte: string; /** Percentagens comparam-se em pontos percentuais. */ taxa: boolean; v: (number | null)[]; prov: boolean[] }
export interface DadosMes { meses: string[]; ultimo: number; series: SerieMes[]; atualizado: string }
export const MESES_ANO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const nomeMes = (m: string) => `${MESES_ANO[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;
/** A diferença para o mesmo mês do ano anterior: em pontos percentuais nas taxas, em percentagem no resto. */
export function variacao(s: SerieMes, k: number): number | null { const a = s.v[k], b = s.v[k - 12]; if (a === null || a === undefined || b === null || b === undefined) return null; return s.taxa ? a - b : b === 0 ? null : (a / b - 1) * 100; }
export const dizerVariacao = (s: SerieMes, d: number) => { const c = s.taxa && s.casas > 1 ? 2 : 1, z = Number(d.toFixed(c)) === 0; return `${z ? "" : d > 0 ? "+" : ""}${numero(d, c)}${s.taxa ? "\u00a0p.p." : "\u00a0%"}`; };
/** O lugar do valor entre os mesmos meses de todos os anos com dados. */
export function recorde(s: SerieMes, meses: string[], k: number): { tipo: "mais alto" | "mais baixo"; desde: string } | null { const v = s.v[k]; if (v === null) return null; const l = meses.flatMap((m, i) => (i < k && i % 12 === k % 12 && s.v[i] !== null ? [[m, s.v[i]!] as const] : [])); if (l.length < 4) return null; if (l.every((x) => x[1] < v)) return { tipo: "mais alto", desde: l[0][0].slice(0, 4) }; if (l.every((x) => x[1] > v)) return { tipo: "mais baixo", desde: l[0][0].slice(0, 4) }; return null; }
