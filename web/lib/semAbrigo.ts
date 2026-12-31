import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { ConcelhosSemAbrigo, DadosSemAbrigo } from "./semAbrigoTipos";

export function dadosSemAbrigo(): DadosSemAbrigo | null {
  const f = path.join(pastaDados(), "temas", "sem-abrigo.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosSemAbrigo) : null;
}
export function concelhosSemAbrigo(): ConcelhosSemAbrigo | null {
  const f = path.join(pastaDados(), "temas", "sem-abrigo-concelhos.json");
  if (!existsSync(f)) return null;
  const { ficheiros, anos, concelhos } = JSON.parse(readFileSync(f, "utf-8")) as ConcelhosSemAbrigo;
  return { ficheiros, anos, concelhos };
}
