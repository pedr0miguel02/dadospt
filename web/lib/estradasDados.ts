/** Lê data/temas/estradas.json e a população dos concelhos. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type DadosEstradas, num, pct } from "./estradas";
import { PAISES_UE } from "./paisesUE";

const guarda = new Map<string, unknown>();
export function lerDados<T>(f: string): T | null {
  if (!guarda.has(f)) { const p = path.join(process.cwd(), "..", "data", ...f.split("/")); guarda.set(f, existsSync(p) ? JSON.parse(readFileSync(p, "utf-8")) : null); }
  return guarda.get(f) as T | null;
}
export const dadosEstradas = () => lerDados<DadosEstradas>("temas/estradas.json");
/** A população média de cada concelho e do país, por ano (INE, 0012915). */
export function populacao(): { v: Record<string, Record<string, number>>; pais: Record<string, number> } {
  const d = lerDados<{ valores: Record<string, Record<string, number>> }>("mapas/ine.0012915.json");
  return { v: d?.valores ?? {}, pais: Object.fromEntries(Object.entries(d?.valores ?? {}).map(([a, x]) => [a, Object.values(x).reduce((s, h) => s + h, 0)])) };
}
export const paisesEstradas = (d: DadosEstradas) => Object.entries(d.europa.v).map(([c, v]) => ({ c, n: c === "EU27_2020" ? "União Europeia" : PAISES_UE.find((p) => p.codigo === c)?.nome ?? c, v }));

export function analiseEstradas(d: DadosEstradas): Achado[] {
  const u = d.anos.length - 1, a = String(d.anos[u]), a0 = String(d.anos[0]), m = d.pais[u][2], cat = d.dims.cat.v, moto = cat[a].M![4]!, peoes = cat[a].M![0]!, peoes0 = cat[a0].M![0]!, moto0 = cat[a0].M![4]!;
  const soma = (k: "hora" | "dia", m2: "V" | "M", i: number) => d.anos.reduce((s, x) => s + (d.dims[k].v[String(x)][m2]![i] ?? 0), 0), g = (k: "hora" | "dia", i: number) => (soma(k, "M", i) / soma(k, "V", i)) * 1000, e = d.europa, pt = e.v.PT, ue = e.v.EU27_2020, z = e.anos.length - 1, vias = new Map<string, number>();
  for (const p of d.pontos) vias.set(p.v, (vias.get(p.v) ?? 0) + 1);
  const pior = [...vias].sort((x, y) => y[1] - x[1])[0], loc = d.dims.loc.v[a].M!;
  return [
    { destaque: num(m), texto: `Pessoas morreram na estrada em ${a}, no local ou nos 30 dias seguintes. Em ${a0} foram ${num(d.pais[0][2])}, com menos ${num(d.pais[u][0] - d.pais[0][0])} acidentes.` },
    { destaque: pct((moto / m) * 100), texto: `Dos mortos de ${a} seguiam de motociclo: ${num(moto)} pessoas. Em ${a0} eram ${pct((moto0 / d.pais[0][2]) * 100)}.` },
    { destaque: `${num(peoes0)} para ${num(peoes)}`, texto: `Foi como mudou o número de peões mortos entre ${a0} e ${a}.` },
    { destaque: num(g("hora", 1), 1), texto: `Mortos em cada mil vítimas entre as 3 e as 6 horas da manhã. Entre o meio-dia e as 15 horas são ${num(g("hora", 4), 1)}.` },
    { destaque: pct((loc[0]! / m) * 100), texto: `Das mortes de ${a} aconteceram dentro das localidades, e não em estrada aberta.` },
    { destaque: num(pt[z]!, 1), texto: `Mortos por 100 mil habitantes em Portugal em ${e.anos[z]}. A média da União Europeia foi ${num(ue[z]!, 1)}; em ${e.anos[0]}, Portugal tinha ${num(pt[0]!, 1)}.` },
    { destaque: pior[0], texto: `É a estrada com mais pontos negros: ${num(pior[1])} entre ${d.anosPontos[0]} e ${d.anosPontos[d.anosPontos.length - 1]}.` },
  ];
}
