/** Contratos à lupa: lê os ficheiros do pipeline e arruma os nomes. Corre só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { arrumarNome, encontrarConcelho } from "./contratos";
import type { FichaEmpresa, FichaEntidade, Lupa, ModoRede, Rede } from "./lupaTipos";
import { concelhos } from "./territorio";

const PASTA = path.join(process.cwd(), "..", "data", "contratos");
function ler<T>(nome: string): T | null {
  const f = path.join(PASTA, nome);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
}

/** Os nomes das entidades e das empresas (o campo «nome» em qualquer nível), escritos com maiúsculas e minúsculas. */
function arrumar<T>(o: T): T {
  if (Array.isArray(o)) return o.map(arrumar) as T;
  if (o && typeof o === "object") return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === "nome" && typeof v === "string" ? arrumarNome(v) : arrumar(v)])) as T;
  return o;
}

let cache: Lupa | null | undefined;
export function dadosLupa(): Lupa | null {
  if (cache === undefined) { const d = ler<Lupa>("lupa.json"); cache = d ? arrumar(d) : null; }
  return cache;
}

const limpas = <T extends { n: string; e: [string, string | null, number, number][] }>(o: Record<string, T>) =>
  Object.fromEntries(Object.entries(o).map(([k, f]) => [k, { ...f, n: arrumarNome(f.n), e: f.e.map(([n, ...r]) => [arrumarNome(n), ...r] as T["e"][number]) }]));
let entidades: Record<string, FichaEntidade> | null = null;
export function fichasEntidades(): Record<string, FichaEntidade> {
  entidades ??= Object.fromEntries(Object.entries(limpas(ler<{ entidades: Record<string, FichaEntidade> }>("lupa-entidades.json")?.entidades ?? {}))
    .map(([k, f]) => [k, { ...f, p: (f.p ?? []).map(([n, ...r]) => [arrumarNome(n), ...r] as FichaEntidade["p"][number]) }]));
  return entidades;
}
let empresas: Record<string, FichaEmpresa> | null = null;
export function fichasEmpresas(): Record<string, FichaEmpresa> {
  empresas ??= limpas(ler<{ empresas: Record<string, FichaEmpresa> }>("lupa-empresas.json")?.empresas ?? {});
  return empresas;
}

let rede: Rede | null | undefined;
/** A rede de quem contrata quem (data/contratos/rede.json). */
export function dadosRede(): Rede | null {
  if (rede === undefined) {
    const d = ler<Rede>("rede.json");
    const nomes = (m: ModoRede): ModoRede => ({
      ...m, e: m.e.map(([k, n, ...r]) => [k, arrumarNome(n), ...r]), m: m.m.map(([k, n, ...r]) => [k, arrumarNome(n), ...r]),
      total: { ...m.total, mais: m.total.mais.map(([k, n, ...r]) => [k, arrumarNome(n), ...r]) },
    });
    rede = d ? { ...d, todos: nomes(d.todos), sem: nomes(d.sem) } : null;
  }
  return rede;
}

let porConcelho: Map<string, string> | null = null;
/** A chave (NIF) do município de um concelho nas fichas, para a ligação das páginas dos concelhos. */
export async function fichaDoConcelho(codigo: string): Promise<string | null> {
  if (!porConcelho) {
    porConcelho = new Map();
    const todos = await concelhos();
    for (const [k, f] of Object.entries(fichasEntidades())) {
      const m = /^(?:c[aâ]mara municipal|munic[ií]pio)\s+(?:d[aeo]s?\s+)?(.+)$/iu.exec(f.n);
      const c = m && encontrarConcelho({ nome: m[1].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), nuts: "" }, todos);
      if (c && !porConcelho.has(c.codigo)) porConcelho.set(c.codigo, k);
    }
  }
  return porConcelho.get(codigo) ?? null;
}
