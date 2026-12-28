/** Lê data/temas/crime.json. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type CrimeNoConcelho, type CrimeNoMapa, type Nacionais, nomeCrime } from "./crimeTipos";

interface Ficheiro {
  fonte: string; url: string; atualizado: string; ordem: string[]; comTaxa: string[]; nacionais: Nacionais;
  porAno: Record<string, { pais: Record<string, number>; taxaPais: Record<string, number>; concelhos: Record<string, (number | null)[]>; taxas: Record<string, (number | null)[]> }>;
}
let c: Ficheiro | null | undefined;
export function dadosCrime(): Ficheiro | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "crime.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as Ficheiro) : null);
}
export const anosCrime = (d: Ficheiro) => Object.keys(d.porAno).map(Number);
export function crimeNoMapa(d: Ficheiro, cat: string): CrimeNoMapa {
  const anos = Object.values(d.porAno), i = d.ordem.indexOf(cat), j = d.comTaxa.indexOf(cat), cods = Object.keys(anos[0].concelhos), por = (k: number, x: "concelhos" | "taxas") => Object.fromEntries(cods.map((m) => [m, anos.map((a) => a[x][m]?.[k] ?? null)]));
  return { n: por(i, "concelhos"), t: j < 0 ? null : por(j, "taxas") };
}
export function crimeNoConcelho(d: Ficheiro, m: string): CrimeNoConcelho {
  const anos = Object.values(d.porAno);
  return { n: Object.fromEntries(d.ordem.map((k, i) => [k, anos.map((a) => a.concelhos[m]?.[i] ?? null)])), t: Object.fromEntries(d.comTaxa.map((k, i) => [k, anos.map((a) => a.taxas[m]?.[i] ?? null)])) };
}
export const crimeNoPais = (d: Ficheiro): CrimeNoConcelho => ({ n: Object.fromEntries(d.ordem.map((k) => [k, Object.values(d.porAno).map((a) => a.pais[k] ?? null)])), t: Object.fromEntries(d.comTaxa.map((k) => [k, Object.values(d.porAno).map((a) => a.taxaPais[k] ?? null)])) });

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** «mais 3,1 %», «menos 2 %», para o meio de uma frase. */
const maisMenos = (a: number, b: number) => var1(a, b).replace("+", "mais ").replace("−", "menos ");
const var1 = (a: number, b: number) => { const v = ((b - a) / a) * 100; return `${v >= 0 ? "+" : "−"}${n1(Math.abs(v))} %`; };

export function analiseCrime(d: Ficheiro, nome: (m: string) => string): Achado[] {
  const out: Achado[] = [], p = crimeNoPais(d), anos = anosCrime(d), u = anos.length - 1, N = d.nacionais, f = (s: { v: Record<string, (number | null)[]> }, k: string) => s.v[k][s.v[k].length - 1] ?? 0;
  out.push({ destaque: n0(p.n.total[u]!), texto: `Crimes registados pelas polícias em **${anos[u]}**, ${maisMenos(p.n.total[u - 1]!, p.n.total[u]!)} do que em ${anos[u - 1]}. Em ${anos[0]} foram ${n0(p.n.total[0]!)}.` });
  const t = Object.entries(d.porAno[anos[u]].taxas).flatMap(([m, x]) => (x[0] === null ? [] : [[m, x[0]] as const])).sort((a, b) => b[1] - a[1]);
  out.push({ destaque: `${n1(t[0][1])} ‰`, texto: `Taxa de **${nome(t[0][0])}**, a mais alta do país por habitante, em comparação com ${n1(p.t.total[u]!)} no conjunto. Seguem-se ${nome(t[1][0])} (${n1(t[1][1])}) e ${nome(t[2][0])} (${n1(t[2][1])}). Os concelhos com muito turismo têm taxas mais altas, porque o cálculo considera apenas os residentes.` });
  const det = ["veiculo", "domestica", "ofensa", "alcool", "sem-carta", "esticao"].map((k) => [k, ((p.n[k][u]! - p.n[k][0]!) / p.n[k][0]!) * 100] as const).sort((a, b) => a[1] - b[1]);
  out.push({ destaque: `−${n1(Math.abs(det[0][1]))} %`, texto: `**${nomeCrime(det[0][0])}** foi o tipo de crime com maior descida desde ${anos[0]}: de ${n0(p.n[det[0][0]][0]!)} para ${n0(p.n[det[0][0]][u]!)}.` });
  const vm = f(N.vdLesados, "M"), vt = f(N.vdLesados, "HM");
  out.push({ destaque: `${n1((vm / vt) * 100)} %`, texto: `das vítimas de **violência doméstica entre casais** identificadas em ${N.vdLesados.anos.at(-1)} são mulheres. Entre os suspeitos, ${n1((f(N.vdSuspeitos, "H") / f(N.vdSuspeitos, "HM")) * 100)} % são homens.` });
  const ar = N.arguidos.v.at(-1)!, co = f(N.condenados, "HM|Total");
  out.push({ destaque: n0(co), texto: `Pessoas condenadas em tribunal em ${N.condenados.anos.at(-1)}, em **${n0(ar)} arguidos** com processo julgado. O motivo mais frequente para não haver condenação foi a absolvição ou a falta de prova.` });
  const r = N.reclusosSituacao, pr = f(r, "Reclusas/os preventivas/os"), tt = f(r, "Total");
  out.push({ destaque: `${n1((pr / tt) * 100)} %`, texto: `dos ${n0(tt)} reclusos no fim de ${r.anos.at(-1)} estavam em **prisão preventiva**, a aguardar julgamento ou sentença definitiva.` });
  return out;
}
