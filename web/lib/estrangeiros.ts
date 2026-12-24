/** Lê data/temas/estrangeiros.json (INE, com os registos da AIMA). Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface DadosEstrangeiros { fonte: string; url: string; atualizado: string; anos: number[]; nacionalidades: string[]; lugares: Record<string, number[][]> }
let c: DadosEstrangeiros | null | undefined;
export function dadosEstrangeiros(): DadosEstrangeiros | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "estrangeiros.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosEstrangeiros) : null);
}
