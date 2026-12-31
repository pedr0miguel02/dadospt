import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { CategoriaFiltro, FiltroFonte, FiltrosIndicador } from "./filtrosTipos";
import { nomeGeo } from "./eurostat";
import { nomeCategoriaINE, periodoDoSite, rotuloCodigoPeriodo } from "./ine";
import { periodoLongo } from "./periodos";
import { frequenciaDoPeriodo } from "./eurostat";
import type { Ponto } from "./tipos";

type Cru = Record<string, {
  dataset?: string; fixos?: Record<string, string>; escala?: number; varcd?: string; base?: Record<string, string>; territorio?: number;
  filtros: { id?: string; num?: number; nome: string; categorias: (string | number)[][]; periodo?: string; valores?: (number | null)[]; ue?: (number | null)[] }[];
}>;

type Ficheiro = "eurostat" | "eurostat-base" | "ine" | "bportugal";
const cache: Partial<Record<Ficheiro, Cru>> = {};
function ler(nome: Ficheiro): Cru {
  if (!cache[nome]) {
    const f = path.join(process.cwd(), "..", "data", "filtros", `${nome}.json`);
    cache[nome] = existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as Cru) : {};
  }
  return cache[nome]!;
}

const textoEU = (p: string) => { const f = frequenciaDoPeriodo(p); return f ? periodoLongo(p, f) : p; };

const naEscala = (valores: (number | null)[], escala = 1) => valores.map((v) => (v === null ? null : v * escala));

function doEurostat(eu: Cru[string]): FiltrosIndicador {
  return {
    origem: { tipo: "eurostat", dataset: eu.dataset!, fixos: eu.fixos ?? {}, escala: eu.escala ?? 1 },
    filtros: eu.filtros.map((f): FiltroFonte => ({
      id: f.id!, nome: f.nome,
      categorias: f.categorias.map((c): CategoriaFiltro => {
        const nome = String(c[1]);
        return { cod: String(c[0]), nome: nome.startsWith("@") ? nomeGeo(nome.slice(1)) : nome, ...(c[2] ? { grupo: String(c[2]) } : {}) };
      }),
      ...(f.periodo && f.valores ? { ultimo: { periodo: textoEU(f.periodo), valores: naEscala(f.valores, eu.escala), ...(f.ue ? { ue: naEscala(f.ue, eu.escala) } : {}) } } : {}),
    })),
  };
}

/** Os filtros dos indicadores do Eurostat sem página própria, tirados das bases de dados completas. */
export const codigosEurostatBase = (): string[] => Object.keys(ler("eurostat-base"));
export const filtrosEurostatBase = (codigo: string): FiltrosIndicador | null => { const f = ler("eurostat-base")[codigo]; return f ? doEurostat(f) : null; };

/** Os filtros da fonte de um indicador com página própria, ou null quando a fonte só publica o que a página já mostra. */
export function filtrosDoIndicador(slug: string, pontos: Ponto[] = []): FiltrosIndicador | null {
  const eu = ler("eurostat")[slug];
  if (eu) return doEurostat(eu);
  const bp = ler("bportugal")[slug];
  if (bp && existsSync(path.join(process.cwd(), "..", "data", "filtros", `bp-${slug}.json`))) {
    return {
      origem: { tipo: "bportugal", ficheiro: `/dados/filtros/${slug}.json`, series: Object.fromEntries(bp.filtros.flatMap((f) => f.categorias.map((c) => [`${f.id}.${c[0]}`, String(c[2])]))) },
      filtros: bp.filtros.map((f): FiltroFonte => ({ id: f.id!, nome: f.nome, categorias: f.categorias.map((c): CategoriaFiltro => ({ cod: String(c[0]), nome: String(c[1]).replace("Todos(as)", "Todos").replace("Todos os Países", "Todos os países") })) })),
    };
  }
  const ine = ler("ine")[slug];
  if (!ine) return null;
  // Milhares na fonte e unidades na página (ou o contrário): o fator é a razão entre os dois no mesmo período
  const fator = (f: Cru[string]["filtros"][number]): number | null => {
    const p = f.periodo ? periodoDoSite(f.periodo, "") : null;
    const i = f.categorias.findIndex((c) => String(c[0]) === ine.base?.[String(f.num)]);
    const v = f.valores?.[i], da = p ? pontos.find((x) => x[0] === p.periodo)?.[1] : null;
    if (!v || !da) return pontos.length ? null : 1;
    const e = Math.log10(da / v);
    return Math.abs(e - Math.round(e)) < 0.02 ? 10 ** Math.round(e) : null;
  };
  return {
    origem: { tipo: "ine", varcd: ine.varcd!, base: ine.base ?? {}, territorio: ine.territorio ?? 0 },
    filtros: ine.filtros.map((f): FiltroFonte => ({
      id: String(f.num), nome: f.nome,
      categorias: f.categorias.map((c): CategoriaFiltro => ({ cod: String(c[0]), nome: nomeCategoriaINE(String(c[1])), nivel: Number(c[2] ?? 0) })),
      // Sem correspondência com os valores da página (outra unidade), não se mostra o último valor por categoria
      ...(f.periodo && f.valores && fator(f) ? { ultimo: { periodo: rotuloCodigoPeriodo(f.periodo), valores: f.valores.map((v) => (v === null ? null : v * fator(f)!)) } } : {}),
    })),
  };
}

/** Os indicadores do Banco de Portugal com as séries de cada categoria guardadas (app/dados/filtros). */
export function slugsBportugal(): string[] {
  return Object.keys(ler("bportugal")).filter((s) => existsSync(path.join(process.cwd(), "..", "data", "filtros", `bp-${s}.json`)));
}
export const seriesBportugal = (slug: string): string => readFileSync(path.join(process.cwd(), "..", "data", "filtros", `bp-${slug}.json`), "utf8");
