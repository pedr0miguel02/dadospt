/**
 * As praias com Bandeira Azul do continente (data/autarquias/praias.json, gravado por pipeline/pipeline/praias.py a
 * partir dos dados abertos do Turismo de Portugal, CC BY 4.0).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { Praia } from "./praiasTipos";

export interface DadosPraias { fonte: string; pagina: string; licenca: string; praias: Praia[]; atualizado: string; verificado: string }

let cache: DadosPraias | null | undefined;
export function dadosPraias(): DadosPraias | null {
  if (cache === undefined) {
    const f = path.join(pastaDados(), "autarquias", "praias.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosPraias) : null;
    if (cache && !cache.praias?.length) cache = null;
  }
  return cache;
}
