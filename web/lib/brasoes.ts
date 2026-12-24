/**
 * Brasões dos municípios (DGAL, Portal Autárquico): web/public/brasoes/<código>.webp, com o índice em
 * data/autarquias/brasoes.json (python -m pipeline brasoes).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface Brasao { src: string; largura: number; altura: number; pagina: string }
interface Indice { fonte: string; url: string; municipios: Record<string, { pagina: string; imagem: string; largura?: number; altura?: number }> }

let cache: Indice | null | undefined;
function indice(): Indice | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "autarquias", "brasoes.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as Indice) : null;
  }
  return cache;
}

export function brasao(codigo: string): Brasao | null {
  const m = indice()?.municipios[codigo];
  if (!m?.largura || !m.altura) return null;
  if (!existsSync(path.join(process.cwd(), "public", "brasoes", `${codigo}.webp`))) return null;
  return { src: `/brasoes/${codigo}.webp`, largura: m.largura, altura: m.altura, pagina: m.pagina };
}

/** Os códigos dos municípios com brasão. */
export function comBrasao(): Set<string> {
  return new Set(Object.entries(indice()?.municipios ?? {}).filter(([, m]) => m.largura).map(([c]) => c));
}

/** O presidente da câmara de cada município, como no Portal Autárquico (data/autarquias/presidentes.json). */
interface Presidentes { verificado: string; municipios: Record<string, { nome: string; pagina: string }> }
let cachePres: Presidentes | null | undefined;
export function presidenteCamara(codigo: string): { nome: string; pagina: string; verificado: string } | null {
  if (cachePres === undefined) {
    const f = path.join(process.cwd(), "..", "data", "autarquias", "presidentes.json");
    cachePres = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as Presidentes) : null;
  }
  const m = cachePres?.municipios[codigo];
  return m ? { ...m, verificado: cachePres!.verificado } : null;
}
