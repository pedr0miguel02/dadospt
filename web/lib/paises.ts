/**
 * Página de cada Estado-membro da UE: a ficha (sítio oficial da UE, data/paises/paises.json) e a posição do
 * país em cada indicador europeu do site (os mesmos valores da página Europa).
 */
import "server-only";

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { indicadoresEuropeus, lerSerie } from "./dados";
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
  /** O texto do sistema político da ficha da UE (forma de governo, divisão do território). */
  sistema_texto?: string | null;
  comissario?: string | null;
  comissario_pasta?: string | null;
  cese?: number | null;
  comite_regioes?: number | null;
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

/** "Portugal e o país": comércio de bens com Portugal (INE) e residentes de cada lado (Eurostat). */
export interface LigacoesPais {
  comercio: {
    anos: { ano: string; exportacoes: number; importacoes: number }[];
    ano: string;
    exportacoes: number;
    importacoes: number;
    /** Lugar do país entre os destinos das exportações e as origens das importações portuguesas nesse ano. */
    lugarExportacoes: number;
    lugarImportacoes: number;
    parceiros: number;
    url: string;
  } | null;
  residentes: {
    portugueses: [string, number] | null;
    doPais: [string, number] | null;
    url: string;
  } | null;
}

/** O código ISO das séries do comércio do INE (o Eurostat usa EL para a Grécia). */
const iso = (codigo: string) => (codigo === "EL" ? "gr" : codigo.toLowerCase());

let rankingComercio: Map<string, { exp: Map<string, number>; imp: Map<string, number> }> | null = null;
/** Valor de cada parceiro em cada ano, para o lugar entre os destinos e as origens (lido uma vez). */
function valoresParceiros(ano: string) {
  rankingComercio ??= new Map();
  if (!rankingComercio.has(ano)) {
    const pasta = path.join(process.cwd(), "..", "data", "series");
    const exp = new Map<string, number>();
    const imp = new Map<string, number>();
    for (const f of readdirSync(pasta)) {
      const m = /^pt\.economia\.(exportacoes|importacoes)-bens\.paises\.([a-z]{2})\.json$/.exec(f);
      if (!m) continue;
      const s = lerSerie(f.slice(0, -5));
      const o = s?.observacoes.find((x) => x.periodo === ano && x.valor !== null);
      if (o) (m[1] === "exportacoes" ? exp : imp).set(m[2], o.valor as number);
    }
    rankingComercio.set(ano, { exp, imp });
  }
  return rankingComercio.get(ano)!;
}

export function ligacoesPais(codigo: string): LigacoesPais {
  if (codigo === "PT") return { comercio: null, residentes: null };
  const e = lerSerie(`pt.economia.exportacoes-bens.paises.${iso(codigo)}`);
  const i = lerSerie(`pt.economia.importacoes-bens.paises.${iso(codigo)}`);
  let comercio: LigacoesPais["comercio"] = null;
  if (e && i) {
    const imp = new Map(i.observacoes.filter((o) => o.valor !== null).map((o) => [o.periodo, o.valor as number]));
    const anos = e.observacoes
      .filter((o) => o.valor !== null && imp.has(o.periodo))
      .map((o) => ({ ano: o.periodo, exportacoes: o.valor as number, importacoes: imp.get(o.periodo)! }));
    const u = anos[anos.length - 1];
    if (u) {
      const p = valoresParceiros(u.ano);
      const lugar = (m: Map<string, number>, v: number) => [...m.values()].filter((x) => x > v).length + 1;
      comercio = {
        anos: anos.slice(-15),
        ano: u.ano,
        exportacoes: u.exportacoes,
        importacoes: u.importacoes,
        lugarExportacoes: lugar(p.exp, u.exportacoes),
        lugarImportacoes: lugar(p.imp, u.importacoes),
        parceiros: Math.max(p.exp.size, p.imp.size),
        url: e.fonte.url ?? "",
      };
    }
  }
  const f = path.join(process.cwd(), "..", "data", "paises", "residentes.json");
  let residentes: LigacoesPais["residentes"] = null;
  if (existsSync(f)) {
    const r = JSON.parse(readFileSync(f, "utf-8")) as { url: string; portugueses_no_pais: Record<string, [string, number]>; do_pais_em_portugal: Record<string, [string, number]> };
    const pt = r.portugueses_no_pais[codigo] ?? null;
    const ca = r.do_pais_em_portugal[codigo] ?? null;
    if (pt || ca) residentes = { portugueses: pt, doPais: ca, url: r.url };
  }
  return { comercio, residentes };
}

/** Há imagens de satélite do país (public/paises/satelite, scripts/extras-paises.py)? */
export function temSatelite(codigo: string): boolean {
  const pasta = path.join(process.cwd(), "public", "paises", "satelite");
  return existsSync(path.join(pasta, `${codigo}-dia.webp`)) && existsSync(path.join(pasta, `${codigo}-noite.webp`));
}

/** Alguns números de cada país (Eurostat, data/paises/numeros.json): o valor, o de Portugal e o lugar na UE. */
export interface NumeroPais { chave: string; nome: string; ano: string; valor: number; pt: number | null; lugar: number; de: number; url: string }

let cacheNumeros: { series: Record<string, { nome: string; url: string; valores: Record<string, [string, number]> }> } | null | undefined;
export function numerosPais(codigo: string): NumeroPais[] {
  if (cacheNumeros === undefined) {
    const f = path.join(process.cwd(), "..", "data", "paises", "numeros.json");
    cacheNumeros = existsSync(f) ? JSON.parse(readFileSync(f, "utf-8")) : null;
  }
  if (!cacheNumeros) return [];
  return Object.entries(cacheNumeros.series).flatMap(([chave, s]) => {
    const v = s.valores[codigo];
    if (!v) return [];
    const todos = Object.values(s.valores).map((x) => x[1]);
    return [{
      chave, nome: s.nome, ano: v[0], valor: v[1], pt: s.valores.PT?.[1] ?? null,
      lugar: todos.filter((x) => x > v[1]).length + 1, de: todos.length, url: s.url,
    }];
  });
}
