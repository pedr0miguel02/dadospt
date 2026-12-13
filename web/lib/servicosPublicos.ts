/**
 * Lojas do Cidadão e Espaços Cidadão (data/autarquias/servicos-publicos.json, da ARTE em dados.gov.pt;
 * ver pipeline/servicos_publicos.py).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface PontoServico {
  t: "loja" | "espaco";
  n: string;
  c: string;
  loc: string;
  m: string;
  h: string;
  s: boolean;
  lat?: number;
  lon?: number;
  a?: number;
  e?: string[];
}

export interface DadosServicos {
  pontos: PontoServico[];
  entidades: Record<string, string>;
  fonte: string;
  licenca: string;
  url: string;
  atualizado: string;
}

let cache: DadosServicos | null | undefined;
export function dadosServicos(): DadosServicos | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "autarquias", "servicos-publicos.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosServicos) : null;
  }
  return cache;
}

/** Os balcões de um concelho, com as Lojas primeiro. */
export function servicosDoConcelho(codigo: string): PontoServico[] {
  return (dadosServicos()?.pontos ?? []).filter((p) => p.c === codigo).sort((a, b) => (a.t === b.t ? a.n.localeCompare(b.n, "pt") : a.t === "loja" ? -1 : 1));
}

/** A parte do mapa (continente, Açores ou Madeira) pelo código do concelho. */
export const regiaoDoConcelho = (codigo: string) => (codigo.startsWith("4") ? "20" : codigo.startsWith("31") || codigo.startsWith("32") ? "30" : "11");
