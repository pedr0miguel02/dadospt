/** Lê data/temas/internamentos.json e escreve as frases. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type DadosInternamentos, MESES_LONGOS, MOTIVO, porDia, somar } from "./internamentosTipos";
import { anosTransplantes, type DadosTransplantes, somaDe } from "./transplantes";

let cache: DadosInternamentos | null | undefined;
export function dadosInternamentos(): DadosInternamentos | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "temas", "internamentos.json");
  return (cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosInternamentos) : null);
}

let tr: DadosTransplantes | null | undefined;
export function dadosTransplantes(): DadosTransplantes | null {
  if (tr === undefined) { const f = path.join(process.cwd(), "..", "data", "temas", "transplantes.json"); tr = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosTransplantes) : null; }
  return tr;
}

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const soma = (l: number[]) => l.reduce((a, b) => a + b, 0);

export function totalInternamentos(d: DadosInternamentos, ano = d.anos[d.anos.length - 1]) { const l = somar(d, ano, "T", null); return [0, 1, 2, 3].map((k) => soma(l.map((x) => x[k]))); }

export function analiseInternamentos(d: DadosInternamentos): Achado[] {
  const ano = d.anos[d.anos.length - 1], antes = d.anos[0], l = somar(d, ano, "T", null), t = totalInternamentos(d, ano), t0 = totalInternamentos(d, antes), k = (c: number) => d.capitulos.findIndex((x) => x[0] === c), out: Achado[] = [];
  const nome = (i: number) => MOTIVO[d.capitulos[i][0]].nome.toLowerCase();
  const por = (m: number) => l.map((x, i) => [i, (x[m] / t[m]) * 100] as const).sort((a, b) => b[1] - a[1]);
  const e = por(0), o = por(2);
  out.push({ destaque: `${n1(e[0][1])} %`, texto: `**${MOTIVO[d.capitulos[e[0][0]][0]].nome}** é o motivo mais frequente: ${n0(l[e[0][0]][0])} dos ${n0(t[0])} internamentos de ${ano}. Seguem-se ${nome(e[1][0])} (${n1(e[1][1])} %) e ${nome(e[2][0])} (${n1(e[2][1])} %).` });
  out.push({ destaque: `${n1(o[0][1])} %`, texto: `Dos óbitos no internamento, **${n1(o[0][1])} % são de doentes internados com o motivo «${nome(o[0][0])}»**, que representa ${n1((l[o[0][0]][0] / t[0]) * 100)} % dos internamentos.` });
  const v = somar(d, ano, "T", 6), tv = [0, 1, 2].map((m) => soma(v.map((x) => x[m])));
  out.push({ destaque: `${n1((tv[1] / t[1]) * 100)} %`, texto: `As pessoas com **65 ou mais anos** representam ${n1((tv[0] / t[0]) * 100)} % dos internamentos, ${n1((tv[1] / t[1]) * 100)} % dos dias de internamento e ${n1((tv[2] / t[2]) * 100)} % dos óbitos.` });
  const m = k(5);
  out.push({ destaque: `${n1((l[m][1] / t[1]) * 100)} %`, texto: `Os internamentos por **saúde mental** são ${n1((l[m][0] / t[0]) * 100)} % do total, mas representam ${n1((l[m][1] / t[1]) * 100)} % dos dias de internamento.` });
  const r = porDia(d, k(10), ano), a = r.indexOf(Math.max(...r)), b = r.indexOf(Math.min(...r));
  out.push({ destaque: `${n0(r[a])} por dia`, texto: `Por **doenças do aparelho respiratório**, houve em média ${n0(r[a])} internamentos por dia em ${MESES_LONGOS[a]} de ${ano} e ${n0(r[b])} em ${MESES_LONGOS[b]}.` });
  const q = ((t[3] - t0[3]) / t0[3]) * 100;
  out.push({ destaque: `${q > 0 ? "+" : "−"}${n1(Math.abs(q))} %`, texto: `Os **episódios de ambulatório** passaram de ${n0(t0[3])} em ${antes} para ${n0(t[3])} em ${ano}. ${l[k(7)][3] ? `Nas doenças dos olhos, ${n1((l[k(7)][3] / (l[k(7)][0] + l[k(7)][3])) * 100)} % dos episódios são tratados sem internamento.` : ""}` });
  return out;
}

export function analiseTransplantes(d: DadosTransplantes): Achado[] {
  const l = anosTransplantes(d).filter((a) => a.t === 4), u = l[l.length - 1], p = l[l.length - 2], t = somaDe(u.feitos), r = d.orgaos.indexOf("Rim");
  return [{ destaque: n0(t), texto: `Órgãos transplantados em Portugal em ${u.a}. Em ${p.a} foram ${n0(somaDe(p.feitos))}. O **rim** é o órgão mais transplantado: ${n0(u.feitos[r])} em ${u.a}, ${n1((u.feitos[r] / t) * 100)} % do total.` }];
}
