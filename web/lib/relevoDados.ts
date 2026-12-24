/** Lê data/relevo/*.json (scripts/preparar-relevo.py). Só no servidor. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Bloco, DadosRelevo, GrelhaPais } from "./relevo";

const guarda = new Map<string, unknown>();
function ler<T>(f: string): T | null {
  if (!guarda.has(f)) { const p = path.join(process.cwd(), "..", "data", "relevo", f); guarda.set(f, existsSync(p) ? JSON.parse(readFileSync(p, "utf-8")) : null); }
  return guarda.get(f) as T | null;
}
export const dadosRelevo = () => ler<DadosRelevo>("relevo.json");
export const grelhaPais = () => ler<GrelhaPais>("grelha.json");
/** Todos os blocos de terreno: os concelhos e as ilhas («c-0101», «c-pico») e as áreas protegidas («a-peneda-geres»). */
export function blocos(): Record<string, Bloco> {
  const c = ler<Record<string, Bloco>>("blocos.json") ?? {}, a = ler<Record<string, Bloco>>("blocos-areas.json") ?? {};
  return { ...Object.fromEntries(Object.entries(c).map(([k, v]) => [`c-${k}`, v])), ...Object.fromEntries(Object.entries(a).map(([k, v]) => [`a-${k}`, v])) };
}
