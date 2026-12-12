/**
 * O Presidente da República e os decretos da Assembleia: data/parlamento/presidente.json (dados
 * abertos da AR: diplomas aprovados e eventos das iniciativas) e os resultados das presidenciais.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { nacionais } from "./eleicoes";
import { semQuebraNoHifen } from "./texto";

export interface Decreto {
  numero: number;
  titulo: string;
  url: string | null;
  iniciativas: { id: string; tipo: string | null; nr: string }[];
  publicado: string;
  envio: string | null;
  decisao: "promulgacao" | "veto" | null;
  data: string | null;
  tribunal_constitucional?: boolean;
  nova_versao?: number;
  lei?: { nome: string; publicada: string; url: string | null };
}
export interface DadosPresidente { decretos: Decreto[]; url: string; legislatura: string; atualizado: string }

export interface AnuncioPresidencia { url: string; titulo: string; data: string; decisao: "promulgacao" | "veto"; tipo: string | null; diplomas: string[] }
export interface DadosPresidencia { anuncios: AnuncioPresidencia[]; desde: string; url: string; atualizado: string }

let cachePresidencia: DadosPresidencia | null | undefined;
/** Promulgações e vetos de diplomas do Governo anunciados pela Presidência (data/parlamento/presidencia.json). */
export function dadosPresidencia(): DadosPresidencia | null {
  if (cachePresidencia === undefined) {
    const f = path.join(process.cwd(), "..", "data", "parlamento", "presidencia.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosPresidencia) : null;
    cachePresidencia = d && d.anuncios.length
      ? { ...d, anuncios: d.anuncios.map((a) => ({ ...a, diplomas: a.diplomas.map(semQuebraNoHifen) })) }
      : null;
  }
  return cachePresidencia;
}

/** Os mandatos (posse a 9 de março, como manda a tradição desde 1986). */
export const PRESIDENTES = [
  { nome: "Marcelo Rebelo de Sousa", inicio: "2016-03-09", fim: "2026-03-09" },
  { nome: "António José Seguro", inicio: "2026-03-09", fim: null as string | null },
];
export const PRAZO_PROMULGACAO = 20; // dias (artigo 136.º da Constituição)

let cache: DadosPresidente | null | undefined;
export function dadosPresidente(): DadosPresidente | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "parlamento", "presidente.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosPresidente) : null;
    cache = d && d.decretos.length ? { ...d, decretos: d.decretos.map((x) => ({ ...x, titulo: semQuebraNoHifen(x.titulo) })) } : null;
  }
  return cache;
}

/** Quem era Presidente numa data. */
export function presidenteEm(data: string): string {
  return [...PRESIDENTES].reverse().find((p) => data >= p.inicio)?.nome ?? PRESIDENTES[0].nome;
}

export const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);

/** Os vencedores das presidenciais (a segunda volta, quando houve), com a parte dos votos válidos. */
export function eleitos(): { ano: string; data: string; nome: string; pct: number; segunda: boolean }[] {
  const lista = nacionais("presidenciais").eleicoes;
  const porAno = new Map<string, (typeof lista)[number]>();
  for (const e of lista) porAno.set(e.id.slice(0, 4), e); // a segunda volta vem depois da primeira
  return [...porAno.entries()].map(([ano, e]) => {
    const votos = Object.entries(e.total.votos);
    const validos = votos.reduce((s, [, v]) => s + v, 0);
    const [nome, v] = votos.sort((a, b) => b[1] - a[1])[0];
    return { ano, data: e.data, nome, pct: (v / validos) * 100, segunda: e.id.endsWith("-2") };
  });
}
