import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

let recolhas: Record<string, { sucesso?: string | null }> | undefined;

/**
 * A última vez que os dados foram comparados com a fonte (data/recolhas.json). O ficheiro de cada tema só é gravado quando a
 * fonte muda, por isso a data dele pode ser anterior: fica a mais recente das duas.
 */
export function verificadoEm(recolha: string, ficheiro: string): string {
  if (!recolhas) {
    const f = path.join(process.cwd(), "..", "data", "recolhas.json");
    recolhas = existsSync(f) ? JSON.parse(readFileSync(f, "utf-8")) : {};
  }
  const s = recolhas?.[recolha]?.sucesso;
  return s && Date.parse(s) > Date.parse(ficheiro) ? s : ficheiro;
}
