/** As ofertas de eletricidade e as tarifas da ERSE (pipeline/luz.py), em data/temas/luz.json. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Oferta, Quadro } from "./luzCalc";

export interface DadosLuz {
  atualizado: string; lido: string; url: string; potencias: number[];
  tarifas: Quadro & { nome: string; url: string }; seguinte: (Quadro & { desde: string; url: string }) | null;
  comercializadores: Record<string, { nome: string; tel?: string }>; ofertas: Oferta[];
}

let cache: DadosLuz | null | undefined;
export function dadosLuz(): DadosLuz | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "temas", "luz.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosLuz) : null;
  }
  return cache;
}
