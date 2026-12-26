/** Lê data/parlamento/governos.json (Portal do Governo). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { FOTOS } from "./fotos";
import { duracao, momentos, NOME_PASTA, pasta, pessoas, presente, type DadosGovernos } from "./governosTipos";

const PASTA = path.join(process.cwd(), "..", "data", "parlamento");
const ler = <T,>(f: string): T | null => { const p = path.join(PASTA, f); return existsSync(p) ? (JSON.parse(readFileSync(p, "utf-8")) as T) : null; };

/**
 * As fotografias que o site já tem: as do Portal do Governo (Governo em funções), as dos primeiros-ministros com
 * licença livre e as da Assembleia da República, para quem é hoje deputado. Nestas o nome tem de ser igual e o grupo
 * parlamentar tem de ser o do partido desse Governo: há deputados com o mesmo nome de um antigo governante.
 */
function fotografias(governos: DadosGovernos["governos"]): Record<string, string> {
  type P = { nome: string; foto?: string | null };
  const r: Record<string, string> = {}, existe = (f: string) => existsSync(path.join(PASTA, "fotos", `${f}.webp`)), g = ler<{ membros: P[]; saidas?: P[] }>("governo.json");
  const deputados = new Map((ler<{ lista_deputados: { id: string; nome: string; grupo: string; foto?: boolean }[] }>("legislatura.json")?.lista_deputados ?? []).filter((x) => x.foto).map((x) => [x.nome.trim(), x]));
  for (const m of [...(g?.saidas ?? []), ...(g?.membros ?? [])]) if (m.foto && existe(m.foto)) r[m.nome] = `/parlamento/fotos/${m.foto}.webp`;
  for (const x of governos) {
    const partidos = ["gc21", "gc22", "gc23"].includes(x.codigo) ? ["PS"] : ["gc24", "gc25"].includes(x.codigo) ? ["PSD", "CDS-PP"] : [];
    for (const m of x.membros) {
      if (r[m.nome]) continue;
      const d = deputados.get(m.nome);
      if (FOTOS[m.nome]) r[m.nome] = `/fotos/pessoas/${FOTOS[m.nome].ficheiro}.webp`;
      else if (d && partidos.includes(d.grupo) && existe(d.id)) r[m.nome] = `/parlamento/fotos/${d.id}.webp`;
    }
  }
  return r;
}

let c: DadosGovernos | null | undefined;
export function dadosGovernos(): DadosGovernos | null {
  if (c !== undefined) return c;
  const d = ler<Omit<DadosGovernos, "fotos">>("governos.json");
  return (c = d ? { ...d, fotos: fotografias(d.governos) } : null);
}
export function analiseGovernos(d: DadosGovernos): Achado[] {
  const P = pessoas(d), todos = d.governos.flatMap((g) => g.membros), min = P.filter((p) => p.cargos.some((x) => x.tipo === "ministro")), r: Achado[] = [], lista = (l: string[]) => l.join(", ").replace(/, ([^,]*)$/, " e $1");
  r.push({ destaque: String(P.length), texto: `**${P.length} pessoas** integraram o Governo desde ${d.governos[0].inicio.slice(0, 4)}: ${min.length} foram ministros ou ministras. ${P.filter((p) => p.sexo === "F").length} são mulheres.` });
  const curto = P.filter((p) => !p.agora).sort((a, b) => a.dias - b.dias)[0]; r.push({ destaque: duracao(curto.dias), texto: `O período mais curto no Governo foi o de **${curto.nome}** (${curto.cargos[0].cargo}): ${duracao(curto.dias)} entre a nomeação e a exoneração oficial.` });
  const semPm = P.filter((p) => !p.cargos.some((x) => x.tipo === "pm")), longos = semPm.filter((p) => semPm[0].dias - p.dias < 4); r.push({ destaque: duracao(longos[0].dias), texto: `Fora do cargo de primeiro-ministro, ${longos.length === 1 ? "o membro com mais tempo no Governo neste período foi" : "os membros com mais tempo no Governo neste período foram"} **${lista(longos.map((p) => p.nome))}**: ${duracao(longos[0].dias)}${longos.length > 1 ? " cada" : ""}.` });
  const sobe = P.filter((p) => { const m = p.cargos.find((x) => x.tipo === "ministro"); return m && p.cargos.some((x) => x.tipo === "se" && x.inicio < m.inicio); }); r.push({ destaque: String(sobe.length), texto: `**${sobe.length} pessoas** foram primeiro secretários de Estado e depois ministros: ${lista(sobe.map((p) => p.nome).sort((a, b) => a.localeCompare(b, "pt")))}.` });
  const cont = new Map<string, Set<string>>(); for (const x of todos) if (x.tipo === "ministro") { const k = pasta(x); cont.set(k, (cont.get(k) ?? new Set()).add(x.nome)); }
  const q = [...cont].sort((a, b) => b[1].size - a[1].size), topo = q.filter((x) => x[1].size === q[0][1].size).map((x) => NOME_PASTA[x[0]]); r.push({ destaque: String(q[0][1].size), texto: `${topo.length === 1 ? "A pasta com mais titulares foi" : "As pastas com mais titulares foram"} **${lista(topo)}**, com ${q[0][1].size}${topo.length === 1 ? "" : " cada"}.` });
  const M = momentos(d).map((x) => { const l = new Map(todos.filter((y) => presente(y, x)).map((y) => [y.nome, y.sexo])); return { x, n: l.size, f: [...l.values()].filter((s) => s === "F").length }; }), agora = M[M.length - 1], alto = [...M].sort((a, b) => b.f / b.n - a.f / a.n)[0];
  r.push({ destaque: `${Math.round((agora.f / agora.n) * 100)}\u00a0%`, texto: `Hoje **${agora.f} dos ${agora.n} membros do Governo são mulheres**. O peso das mulheres foi maior em ${alto.x.slice(0, 4)}: ${alto.f} em ${alto.n}.` });
  return r;
}
