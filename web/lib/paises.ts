/**
 * Página de cada Estado-membro da UE: a ficha (sítio oficial da UE, data/paises/paises.json) e a posição do
 * país em cada indicador europeu do site (os mesmos valores da página Europa).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { indicadoresEuropeus } from "./dados";
import { PAISES_UE } from "./paisesUE";
import { periodoLongo } from "./periodos";
import type { Frequencia, Polaridade } from "./tipos";

export interface FichaPais {
  capital: string | null;
  linguas: string | null;
  adesao: string | null;
  moeda: string | null;
  euro: string | null;
  euro_texto: string | null;
  schengen: string | null;
  schengen_texto: string | null;
  superficie: number | null;
  populacao: number | null;
  ano_dados: number | null;
  sistema: string | null;
  deputados_pe: number | null;
  presidencias: string[];
  url: string;
}

let cache: { paises: Record<string, FichaPais>; atualizado: string } | null | undefined;
function fichas() {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "paises", "paises.json");
    cache = existsSync(f) ? JSON.parse(readFileSync(f, "utf-8")) : null;
  }
  return cache;
}

export function fichaPais(codigo: string): FichaPais | null {
  return fichas()?.paises[codigo] ?? null;
}

/** Um indicador europeu, com o valor de cada Estado-membro pela ordem de PAISES_UE (null sem valor). */
export interface IndicadorPais {
  slug: string;
  vista: number;
  nome: string;
  tema: string;
  unidade: string;
  casas: number;
  polaridade: Polaridade;
  periodo: string;
  medida: string | null;
  fonte: string;
  valores: (number | null)[];
  referencia: { nome: string; valor: number } | null;
}

export function indicadoresParaPaises(): IndicadorPais[] {
  return indicadoresEuropeus()
    .filter((i) => i.ambito === "UE")
    .map((i) => {
      const por = new Map(i.paises.map((p) => [p.codigo, p.valor]));
      return {
        slug: i.slug,
        vista: i.vista,
        nome: i.nome,
        tema: i.tema,
        unidade: i.unidade,
        casas: i.casas,
        polaridade: i.polaridade,
        periodo: periodoLongo(i.periodo, i.freq as Frequencia),
        medida: i.medida,
        fonte: i.fonte,
        valores: PAISES_UE.map((p) => por.get(p.codigo) ?? null),
        referencia: i.referencia ? { nome: i.referencia.nome, valor: i.referencia.valor } : null,
      };
    })
    .filter((i) => i.valores.filter((v) => v !== null).length >= 20);
}

/** Lugar de um valor entre os países com valor (1.º é o mais alto; empates partilham o lugar). */
export function lugar(valores: (number | null)[], k: number): { lugar: number; de: number } | null {
  const v = valores[k];
  if (v === null || v === undefined) return null;
  const com = valores.filter((x): x is number => x !== null);
  return { lugar: 1 + com.filter((x) => x > v).length, de: com.length };
}

/** O lugar do lado bom: 1.º é o melhor (só para indicadores em que mais ou menos é claramente melhor). */
export function lugarBom(ind: IndicadorPais, k: number): number | null {
  const l = lugar(ind.valores, k);
  if (!l) return null;
  if (ind.polaridade === "mais_melhor") return l.lugar;
  if (ind.polaridade === "menos_melhor") {
    const v = ind.valores[k]!;
    return 1 + ind.valores.filter((x) => x !== null && x < v).length;
  }
  return null;
}
