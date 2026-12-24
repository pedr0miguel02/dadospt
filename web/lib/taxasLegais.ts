/** Lê as taxas do IMT e do imposto do selo guardadas pela recolha (pipeline/taxas_legais.py). */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { TaxasLegais } from "./taxasLegaisTipos";

let cache: TaxasLegais | null | undefined;
export function taxasLegais(): TaxasLegais | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "imi", "taxas-legais.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as TaxasLegais) : null;
  }
  return cache;
}
