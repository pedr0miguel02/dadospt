import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { DadosSemAbrigo } from "./semAbrigoTipos";

export function dadosSemAbrigo(): DadosSemAbrigo | null {
  const f = path.join(pastaDados(), "temas", "sem-abrigo.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosSemAbrigo) : null;
}
