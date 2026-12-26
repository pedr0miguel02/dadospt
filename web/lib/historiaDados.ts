/** Lê data/historia/*.json. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { lerSerie } from "./dados";
import { COMECO, type DadosHistoria, HOJE, type Monumento, num, REIS, relativo, TERRAS } from "./historia";

const guarda = new Map<string, unknown>();
function ler<T>(f: string): T | null {
  if (!guarda.has(f)) { const p = path.join(process.cwd(), "..", "data", ...f.split("/")); guarda.set(f, existsSync(p) ? JSON.parse(readFileSync(p, "utf-8")) : null); }
  return guarda.get(f) as T | null;
}
export const dadosHistoria = () => ler<DadosHistoria>("historia/historia.json");
export const monumentos = () => ler<Monumento[]>("historia/monumentos.json") ?? [];
export const mundoLinhas = () => ler<number[][]>("historia/mundo.json");
/** Portugal inteiro em cada recenseamento, de 1864 a 2021: [ano, habitantes]. */
/** Quanto se multiplicaram os preços desde cada ano até ao último completo: a inflação média anual do INE, ano a ano (a série começa em 1949). */
export function precosDesde(): { ultimo: number; vezes: Record<number, number> } | null {
  const o = (lerSerie("pt.precos.ipc.media12")?.observacoes ?? []).filter((x) => x.periodo.endsWith("-12") && x.valor !== null).map((x) => [Number(x.periodo.slice(0, 4)), x.valor as number] as const); if (!o.length) return null;
  const vezes: Record<number, number> = {}; let v = 1; for (let i = o.length - 1; i >= 0; i--) { if (i < o.length - 1 && o[i + 1][0] !== o[i][0] + 1) break; vezes[o[i][0]] = Math.round(v * 1e4) / 1e4; v *= 1 + o[i][1] / 100; }
  return { ultimo: o[o.length - 1][0], vezes };
}
export function censosPais(): [number, number][] {
  const d = ler<{ anos: number[]; lugares: Record<string, { p?: number[]; t?: number[] }> }>("temas/censos.json"); if (!d) return [];
  const l = (d.lugares as unknown as Record<string, Record<string, unknown>>).PT ?? Object.values(d.lugares)[0], s = Object.values(l).find((v) => Array.isArray(v) && v.length === d.anos.length && typeof v[0] === "number" && (v[0] as number) > 1e6) as number[] | undefined;
  return s ? d.anos.map((a, i) => [a, s[i]]) : [];
}

export function analiseHistoria(d: DadosHistoria, m: Monumento[]): Achado[] {
  const r: Achado[] = [], idade = HOJE - 1143, mon = 1910 - 1143, dem = HOJE - 1974;
  r.push({ destaque: `${num((mon / idade) * 100)} %`, texto: `Do período desde a fundação de Portugal foi em **monarquia**: ${num(mon)} anos em ${num(idade)}. A democracia tem ${dem} anos.` });
  const med = REIS.reduce((s, x) => s + Math.max(0, x.ate - x.de), 0) / REIS.length;
  r.push({ destaque: `${num(med)} anos`, texto: `Duração média do reinado de cada um dos **${REIS.length} reis e rainhas**. O mais longo foi o de D. João I, com 48 anos; o mais curto, o de D. Pedro IV, com menos de dois meses.` });
  const v = relativo(d.riqueza.PRT, d.riqueza.GBR), baixo = v.reduce((a, b) => (b.m < a.m ? b : a)), u = v[v.length - 1];
  r.push({ destaque: `${num(baixo.m)} %`, texto: `Em ${baixo.a}, o rendimento por habitante correspondia a esta percentagem do **britânico**, o ponto mais baixo em cinco séculos. Em ${u.a} já era ${num(u.m)} %.` });
  const fim = TERRAS.filter((t) => t[4]).map((t) => ({ n: t[0], d: t[4]! - t[3] })).sort((a, b) => b.d - a.d)[0];
  r.push({ destaque: `${fim.d} anos`, texto: `Duração da administração portuguesa em **${fim.n}**, a mais longa entre os territórios que deixaram de ser portugueses.` });
  const p = m.filter((x) => x[4] === "igreja").length;
  r.push({ destaque: `${num((p / m.length) * 100)} %`, texto: `Dos ${num(m.length)} imóveis classificados do continente são **igrejas, capelas ou cruzeiros**. Castelos, torres e fortes são ${num(m.filter((x) => x[4] === "castelo").length)}.` });
  const g = 1249 - COMECO;
  r.push({ destaque: `${g} anos`, texto: `Tempo que a fronteira demorou a avançar **do Mondego ao mar do Algarve**, entre São Mamede e a tomada de Faro.` });
  return r;
}
