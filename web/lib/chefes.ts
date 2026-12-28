/**
 * Quem chefiou o Governo desde 1820: até 25 de abril de 1974, a lista do Portal do Governo (data/temas/chefes-governo.json, pipeline/chefes_governo.py);
 * daí em diante, os governos de lib/democracia.ts. Só na compilação. Só há contagens e somas de dias.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { diasEntre, duracao, porAlto, REGIMES, type Mandato, type Regime } from "./chefesTipos";
import { dadosDemocracia } from "./democracia";

const CURTOS: Record<string, string> = {
  "Adelino da Palma Carlos": "Palma Carlos", "José Pinheiro de Azevedo": "Pinheiro de Azevedo", "Alfredo Nobre da Costa": "Nobre da Costa", "Carlos Mota Pinto": "Mota Pinto", "Maria de Lourdes Pintasilgo": "Pintasilgo",
  "Francisco Sá Carneiro": "Sá Carneiro", "Francisco Pinto Balsemão": "Balsemão", "Aníbal Cavaco Silva": "Cavaco Silva", "José Manuel Durão Barroso": "Durão Barroso", "Pedro Santana Lopes": "Santana Lopes", "Pedro Passos Coelho": "Passos Coelho",
  "Vasco Gonçalves": "Vasco Gonçalves", "Mário Soares": "Mário Soares", "António Costa": "António Costa",
};
interface Bruto { atualizado: string; url: string; governos: { pessoa: string; curto: string; cargo: string; regime: Regime; inicio: string; fim: string; lado?: "a" | "l"; mes?: boolean }[] }
export interface ResumoRegime { id: Regime; pessoas: number; mandatos: number; mediana: number }
export interface PessoaChefe { nome: string; curto: string; dias: number; vezes: number; tempos: [Regime, string, string | null, number][] }
export interface DadosChefes { hoje: string; url: string; mandatos: Mandato[]; regimes: ResumoRegime[]; pessoas: PessoaChefe[] }

let cache: DadosChefes | null | undefined;
export function dadosChefes(): DadosChefes | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "temas", "chefes-governo.json");
  if (!existsSync(f)) return (cache = null);
  const d = JSON.parse(readFileSync(f, "utf-8")) as Bruto, { governos, hoje } = dadosDemocracia(), m: Mandato[] = [];
  const junta = (x: Omit<Mandato, "governos">) => {
    const a = m[m.length - 1];
    if (a && a.nome === x.nome && a.fim === x.inicio && a.lado === x.lado) { a.fim = x.fim; a.governos++; if (x.mes) a.mes = true; } else m.push({ ...x, governos: 1 });
  };
  for (const g of d.governos) junta({ nome: g.pessoa, curto: g.curto, cargo: g.cargo, regime: g.regime, inicio: g.inicio, fim: g.fim, ...(g.lado && { lado: g.lado }), ...(g.mes && { mes: true }) });
  junta({ nome: "Junta de Salvação Nacional", curto: "Junta", cargo: "", regime: "democracia", inicio: "1974-04-25", fim: governos[0].inicio });
  for (const g of governos) {
    const base = { nome: g.pm, curto: CURTOS[g.pm] ?? g.pm.split(" ").slice(-1)[0], cargo: g.pm.startsWith("Maria") ? "Primeira-ministra" : "Primeiro-ministro", regime: "democracia" as const };
    // Sá Carneiro morreu a 4 de dezembro de 1980; Freitas do Amaral chefiou o Governo, interino, até à posse do seguinte
    if (g.pm === "Francisco Sá Carneiro") { junta({ ...base, inicio: g.inicio, fim: "1980-12-04" }); junta({ nome: "Diogo Freitas do Amaral", curto: "Freitas do Amaral", cargo: "Primeiro-ministro interino", regime: "democracia", inicio: "1980-12-04", fim: g.fim }); } else junta({ ...base, inicio: g.inicio, fim: g.fim });
  }
  const dias = (x: Mandato) => diasEntre(x.inicio, x.fim ?? hoje), pessoas = new Map<string, PessoaChefe>();
  for (const x of m) { if (x.curto === "Junta") continue; const p = pessoas.get(x.nome) ?? pessoas.set(x.nome, { nome: x.nome, curto: x.curto, dias: 0, vezes: 0, tempos: [] }).get(x.nome)!; p.dias += dias(x); p.vezes++; p.tempos.push([x.regime, x.inicio, x.fim, dias(x)]); }
  const regimes = REGIMES.map((r) => { const l = m.filter((x) => x.regime === r.id && x.curto !== "Junta"), o = l.filter((x) => x.fim).map(dias).sort((a, b) => a - b); return { id: r.id, pessoas: new Set(l.map((x) => x.nome)).size, mandatos: l.length, mediana: o[Math.floor(o.length / 2)] }; });
  return (cache = { hoje, url: d.url, mandatos: m, regimes, pessoas: [...pessoas.values()].sort((a, b) => b.dias - a.dias) });
}

export function analiseChefes(d: DadosChefes): Achado[] {
  const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), [p1, p2] = d.pessoas, r = (id: Regime) => d.regimes.find((x) => x.id === id)!, rep = r("republica"), dem = r("democracia"), a: Achado[] = [];
  const vezes = [...d.pessoas].sort((x, y) => y.vezes - x.vezes || y.dias - x.dias), max = vezes.filter((x) => x.vezes === vezes[0].vezes);
  const completos = d.mandatos.filter((x) => x.fim && !x.mes && x.curto !== "Junta"), breve = [...completos].sort((x, y) => diasEntre(x.inicio, x.fim!) - diasEntre(y.inicio, y.fim!))[0], anoRep = new Map<number, number>();
  for (const x of d.mandatos) if (x.regime === "republica" && x.curto !== "Junta") { const y = Number(x.inicio.slice(0, 4)); anoRep.set(y, (anoRep.get(y) ?? 0) + 1); }
  const [anoMax, qMax] = [...anoRep].sort((x, y) => y[1] - x[1])[0];
  a.push({ destaque: n(d.pessoas.length), texto: `Desde a revolução de 1820, **${n(d.pessoas.length)} pessoas** chefiaram o Governo em Portugal. Só uma foi mulher: Maria de Lourdes Pintasilgo.` });
  a.push({ destaque: `${Math.floor(p1.dias / 365.25)} anos`, texto: `**${p1.nome}** é quem tem mais tempo no cargo: ${duracao(p1.dias)}. Segue-se ${p2.nome}, com ${duracao(p2.dias)}, em ${n(p2.vezes)} vezes.` });
  a.push({ destaque: porAlto(rep.mediana), texto: `Na Primeira República, **metade dos períodos no cargo não ultrapassou ${porAlto(rep.mediana)}**. Em democracia, metade ultrapassou ${porAlto(dem.mediana)}.` });
  a.push({ destaque: n(qMax), texto: `Em **${anoMax}** o Governo mudou ${n(qMax)} vezes de chefe, mais do que em qualquer outro ano da Primeira República.` });
  a.push({ destaque: `${n(max[0].vezes)} vezes`, texto: `${max.map((x) => `**${x.nome}**`).join(", ").replace(/, ([^,]*)$/, " e $1")} ${max.length > 1 ? "exerceram" : "exerceu"} o cargo mais vezes do que qualquer outra pessoa: ${n(max[0].vezes)} períodos separados${max.length > 1 ? ", cada um" : ""}.` });
  a.push({ destaque: duracao(diasEntre(breve.inicio, breve.fim!)), texto: `O período mais curto foi o de **${breve.nome}**, em ${new Date(`${breve.inicio}T12:00Z`).toLocaleDateString("pt-PT", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" })}: ${duracao(diasEntre(breve.inicio, breve.fim!))} no cargo.` });
  return a;
}
