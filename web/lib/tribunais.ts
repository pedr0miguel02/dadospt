/** Lê data/temas/tribunais.json (INE, com dados da DGPJ). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import type { DadosTribunais } from "./tribunaisTipos";

let c: DadosTribunais | null | undefined;
export function dadosTribunais(): DadosTribunais | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "tribunais.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosTribunais) : null);
}
/** O total de um fluxo em cada ano: a soma dos tipos de processo. */
export const total = (d: DadosTribunais, f: "entrados" | "findos" | "pendentes") => d.anos.map((_, i) => Object.values(d.movimento).reduce((s, m) => s + (m[f][i] ?? 0), 0));

export function analiseTribunais(d: DadosTribunais): Achado[] {
  const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), u = d.anos.length - 1, ano = d.anos[u], [pen, ent, fin] = [total(d, "pendentes"), total(d, "entrados"), total(d, "findos")], pico = pen.indexOf(Math.max(...pen)), r: Achado[] = [];
  r.push({ destaque: n(pen[u]), texto: `No fim de ${ano} estavam **${n(pen[u])} processos** pendentes nos tribunais judiciais de 1.ª instância. O máximo foi ${n(pen[pico])}, em ${d.anos[pico]}.` });
  let desde = u; while (desde > 0 && Math.sign(ent[desde - 1] - fin[desde - 1]) === Math.sign(ent[u] - fin[u])) desde--;
  const dif = Math.abs(ent[u] - fin[u]);
  r.push({ destaque: n(dif), texto: ent[u] > fin[u] ? `Em ${ano} entraram **mais ${n(dif)} processos** do que os que terminaram${desde < u ? `. É assim desde ${d.anos[desde]}` : ", ao contrário do ano anterior"}.` : `Em ${ano} terminaram **mais ${n(dif)} processos** do que os que entraram${desde < u ? `. É assim desde ${d.anos[desde]}` : ", ao contrário do ano anterior"}.` });
  const ex = d.duracao.executivas, de = d.duracao.declarativas; r.push({ destaque: `${ex[u]} meses`, texto: `As execuções cíveis terminadas em ${ano}, na maioria para cobrança de dívidas, demoraram em média **${ex[u]} meses**. As ações declarativas, em que o tribunal decide um litígio, demoraram ${de[u]}.` });
  const dc = d.duracaoComarca[ano], l = Object.keys(dc).filter((k) => k !== "PT" && dc[k][0]).sort((a, b) => dc[b][0]! - dc[a][0]!), menos = dc[l[l.length - 1]][0], maisR = l.filter((k) => dc[k][0] === menos).map((k) => d.comarcas[k]);
  r.push({ destaque: d.comarcas[l[0]], texto: `A duração média dos processos cíveis é mais longa na comarca de **${d.comarcas[l[0]]}**: ${dc[l[0]][0]} meses. ${maisR.length > 1 ? `As mais rápidas são ${maisR.join(", ").replace(/, ([^,]*)$/, " e $1")}` : `A mais rápida é ${maisR[0]}`}, com ${menos} meses.` });
  const P = d.pessoal[ano], a0 = Object.keys(d.pessoal)[0], P0 = d.pessoal[a0], q = (x?: [number, number]) => (x ? Math.round((x[1] / (x[0] + x[1])) * 100) : 0);
  r.push({ destaque: `${q(P.juizes)} %`, texto: `**${q(P.juizes)} % dos juízes de 1.ª instância são mulheres**; em ${a0} eram ${q(P0.juizes)} %. Nos tribunais superiores passaram de ${P0.juizesSup?.[1] ? `${q(P0.juizesSup)} %` : "nenhuma"} para ${q(P.juizesSup)} %.` });
  const of = (x: typeof P) => (x.oficiais ?? [0, 0]).concat(x.oficiaisSup ?? [0, 0]).reduce((s, v) => s + v, 0), cheio = Object.keys(d.pessoal).sort((a, b) => of(d.pessoal[b]) - of(d.pessoal[a]))[0];
  r.push({ destaque: n(of(P)), texto: `Trabalham nos tribunais **${n(of(P))} oficiais de justiça**, o número mais baixo ${of(P) <= Math.min(...Object.values(d.pessoal).map(of)) ? "da série" : `desde ${Object.keys(d.pessoal).filter((a) => Number(a) < ano && of(d.pessoal[a]) <= of(P)).pop() ?? a0}`}. Em ${cheio} eram ${n(of(d.pessoal[cheio]))}.` });
  return r;
}
