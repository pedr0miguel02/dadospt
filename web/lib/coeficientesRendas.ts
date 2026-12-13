/** Lê data/imi/coeficientes-rendas.json: o coeficiente de atualização das rendas de cada ano. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface CoeficienteRenda { ano: number; coeficiente: number; diploma: string; data: string; url?: string }

export function coeficientesRendas(): CoeficienteRenda[] | null {
  const f = path.join(process.cwd(), "..", "data", "imi", "coeficientes-rendas.json");
  if (!existsSync(f)) return null;
  const d = JSON.parse(readFileSync(f, "utf-8")) as { coeficientes: CoeficienteRenda[] };
  return [...d.coeficientes].sort((a, b) => a.ano - b.ano);
}
