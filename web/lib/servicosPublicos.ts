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

/** «2ª a 6ª das 09:00h às 16:00h Sábado: encerrado» → «2.ª a 6.ª das 09:00 às 16:00; sábado: encerrado». Só muda a pontuação. */
export const horarioEscrito = (h: string) =>
  h
    .replace(/(\d),?\s?º/g, "$1.º")
    .replace(/(\d)\s?ª\s?(?=[ae])/g, "$1.ª ")
    .replace(/(\d)\s?ª/g, "$1.ª")
    .replace(/(\d{2}:\d{2})\s?h\b/g, "$1")
    .replace(/\s+-\s+(?=(1\.º )?s[áa]bado)/gi, "; ")
    .replace(/(\d{2}h?)\s+s[áa]bados?:?\s+(?=encerrado|\d)/gi, "$1; sábado: ")
    .replace(/\bSábado/g, "sábado")
    .replace(/^sábado/, "Sábado")
    .replace(/;\s*,\s*/g, "; ")
    .replace(/(\d)às/g, "$1 às")
    .replace(/[\s,;]+$/, "");

/** «Dr, Mateus, nº 2» → «Dr. Mateus, n.º 2»: a lista da ARTE traz vírgulas no lugar dos pontos das abreviaturas. */
export const moradaEscrita = (m: string) => m.replace(/\b(Av|Dr|Dra|Eng|Prof|Arq|Gen|Cap|Sto|Sta|Pe),\s/g, "$1. ").replace(/(^|[\s,(-])n\.?\s?[º°]\.?,?\s?(?=\d)/gi, "$1n.º ");

let cache: DadosServicos | null | undefined;
export function dadosServicos(): DadosServicos | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "autarquias", "servicos-publicos.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosServicos) : null;
    cache = d && { ...d, pontos: d.pontos.map((p) => ({ ...p, h: horarioEscrito(p.h ?? ""), m: moradaEscrita(p.m ?? "") })) };
  }
  return cache;
}

/** Os balcões de um concelho, com as Lojas primeiro. */
export function servicosDoConcelho(codigo: string): PontoServico[] {
  return (dadosServicos()?.pontos ?? []).filter((p) => p.c === codigo).sort((a, b) => (a.t === b.t ? a.n.localeCompare(b.n, "pt") : a.t === "loja" ? -1 : 1));
}

/** A parte do mapa (continente, Açores ou Madeira) pelo código do concelho. */
export const regiaoDoConcelho = (codigo: string) => (codigo.startsWith("4") ? "20" : codigo.startsWith("31") || codigo.startsWith("32") ? "30" : "11");
