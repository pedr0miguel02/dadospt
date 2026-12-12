/**
 * Catálogo dos indicadores do Eurostat sem página própria (catalogo/eurostat-indicadores.json),
 * lido na compilação. O browser recebe-o como ficheiro estático (/dados/eurostat-catalogo.json) e
 * as cópias dos valores em /dados/eurostat/<código>.json. Ver lib/eurostat.ts.
 *
 * Só entram os indicadores com cópia guardada (data/eurostat/<código>.json) em que Portugal tem
 * pelo menos 5 valores oficiais e o último é recente (ver entraNoSiteEU em lib/eurostat.ts); os
 * grupos ficam só com esses.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { daCopia, entraNoSiteEU, indicadoresNasListas, nomeNaLista, type CatalogoEU, type CopiaEU } from "./eurostat";

function raiz(): string {
  return process.env.DADOS_DIR ? path.resolve(process.env.DADOS_DIR, "..") : path.resolve(process.cwd(), "..");
}

let cache: CatalogoEU | null = null;
export function catalogoEurostat(): CatalogoEU {
  if (!cache) {
    const f = path.resolve(raiz(), "catalogo", "eurostat-indicadores.json");
    const c = existsSync(f)
      ? (JSON.parse(readFileSync(f, "utf-8")) as CatalogoEU)
      : { grupos: {}, indicadores: {}, unidades: {}, dimensoes: {}, categorias: {} };
    // Sem cópia guardada, o indicador não aparece (a página abriria vazia)
    const entram = Object.fromEntries(
      Object.entries(c.indicadores).filter(([codigo, ind]) => {
        const f = path.resolve(raiz(), "data", "eurostat", `${codigo}.json`);
        if (!existsSync(f)) return false;
        try {
          return entraNoSiteEU(daCopia(JSON.parse(readFileSync(f, "utf-8")) as CopiaEU, c), ind);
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
    cache = { ...c, grupos, indicadores: entram };
  }
  return cache;
}

/** Nas listas: um por grupo, com o nome, o tema e o assunto. */
export interface ItemEurostat {
  /** Código do indicador (o que abre). */
  c: string;
  /** Nome. */
  t: string;
  tema: string;
  /** Assunto (para agrupar na página do tema). */
  s: string;
  /** Texto extra para a procura (os nomes dos membros do grupo). */
  p: string;
}

export function itensEurostat(): ItemEurostat[] {
  const cat = catalogoEurostat();
  return indicadoresNasListas(cat).map(([c, i]) => ({
    c,
    t: nomeNaLista(cat, i),
    tema: i.tema,
    s: i.assunto,
    p: i.grupo ? (cat.grupos[i.grupo]?.membros ?? []).map((m) => `${cat.indicadores[m]?.nome ?? ""} ${cat.indicadores[m]?.rotulo_grupo ?? ""}`).join(" ") : "",
  }));
}

export function itensEurostatDoTema(tema: string): ItemEurostat[] {
  return itensEurostat().filter((i) => i.tema === tema);
}
