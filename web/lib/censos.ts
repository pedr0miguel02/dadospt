/** Lê data/temas/censos.json (INE, séries longas dos censos). Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { baseCenso, indiceMaximo, type LugarCensos } from "./censosTipos";

interface Ficheiro { fonte: string; url: string; atualizado: string; anos: number[]; grupos: string[]; tamanhoFamilia: (number | null)[]; extintos: number[]; lugares: Record<string, LugarCensos> }
let c: Ficheiro | null | undefined;
export function dadosCensos(): Ficheiro | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "censos.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as Ficheiro) : null);
}

/** A parte da população com 65 anos ou mais, estrangeira e com o ensino superior, em cada censo e concelho. */
export function quotasCensos(d: Ficheiro): Record<"velhos" | "fora" | "superior", Record<string, (number | null)[]>> {
  const q = (v: number | null | undefined, t: number | null) => (v === null || v === undefined || !t ? null : Math.round((v / t) * 10000) / 100), out = { velhos: {}, fora: {}, superior: {} } as ReturnType<typeof quotasCensos>;
  for (const [c, x] of Object.entries(d.lugares)) {
    if (c === "PT") continue;
    out.velhos[c] = d.anos.map((a) => { const g = x.i[a]; return g ? q([...g[0].slice(13), ...g[1].slice(13)].reduce((s, v) => s + v, 0), [...g[0], ...g[1]].reduce((s, v) => s + v, 0)) : null; });
    out.fora[c] = d.anos.map((a, i) => q(x.x[i], baseCenso(x, a, i)));
    out.superior[c] = d.anos.map((a, i) => q(x.e[a]?.[2], baseCenso(x, a, i)));
  }
  return out;
}

export function analiseCensos(d: Ficheiro, nome: (m: string) => string): Achado[] {
  const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }), out: Achado[] = [], P = d.lugares.PT, u = d.anos.length - 1, l = Object.entries(d.lugares).filter(([k]) => k !== "PT");
  out.push({ destaque: n0(l.filter(([, x]) => indiceMaximo(x.p) < u).length), texto: `dos ${l.length} concelhos já tiveram **mais população do que em ${d.anos[u]}**. Em ${n0(l.filter(([, x]) => d.anos[indiceMaximo(x.p)] <= 1960).length)} o máximo foi em 1960 ou antes.` });
  const metade = l.filter(([, x]) => x.p[u]! < x.p[indiceMaximo(x.p)]! / 2).length, pior = l.map(([k, x]) => [k, x.p[u]! / x.p[indiceMaximo(x.p)]!, d.anos[indiceMaximo(x.p)]] as const).sort((a, b) => a[1] - b[1])[0];
  out.push({ destaque: n0(metade), texto: `Concelhos com **menos de metade** da população máxima registada. A maior diferença é a de ${nome(pior[0])}, que perdeu ${n0((1 - pior[1]) * 100)} % desde ${pior[2]}.` });
  const jovens = (a: string) => { const [h, m] = P.i[a], t = [...h, ...m].reduce((s, v) => s + v, 0); return [(h.slice(0, 3).reduce((s, v) => s + v, 0) + m.slice(0, 3).reduce((s, v) => s + v, 0)) / t * 100, (h.slice(13).reduce((s, v) => s + v, 0) + m.slice(13).reduce((s, v) => s + v, 0)) / t * 100]; };
  const [j0, v0] = jovens("1890"), [j1, v1] = jovens("2021");
  out.push({ destaque: `${n1(v1)} %`, texto: `da população tinha **65 anos ou mais** em 2021, e ${n1(j1)} % tinha menos de 15. Em 1890 eram ${n1(v0)} % e ${n1(j0)} %.` });
  const t = d.tamanhoFamilia, i0 = t.findIndex((v) => v !== null);
  out.push({ destaque: n1(t[u]!), texto: `Pessoas em cada **família** em ${d.anos[u]}, em média. Em ${d.anos[i0]} eram ${n1(t[i0]!)}.` });
  out.push({ destaque: n0(P.x[u]!), texto: `Residentes de **nacionalidade estrangeira** no censo de ${d.anos[u]}. No de 1950 eram ${n0(P.x[d.anos.indexOf(1950)]!)}, o número mais baixo da série.` });
  const s = P.e["2021"], s0 = P.e["1940"];
  out.push({ destaque: n0(s[2]), texto: `Pessoas com o **ensino superior completo** em 2021. Em 1940 eram ${n0(s0[2])}, em todo o país.` });
  return out;
}
