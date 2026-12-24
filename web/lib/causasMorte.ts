/** Os óbitos por causa, idade e sexo (data/temas/causas-morte.json, ver pipeline/causas_morte.py). */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { DadosCausas } from "./causasMorteTipos";

let cache: DadosCausas | null | undefined;
export function dadosCausas(): DadosCausas | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "temas", "causas-morte.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosCausas) : null;
  }
  return cache;
}
