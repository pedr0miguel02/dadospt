/**
 * Os preços dos combustíveis em cada posto (DGEG), em data/autarquias/combustiveis.json
 * (pipeline/combustiveis.py). Os preços ficam como a DGEG os publica, cada um com a sua data e hora.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface Posto {
  id: number; n: string; m: string; mor: string; loc: string; cp: string; mun: string; c: string; lat: number; lon: number;
  /** {combustível: [preço em euros por litro, "AAAA-MM-DD HH:MM"]} */
  p: Record<string, [number, string]>;
}
export interface DadosCombustiveis { combustiveis: Record<string, string>; fonte: string; url: string; atualizado: string; postos: Posto[] }

let cache: DadosCombustiveis | null | undefined;
export function dadosCombustiveis(): DadosCombustiveis | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "autarquias", "combustiveis.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosCombustiveis) : null;
    cache = d && d.postos.length ? d : null;
  }
  return cache;
}

/** Os combustíveis pela ordem em que aparecem no site (os mais procurados primeiro). */
export const ORDEM_COMBUSTIVEIS = ["gasoleo", "gasolina95", "gasoleo_especial", "gasolina95_especial", "gasolina98", "gasolina98_especial", "gpl"];
