/**
 * Catálogos dos indicadores do Banco de Portugal (catalogo/bportugal-indicadores.json) e de outras
 * fontes (catalogo/fontes-indicadores.json) sem página própria, lidos na compilação. O browser recebe-o como ficheiro
 * estático (/dados/bportugal-catalogo.json) e as cópias dos valores em /dados/bportugal/<série>.json.
 * Ver lib/bportugal.ts.
 *
 * Só entram as séries com cópia guardada (data/bportugal/<série>.json) com pelo menos 5 valores e o
 * último recente (entraNoSiteBP); os grupos ficam só com essas.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { entraNoSiteBP, indicadoresNasListasBP, nomeNaListaBP, type CatalogoBP, type CopiaBP } from "./bportugal";
import type { ItemEurostat } from "./catalogoEurostat";

function raiz(): string {
  return process.env.DADOS_DIR ? path.resolve(process.env.DADOS_DIR, "..") : path.resolve(process.cwd(), "..");
}

const cache = new Map<string, CatalogoBP>();
/** Catálogo de séries (Banco de Portugal ou outras fontes) com as que entram no site. */
function catalogoDeSeries(ficheiro: string, pasta: string): CatalogoBP {
  let r = cache.get(ficheiro);
  if (!r) {
    const f = path.resolve(raiz(), "catalogo", ficheiro);
    const c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as CatalogoBP) : { grupos: {}, indicadores: {}, unidades: {} };
    const entram = Object.fromEntries(
      Object.entries(c.indicadores).filter(([serie]) => {
        const g = path.resolve(raiz(), "data", pasta, `${serie}.json`);
        if (!existsSync(g)) return false;
        try {
          return entraNoSiteBP(JSON.parse(readFileSync(g, "utf-8")) as CopiaBP);
        } catch {
          return false;
        }
      }),
    );
    const grupos = Object.fromEntries(
      Object.entries(c.grupos)
        .map(([g, x]) => [g, { ...x, membros: x.membros.filter((m) => entram[m]) }] as const)
        .filter(([, x]) => x.membros.length > 0),
    );
    r = { ...c, grupos, indicadores: entram };
    cache.set(ficheiro, r);
  }
  return r;
}

export function catalogoBPortugal(): CatalogoBP {
  return catalogoDeSeries("bportugal-indicadores.json", "bportugal");
}

/** Os do BCE, da Comissão Europeia, do SNS, da OCDE e do Banco Mundial (catalogo/fontes-indicadores.json). */
export function catalogoFontes(): CatalogoBP {
  return catalogoDeSeries("fontes-indicadores.json", "fontes");
}

function itensDe(cat: CatalogoBP): ItemEurostat[] {
  return indicadoresNasListasBP(cat).map(([c, i]) => ({
    c,
    t: nomeNaListaBP(cat, i),
    tema: i.tema,
    s: i.assunto,
    p: i.grupo ? (cat.grupos[i.grupo]?.membros ?? []).map((m) => `${cat.indicadores[m]?.nome ?? ""} ${cat.indicadores[m]?.rotulo_grupo ?? ""}`).join(" ") : "",
  }));
}

export function itensBPortugal(): ItemEurostat[] {
  return itensDe(catalogoBPortugal());
}

export function itensBPortugalDoTema(tema: string): ItemEurostat[] {
  return itensBPortugal().filter((i) => i.tema === tema);
}

export function itensFontes(): ItemEurostat[] {
  return itensDe(catalogoFontes());
}

export function itensFontesDoTema(tema: string): ItemEurostat[] {
  return itensFontes().filter((i) => i.tema === tema);
}
