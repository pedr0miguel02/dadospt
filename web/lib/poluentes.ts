/** Lê data/temas/poluentes-ar.json (Eurostat, com os inventários nacionais de emissões). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { FONTES, FORA, mudou, n0, ORDEM_META, POLUENTES, variacao, type DadosPoluentes } from "./poluentesTipos";

let c: DadosPoluentes | null | undefined;
export function dadosPoluentes(): DadosPoluentes | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "poluentes-ar.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosPoluentes) : null);
}
const maiusc = (t: string) => t[0].toUpperCase() + t.slice(1), minusc = (t: string) => t[0].toLowerCase() + t.slice(1);
export function analisePoluentes(d: DadosPoluentes): Achado[] {
  const u = d.anos.length - 1, ano = d.anos[u], a0 = d.anos[0], r: Achado[] = [], P = d.poluentes, pc = (v: number) => `${Math.round(v)}\u00a0%`, frase = Object.fromEntries(POLUENTES.map((p) => [p.id, p.frase]));
  const maior = (p: keyof typeof P) => Object.entries(P[p].fontes).sort((a, b) => b[1][u] - a[1][u])[0];
  const q = POLUENTES.map((p) => ({ p, v: (P[p.id].total[u] / P[p.id].total[0] - 1) * 100 })).sort((a, b) => a.v - b.v), [mais, menos] = [q[0], q[q.length - 1]];
  r.push({ destaque: variacao(mais.v), texto: `**${maiusc(mais.p.frase)}** são o poluente com a maior redução desde ${a0}: de ${n0(P[mais.p.id].total[0])} para ${n0(P[mais.p.id].total[u])} toneladas. A menor redução foi a ${menos.p.frase.replace(/^(o|os|as) /, "d$1 ")} (${variacao(menos.v)}).`.replace("**O amoníaco** são", "**O amoníaco** é").replace("**O monóxido de carbono** são", "**O monóxido de carbono** é") });
  const pm = maior("PM2_5"); r.push({ destaque: pc((pm[1][u] / P.PM2_5.total[u]) * 100), texto: `das partículas finas de ${ano} vêm da maior fonte, **«${minusc(FONTES[pm[0]][0])}»**, com ${n0(pm[1][u])} toneladas: ${minusc(FONTES[pm[0]][1])}.` });
  const nh = maior("NH3"); r.push({ destaque: pc((nh[1][u] / P.NH3.total[u]) * 100), texto: `do amoníaco vem da maior fonte, **«${minusc(FONTES[nh[0]][0])}»**: ${minusc(FONTES[nh[0]][1])}.` });
  const co = d.compromissos, uc = co.anos.length - 1, mal = ORDEM_META.filter((x) => mudou(co.paises[x].PT, uc)! > -co.metas[x].PT[0]);
  if (mal.length) { const x = mal[0], v = mudou(co.paises[x].PT, uc)!, n = Object.keys(co.paises[x]).filter((g) => mudou(co.paises[x][g], uc)! > -co.metas[x][g][0]).length; r.push({ destaque: `${mal.length} em ${ORDEM_META.length}`, texto: `Portugal está acima do limite europeu em **${mal.map((y) => frase[y].replace(/^(o|os|as) /, "")).join(" e em ")}**: ${variacao(v)} entre 2005 e ${co.anos[uc]}, quando a redução exigida era de pelo menos −${co.metas[x].PT[0]}\u00a0%.${n > 1 ? ` O mesmo acontece em mais ${n - 1} ${n === 2 ? "país" : "países"} dos 27.` : " É o único dos 27 países."}` }); }
  else r.push({ destaque: `${ORDEM_META.length} em ${ORDEM_META.length}`, texto: `Portugal está **abaixo do limite europeu** nos ${ORDEM_META.length} poluentes, em ${co.anos[uc]}.` });
  const falta = ORDEM_META.filter((x) => mudou(co.paises[x].PT, uc)! > -co.metas[x].PT[1]); r.push({ destaque: "2030", texto: falta.length ? `Para cumprir os limites de 2030, falta reduzir ${falta.map((x) => `${frase[x]} (de ${variacao(mudou(co.paises[x].PT, uc)!)} para −${co.metas[x].PT[1]}\u00a0%)`).reduce((t, x, i, l) => t + (i === 0 ? "" : i === l.length - 1 ? " e " : ", ") + x, "")}.` : "Portugal já está abaixo dos limites de 2030 em todos os poluentes." });
  const f = FORA[2], i = P.CO.fora[f].indexOf(Math.max(...P.CO.fora[f])); r.push({ destaque: String(d.anos[i]), texto: `Em ${d.anos[i]} os **incêndios florestais** emitiram ${n0(P.CO.fora[f][i])} toneladas de monóxido de carbono, ${P.CO.fora[f][i] > P.CO.total[i] ? "mais do que as" : `${pc((P.CO.fora[f][i] / P.CO.total[i]) * 100)} das`} ${n0(P.CO.total[i])} de todas as outras fontes do país.` });
  return r;
}
