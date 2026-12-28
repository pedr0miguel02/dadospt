/** Lê data/temas/emergencia.json e escreve as frases. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { diaSemana, extenso, isoDe } from "./dias";
import { type DadosEmergencia, TIPOLOGIAS, totalDia } from "./emergenciaTipos";

let c: DadosEmergencia | null | undefined;
export function dadosEmergencia(): DadosEmergencia | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "emergencia.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosEmergencia) : null);
}
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const soma = (l: (number | null)[]) => l.reduce<number>((a, b) => a + (b ?? 0), 0);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mes = (m: string) => `${MESES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;

/** Os anos civis completos da série diária. */
export function anosMeios(d: DadosEmergencia): string[] { const a0 = Number(d.inicio.slice(0, 4)) + 1, a1 = d.fim.endsWith("12-31") ? Number(d.fim.slice(0, 4)) : Number(d.fim.slice(0, 4)) - 1; return Array.from({ length: a1 - a0 + 1 }, (_, i) => String(a0 + i)); }
export function porAno(d: DadosEmergencia, serie: (number | null)[], anos: string[]): number[] { const t = new Map(anos.map((a) => [a, 0])); serie.forEach((v, k) => { const a = isoDe(d.inicio, k).slice(0, 4); if (t.has(a)) t.set(a, t.get(a)! + (v ?? 0)); }); return anos.map((a) => t.get(a)!); }

export function analiseEmergencia(d: DadosEmergencia): Achado[] {
  const out: Achado[] = [], t = totalDia(d), u = t.length - 1, m = t.reduce<number>((a, v, i) => ((v ?? 0) > (t[a] ?? 0) ? i : a), 0), anos = anosMeios(d), a1 = anos[anos.length - 1], y = porAno(d, t, anos);
  out.push({ destaque: n0(t[u]!), texto: `Chamadas recebidas pelo INEM n${/^s[áa]b|^dom/.test(diaSemana(isoDe(d.inicio, u))) ? "o" : "a"} **${diaSemana(isoDe(d.inicio, u))}, ${extenso(isoDe(d.inicio, u))}**, o último dia publicado.` });
  out.push({ destaque: n0(t[m]!), texto: `Dia com mais chamadas desde novembro de 2016: **${extenso(isoDe(d.inicio, m))}**.` });
  out.push({ destaque: n0(y[y.length - 1]), texto: `Chamadas em ${a1}, uma média de ${n0(y[y.length - 1] / (Number(a1) % 4 ? 365 : 366))} por dia. Em ${anos[0]} foram ${n0(y[0])}.` });
  const n = d.meses.length, l = Object.keys(TIPOLOGIAS).filter((k) => d.tipos[k]).map((k) => ({ k, a: soma(d.tipos[k].slice(n - 12)), b: soma(d.tipos[k].slice(n - 24, n - 12)) })), g = [...l].sort((x, z) => z.a - x.a), geral = new Set(["outros_problemas", "geral", "covid", "pedido_de_apoio_diferenciado"]);
  const g0 = g.filter((x) => !geral.has(x.k));
  out.push({ destaque: TIPOLOGIAS[g0[0].k], texto: `Motivo mais frequente: **${n0(g0[0].a)} chamadas** nos doze meses até ${mes(d.meses[n - 1])}. Seguem-se ${TIPOLOGIAS[g0[1].k].toLowerCase()} (${n0(g0[1].a)}) e ${TIPOLOGIAS[g0[2].k].toLowerCase()} (${n0(g0[2].a)}).` });
  const s = l.filter((x) => !geral.has(x.k) && x.b >= 1000).map((x) => ({ ...x, v: ((x.a - x.b) / x.b) * 100 })).sort((x, z) => z.v - x.v), f = s[s.length - 1];
  out.push({ destaque: `+${n1(s[0].v)} %`, texto: `**${TIPOLOGIAS[s[0].k]}** é o motivo com maior aumento em doze meses, para ${n0(s[0].a)} chamadas. A maior descida foi a de ${TIPOLOGIAS[f.k].toLowerCase()} (−${n1(Math.abs(f.v))} %).` });
  const h = porAno(d, d.meios.heli, anos), v = porAno(d, d.meios.vmer, anos);
  out.push({ destaque: n0(v[v.length - 1]), texto: `Saídas de **viaturas médicas** em ${a1}. Os helicópteros saíram ${n0(h[h.length - 1])} vezes, em comparação com ${n0(h[0])} em ${anos[0]}.` });
  return out;
}
