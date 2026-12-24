/** Lê data/meteorologia/qualidade-ar.json (no servidor, ao compilar). */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { DadosAr } from "./qualidadeArTipos";

let cache: DadosAr | null | undefined;

export function dadosAr(): DadosAr | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "meteorologia", "qualidade-ar.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosAr) : null;
  }
  return cache;
}
