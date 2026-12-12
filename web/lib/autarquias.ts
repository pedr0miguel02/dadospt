/**
 * Finanças das câmaras municipais: dívida total e prazo médio de pagamentos, da DGAL
 * (data/autarquias/financas.json, ver pipeline/financas_locais.py).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { agruparDespesas, agruparReceitas, type Parcela } from "./contasCamaras";

export { NOMES_DESPESAS, NOMES_RECEITAS, type Parcela } from "./contasCamaras";

export interface DividaMunicipio { limite: number; total: number; relevante: number }
export interface ListaPmp { datas: string[]; limiar: number; universo: number | null; valores: Record<string, (number | null)[]>; trimestre: string }

export interface DadosAutarquias {
  divida_anos: Record<string, Record<string, DividaMunicipio>>;
  pmp: { datas: string[]; municipios: Record<string, (number | null)[]> };
  pmp_recente: ListaPmp | null;
  url_divida: string;
  url_pmp: string;
  atualizado: string;
}

let cache: DadosAutarquias | null | undefined;
export function dadosAutarquias(): DadosAutarquias | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "autarquias", "financas.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosAutarquias) : null;
  }
  return cache;
}

/** "2025-12-31" → "2025-Q4" (o fim de cada trimestre). */
export function trimestreDe(data: string): string {
  return `${data.slice(0, 4)}-Q${Math.ceil(Number(data.slice(5, 7)) / 3)}`;
}

/** Os anos da dívida, por ordem. */
export function anosDivida(d: DadosAutarquias): string[] {
  return Object.keys(d.divida_anos).sort();
}

/** A dívida e o prazo de pagamentos de uma câmara, pelo código do município. */
export function financasDaCamara(codigo: string): {
  divida: { ano: number; limite: number; total: number; relevante: number }[];
  pmp: { data: string; dias: number }[];
  recente: { data: string; dias: number | null }[] | null;
  limiar: number | null;
} | null {
  const d = dadosAutarquias();
  if (!d) return null;
  const divida = anosDivida(d).flatMap((a) => (d.divida_anos[a][codigo] ? [{ ano: Number(a), ...d.divida_anos[a][codigo] }] : []));
  const vs = d.pmp.municipios[codigo] ?? [];
  const pmp = d.pmp.datas.flatMap((data, k) => (vs[k] !== null && vs[k] !== undefined ? [{ data, dias: vs[k] as number }] : []));
  const r = d.pmp_recente;
  const recente = r && r.valores[codigo] ? r.datas.map((data, k) => ({ data, dias: r.valores[codigo][k] })) : null;
  if (!divida.length && !pmp.length) return null;
  return { divida, pmp, recente, limiar: r?.limiar ?? null };
}

// ---------------------------------------------------------------- trabalhadores, contas e FFD (DGAL)

export interface DadosTrabalhadores { anos: number[]; municipios: Record<string, ([number, number] | null)[]>; total: ([number, number] | null)[] | null; url: string }
export interface DadosContas {
  receitas: string[];
  despesas: string[];
  anos: Record<string, { receitas: Record<string, (number | null)[]>; despesas: Record<string, (number | null)[]> }>;
  url: string;
}
export interface DadosFfd {
  areas: string[];
  anos: Record<string, Record<string, Record<string, number>>>;
  globais: { ano: number; total: number; areas: Record<string, number> } | Record<string, never>;
  url: string;
}

function lerAutarquias<T>(nome: string): T | null {
  const f = path.join(process.cwd(), "..", "data", "autarquias", nome);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
}
let cacheT: DadosTrabalhadores | null | undefined;
let cacheC: DadosContas | null | undefined;
let cacheF: DadosFfd | null | undefined;
export const dadosTrabalhadores = () => (cacheT === undefined ? (cacheT = lerAutarquias<DadosTrabalhadores>("trabalhadores.json")) : cacheT);
export const dadosContas = () => (cacheC === undefined ? (cacheC = lerAutarquias<DadosContas>("contas.json")) : cacheC);
export const dadosFfd = () => (cacheF === undefined ? (cacheF = lerAutarquias<DadosFfd>("ffd.json")) : cacheF);

/** Receitas e despesas de uma câmara num ano, em capítulos; as rubricas pequenas juntam-se em «Outras». */
export function contasDaCamara(codigo: string, ano?: string): { ano: string; receitas: Parcela[]; despesas: Parcela[]; impostos: Record<string, number | null> } | null {
  const d = dadosContas();
  if (!d) return null;
  const a = ano ?? Object.keys(d.anos).sort().pop()!;
  const r = d.anos[a]?.receitas[codigo];
  const s = d.anos[a]?.despesas[codigo];
  if (!r || !s) return null;
  const impostos = Object.fromEntries(["imi", "imt", "iuc", "derrama"].map((k) => [k, r[d.receitas.indexOf(k)] ?? null]));
  return { ano: a, receitas: agruparReceitas(d.receitas, r), despesas: agruparDespesas(d.despesas, s), impostos };
}

/** Uma rubrica de receita (ex.: "imi") de todas as câmaras, por ano: {ano: {código: valor}}. */
export function receitaPorAno(chave: string): Record<string, Record<string, number>> {
  const d = dadosContas();
  if (!d) return {};
  const i = d.receitas.indexOf(chave);
  return Object.fromEntries(Object.entries(d.anos).map(([a, v]) => [a, Object.fromEntries(Object.entries(v.receitas).flatMap(([c, vs]) => (vs[i] !== null && vs[i] !== undefined ? [[c, vs[i] as number]] : [])))]));
}
