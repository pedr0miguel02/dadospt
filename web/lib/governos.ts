/** Lê data/parlamento/governos.json (Portal do Governo). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { duracao, momentos, NOME_PASTA, pasta, pessoas, presente, type DadosGovernos } from "./governosTipos";

let c: DadosGovernos | null | undefined;
export function dadosGovernos(): DadosGovernos | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "parlamento", "governos.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosGovernos) : null);
}
export function analiseGovernos(d: DadosGovernos): Achado[] {
  const P = pessoas(d), todos = d.governos.flatMap((g) => g.membros), min = P.filter((p) => p.cargos.some((x) => x.tipo === "ministro")), r: Achado[] = [], lista = (l: string[]) => l.join(", ").replace(/, ([^,]*)$/, " e $1");
  r.push({ destaque: String(P.length), texto: `**${P.length} pessoas** passaram pelo Governo desde ${d.governos[0].inicio.slice(0, 4)}: ${min.length} foram ministros ou ministras. ${P.filter((p) => p.sexo === "F").length} são mulheres.` });
  const curto = P.filter((p) => !p.agora).sort((a, b) => a.dias - b.dias)[0]; r.push({ destaque: duracao(curto.dias), texto: `A passagem mais curta pelo Governo foi a de **${curto.nome}** (${curto.cargos[0].cargo}): ${duracao(curto.dias)} entre a nomeação e a exoneração oficial.` });
  const semPm = P.filter((p) => !p.cargos.some((x) => x.tipo === "pm")), longos = semPm.filter((p) => semPm[0].dias - p.dias < 4); r.push({ destaque: duracao(longos[0].dias), texto: `Fora do cargo de primeiro-ministro, quem esteve mais tempo no Governo neste período ${longos.length === 1 ? "foi" : "foram"} **${lista(longos.map((p) => p.nome))}**: ${duracao(longos[0].dias)}${longos.length > 1 ? " cada" : ""}.` });
  const sobe = P.filter((p) => { const m = p.cargos.find((x) => x.tipo === "ministro"); return m && p.cargos.some((x) => x.tipo === "se" && x.inicio < m.inicio); }); r.push({ destaque: String(sobe.length), texto: `**${sobe.length} pessoas** foram primeiro secretários de Estado e depois ministros: ${lista(sobe.map((p) => p.nome).sort((a, b) => a.localeCompare(b, "pt")))}.` });
  const cont = new Map<string, Set<string>>(); for (const x of todos) if (x.tipo === "ministro") { const k = pasta(x); cont.set(k, (cont.get(k) ?? new Set()).add(x.nome)); }
  const q = [...cont].sort((a, b) => b[1].size - a[1].size), topo = q.filter((x) => x[1].size === q[0][1].size).map((x) => NOME_PASTA[x[0]]); r.push({ destaque: String(q[0][1].size), texto: `${topo.length === 1 ? "A pasta que mais mudou de mãos foi a de" : "As pastas que mais mudaram de mãos foram as de"} **${lista(topo)}**, com ${q[0][1].size} titulares${topo.length === 1 ? "" : " cada"}.` });
  const M = momentos(d).map((x) => { const l = new Map(todos.filter((y) => presente(y, x)).map((y) => [y.nome, y.sexo])); return { x, n: l.size, f: [...l.values()].filter((s) => s === "F").length }; }), agora = M[M.length - 1], alto = [...M].sort((a, b) => b.f / b.n - a.f / a.n)[0];
  r.push({ destaque: `${Math.round((agora.f / agora.n) * 100)}\u00a0%`, texto: `Hoje **${agora.f} dos ${agora.n} membros do Governo são mulheres**. O peso das mulheres foi maior em ${alto.x.slice(0, 4)}: ${alto.f} em ${alto.n}.` });
  return r;
}
