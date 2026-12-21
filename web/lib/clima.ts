/** A temperatura diária por concelho (IPMA) e os graus-dia por mês desde 1980 (Eurostat). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import NUTS3 from "./nuts3Concelhos.json";
import { regioesNuts3 } from "./territorio";

export interface DadosTemperatura { datas: string[]; concelhos: Record<string, ([number, number] | null)[]>; url: string; atualizado: string }
export interface DadosClima { anos: string[]; regioes: Record<string, { CDD?: (number | null)[]; HDD?: (number | null)[] }>; url: string; atualizado: string; lido: string }

function ler<T>(nome: string): T | null {
  const f = path.join(process.cwd(), "..", "data", "meteorologia", nome);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
}
let temp: DadosTemperatura | null | undefined;
export function dadosTemperatura(): DadosTemperatura | null { if (temp === undefined) temp = ler<DadosTemperatura>("temperatura.json"); return temp; }
let clima: DadosClima | null | undefined;
export function dadosClima(): DadosClima | null { if (clima === undefined) clima = ler<DadosClima>("clima.json"); return clima; }

export const nuts3De = (dico: string): string | null => (NUTS3.concelhos as Record<string, string>)[dico] ?? null;

export interface RegiaoClima { codigo: string; nome: string; calor: (number | null)[]; frio: (number | null)[] }
/** As séries das regiões pedidas (ou de todas), com o nome. */
export async function regioesClima(codigos?: string[]): Promise<{ anos: string[]; regioes: RegiaoClima[] } | null> {
  const d = dadosClima();
  if (!d) return null;
  const nomes = new Map([["PT", "Portugal continental"], ...(await regioesNuts3()).map((r) => [r.codigo, r.nome] as [string, string])]);
  const ordem = codigos ?? ["PT", ...Object.keys(d.regioes).filter((c) => c !== "PT").sort((a, b) => (nomes.get(a) ?? a).localeCompare(nomes.get(b) ?? b, "pt"))];
  return { anos: d.anos, regioes: ordem.flatMap((c) => { const r = d.regioes[c]; return r?.CDD && r.HDD ? [{ codigo: c, nome: nomes.get(c) ?? c, calor: r.CDD, frio: r.HDD }] : []; }) };
}
/** A soma dos 12 meses de cada ano (null se faltar algum). */
export function porAno(serie: (number | null)[]): (number | null)[] {
  return Array.from({ length: serie.length / 12 }, (_, i) => { const m = serie.slice(i * 12, i * 12 + 12); return m.some((v) => v === null) ? null : m.reduce<number>((t, v) => t + (v ?? 0), 0); });
}
