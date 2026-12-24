/**
 * Indicadores do Eurostat sem página própria no site (/indicadores/eurostat?c=<código>).
 *
 * A lista, com os nomes em português, está em catalogo/eurostat-indicadores.json (servida em
 * /dados/eurostat-catalogo.json); as cópias dos valores, feitas pelo pipeline
 * (python -m pipeline eurostat), em /dados/eurostat/<código>.json. Cada página mostra a cópia
 * logo que abre e confirma no Eurostat, com um só pedido, se já há períodos mais recentes; as
 * listas mostram só a cópia.
 *
 * Valores: só os oficiais. Os que o Eurostat marca como estimativa, previsão ou valor imputado
 * por ele não se mostram nos países; nas médias europeias mostram-se marcados como estimativa
 * (como nas páginas do site).
 */
import { nomePais } from "./paisesMundo";
import type { Frequencia, Polaridade, Ponto, SerieCliente } from "./tipos";

export interface IndicadorEU {
  /** O que o indicador mede, em linguagem simples (subtítulo da página). */
  explicacao?: string;
  /** Tabela principal do Eurostat (ex.: sdg_01_10)… */
  tabela?: string;
  /** … ou consulta a uma base de dados, com os filtros e o primeiro período. */
  dataset?: string;
  filtros?: Record<string, string | string[]>;
  desde?: string;
  nome: string;
  tema: string;
  assunto: string;
  polaridade?: Polaridade;
  /** Escolha com que a página abre, por dimensão. */
  omissao?: Record<string, string>;
  /** Categorias que não se mostram, por dimensão. */
  sem?: Record<string, string[]>;
  /** Indicadores que aparecem nas listas como um só, com uma escolha na página. */
  grupo?: string;
  rotulo_grupo?: string;
  unidade?: string;
  casas?: number;
}

export interface CatalogoEU {
  grupos: Record<string, { nome: string; escolha: string; membros: string[] }>;
  indicadores: Record<string, IndicadorEU>;
  unidades: Record<string, string>;
  dimensoes: Record<string, string>;
  categorias: Record<string, string>;
  /** O mesmo indicador no INE, com valores por região (código e nome no INE); ver /dados/mapa. */
  territorio?: Record<string, { c: string; nome: string }>;
  /** Os que têm filtros tirados da base de dados completa do Eurostat (/dados/filtros/eu-<código>.json). */
  comFiltros?: string[];
}

export interface CopiaEU {
  titulo: string;
  atualizado: string;
  dimensoes: { id: string; nome: string; categorias: [string, string][] }[];
  valores: (number | null)[] | Record<string, number>;
  estados: Record<string, string>;
  codigo: string;
  fonte: string;
  lido: string;
}

export interface DimEU {
  id: string;
  nome: string;
  categorias: { cod: string; nome: string }[];
}

/** Os valores de um indicador, por escolha nas dimensões e por país. */
export interface TabelaEU {
  titulo: string;
  fonte: string;
  /** Dimensões com escolha (sem o país e o período). */
  dims: DimEU[];
  paises: string[];
  periodos: string[];
  freq: Frequencia;
  /** chave (códigos das dimensões, pela ordem, e o país) → período → [valor, sinais]. */
  celulas: Map<string, Map<string, [number, string]>>;
  /** Última atualização no Eurostat (AAAA-MM-DD). */
  atualizado: string;
  /** Lido no Eurostat neste momento (e não só a cópia guardada). */
  aoVivo: boolean;
}

export const URL_CATALOGO_EU = "/dados/eurostat-catalogo.json";
const BASE = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data";
const PAISES_UE = ["BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU",
  "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE"];
const AGREGADOS = ["EU27_2020", "EA21", "EA20", "EA"];
const ESPERA_EUROSTAT = 12_000;

export const urlIndicadorEU = (codigo: string) => `/indicadores/eurostat?c=${encodeURIComponent(codigo)}`;
export const urlNoEurostat = (fonte: string) => `https://ec.europa.eu/eurostat/databrowser/view/${fonte}/default/table?lang=en`;
export const eAgregado = (geo: string) => /^(EU|EA)/.test(geo);

export function nomeGeo(geo: string): string {
  if (geo.startsWith("EU")) return "União Europeia";
  if (geo.startsWith("EA")) return "Zona Euro";
  if (geo === "EL") return "Grécia";
  if (geo === "UK") return "Reino Unido";
  return nomePais(geo);
}

// ---------------------------------------------------------------------------------------------
// Leitura

let catalogo: Promise<CatalogoEU> | null = null;
export function carregarCatalogoEU(): Promise<CatalogoEU> {
  catalogo ??= fetch(URL_CATALOGO_EU).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json() as Promise<CatalogoEU>;
  }).catch((e) => { catalogo = null; throw e; });
  return catalogo;
}

const copias = new Map<string, Promise<TabelaEU | null>>();
/** A cópia guardada no site (null se não houver). */
export function lerCopiaEU(codigo: string, cat: CatalogoEU): Promise<TabelaEU | null> {
  let p = copias.get(codigo);
  if (!p) {
    p = fetch(`/dados/eurostat/${encodeURIComponent(codigo)}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<CopiaEU>) : null))
      .then((c) => (c ? daCopia(c, cat) : null))
      .catch(() => null);
    copias.set(codigo, p);
  }
  return p;
}

export function frequenciaDoPeriodo(p: string): Frequencia | null {
  if (/^\d{4}$/.test(p)) return "anual";
  if (/^\d{4}-\d{2}$/.test(p)) return "mensal";
  if (/^\d{4}-Q[1-4]$/.test(p)) return "trimestral";
  if (/^\d{4}-S[12]$/.test(p)) return "semestral";
  return null;
}

function traduzir(cat: CatalogoEU, id: string, cod: string, rotulo: string): string {
  if (id === "unit") return cat.unidades[rotulo] ?? rotulo;
  return cat.categorias[rotulo] ?? cat.categorias[cod] ?? rotulo;
}

/** Converte um documento com dimensões, valores por posição e sinais (cópia ou JSON-stat). */
function construir(
  titulo: string, fonte: string, atualizado: string,
  dims: { id: string; nome: string; cats: [string, string][] }[],
  valor: (i: number) => number | null | undefined, total: number, estados: Record<string, string>,
  cat: CatalogoEU, aoVivo: boolean,
): TabelaEU {
  const tamanhos = dims.map((d) => d.cats.length);
  const iGeo = dims.findIndex((d) => d.id === "geo");
  const iTempo = dims.findIndex((d) => d.id === "time");
  // A frequência não é uma escolha (cada indicador tem uma só)
  const outras = dims.map((d, i) => ({ d, i })).filter(({ d }) => d.id !== "geo" && d.id !== "time" && d.id !== "freq");
  const celulas = new Map<string, Map<string, [number, string]>>();
  const coords = new Array<number>(dims.length);
  for (let n = 0; n < total; n++) {
    const v = valor(n);
    if (v === null || v === undefined) continue;
    let resto = n;
    for (let k = dims.length - 1; k >= 0; k--) {
      coords[k] = resto % tamanhos[k];
      resto = Math.floor(resto / tamanhos[k]);
    }
    const chave = [...outras.map(({ d, i }) => d.cats[coords[i]][0]), dims[iGeo].cats[coords[iGeo]][0]].join("|");
    let m = celulas.get(chave);
    if (!m) celulas.set(chave, (m = new Map()));
    m.set(dims[iTempo].cats[coords[iTempo]][0], [v, estados[String(n)] ?? ""]);
  }
  const periodos = dims[iTempo].cats.map(([c]) => c).sort();
  return {
    titulo,
    fonte,
    dims: outras
      .map(({ d }) => ({ id: d.id, nome: cat.dimensoes[d.nome] ?? d.nome, categorias: d.cats.map(([c, l]) => ({ cod: c, nome: traduzir(cat, d.id, c, l) })) })),
    paises: dims[iGeo].cats.map(([c]) => c),
    periodos,
    freq: frequenciaDoPeriodo(periodos[periodos.length - 1] ?? "") ?? "anual",
    celulas,
    atualizado,
    aoVivo,
  };
}

export function daCopia(c: CopiaEU, cat: CatalogoEU): TabelaEU {
  const dims = c.dimensoes.map((d) => ({ id: d.id, nome: d.nome, cats: d.categorias }));
  const total = dims.reduce((t, d) => t * d.cats.length, 1);
  const v = c.valores;
  const valor = Array.isArray(v) ? (i: number) => v[i] : (i: number) => v[String(i)];
  return construir(c.titulo, c.fonte, (c.atualizado || "").slice(0, 10), dims, valor, total, c.estados ?? {}, cat, false);
}

interface JSONStat {
  label?: string;
  updated?: string;
  id: string[];
  size: number[];
  dimension: Record<string, { label?: string; category: { index: Record<string, number>; label?: Record<string, string> } }>;
  value: Record<string, number | null> | (number | null)[];
  status?: Record<string, string>;
}

function doJSONStat(doc: JSONStat, fonte: string, cat: CatalogoEU): TabelaEU {
  const dims = doc.id.map((id) => {
    const c = doc.dimension[id].category;
    const cats = Object.entries(c.index).sort((a, b) => a[1] - b[1]).map(([k]) => [k, c.label?.[k] ?? k] as [string, string]);
    return { id, nome: doc.dimension[id].label ?? id, cats };
  });
  const total = doc.size.reduce((t, x) => t * x, 1);
  const v = doc.value;
  const valor = Array.isArray(v) ? (i: number) => v[i] : (i: number) => v[String(i)];
  const estados: Record<string, string> = {};
  for (const [k, s] of Object.entries(doc.status ?? {})) {
    const sinais = s.split("|")[0].replace(/[^bpefi]/g, "");
    if (sinais) estados[k] = sinais;
  }
  return construir(doc.label ?? "", fonte, (doc.updated ?? "").slice(0, 10), dims, valor, total, estados, cat, true);
}

/** Junta os valores mais recentes (lidos no Eurostat) aos da cópia. */
function juntar(copia: TabelaEU, novo: TabelaEU): TabelaEU {
  const celulas = new Map([...copia.celulas].map(([k, m]) => [k, new Map(m)]));
  for (const [k, m] of novo.celulas) {
    let destino = celulas.get(k);
    if (!destino) celulas.set(k, (destino = new Map()));
    for (const [p, x] of m) destino.set(p, x);
  }
  const periodos = [...new Set([...copia.periodos, ...novo.periodos])].sort();
  return { ...copia, celulas, periodos, atualizado: novo.atualizado || copia.atualizado, aoVivo: true };
}

/** O pedido ao Eurostat dos períodos desde `desde` (só os países da UE e as médias europeias). */
function urlVivo(ind: IndicadorEU, desde: string): string {
  const p = new URLSearchParams({ lang: "EN", sinceTimePeriod: desde });
  for (const [k, v] of Object.entries(ind.filtros ?? {})) for (const x of Array.isArray(v) ? v : [v]) p.append(k, x);
  for (const g of [...PAISES_UE, ...AGREGADOS]) p.append("geo", g);
  return `${BASE}/${ind.tabela ?? ind.dataset}?${p.toString()}`;
}

/**
 * Confirma no Eurostat o último período da cópia e os seguintes (um só pedido): devolve a cópia com
 * os valores mais recentes, ou a própria cópia se o Eurostat não responder a tempo.
 */
export async function atualizarEU(ind: IndicadorEU, copia: TabelaEU, cat: CatalogoEU, sinal?: AbortSignal): Promise<TabelaEU> {
  const desde = copia.periodos[copia.periodos.length - 1];
  if (!desde) return copia;
  const ac = new AbortController();
  const fim = setTimeout(() => ac.abort(), ESPERA_EUROSTAT);
  sinal?.addEventListener("abort", () => ac.abort());
  try {
    const r = await fetch(urlVivo(ind, desde), { signal: ac.signal });
    if (!r.ok) return copia;
    const doc = (await r.json()) as JSONStat;
    if (!doc.dimension?.geo || !doc.dimension?.time) return copia;
    return juntar(copia, doJSONStat(doc, copia.fonte, cat));
  } catch {
    return copia;
  } finally {
    clearTimeout(fim);
  }
}

// ---------------------------------------------------------------------------------------------
// Escolhas e séries

export type EscolhasEU = Record<string, string>;

/** As categorias que se mostram numa dimensão (sem as que o catálogo tira). */
export function categoriasVisiveis(d: DimEU, ind: IndicadorEU): DimEU["categorias"] {
  const fora = new Set(ind.sem?.[d.id] ?? []);
  return d.categorias.filter((c) => !fora.has(c.cod));
}

/** A escolha com que a página abre: a do catálogo; senão, o total, ambos os sexos ou a percentagem. */
export function escolhasPorOmissao(t: TabelaEU, ind: IndicadorEU): EscolhasEU {
  const e: EscolhasEU = {};
  for (const d of t.dims) {
    const cats = categoriasVisiveis(d, ind);
    const cods = cats.map((c) => c.cod);
    const pedida = ind.omissao?.[d.id];
    e[d.id] = pedida && cods.includes(pedida) ? pedida
      : cods.find((c) => c === "TOTAL" || c === "T")
        ?? (d.id === "unit" ? cods.find((c) => /^PC(_|$)/.test(c)) : undefined)
        ?? cods[0];
  }
  return e;
}

const chaveDe = (t: TabelaEU, e: EscolhasEU, geo: string) => [...t.dims.map((d) => e[d.id]), geo].join("|");

/** Valores de um país para a escolha: os estimados, previstos ou imputados pelo Eurostat só nas médias europeias. */
export function pontosDe(t: TabelaEU, e: EscolhasEU, geo: string): { pontos: Ponto[]; estimados: string[]; quebras: string[] } {
  const m = t.celulas.get(chaveDe(t, e, geo));
  const pontos: Ponto[] = [];
  const estimados: string[] = [];
  const quebras: string[] = [];
  if (!m) return { pontos, estimados, quebras };
  for (const p of t.periodos) {
    const x = m.get(p);
    if (!x) continue;
    const [v, s] = x;
    const estimado = /[efi]/.test(s);
    if (estimado && !eAgregado(geo)) continue;
    if (estimado) estimados.push(p);
    if (s.includes("b")) quebras.push(p);
    pontos.push([p, v, s.includes("p") ? 1 : 0]);
  }
  return { pontos, estimados, quebras };
}

/** Unidade, casas decimais e tipo de comparação da escolha. */
export function medidaDe(t: TabelaEU, e: EscolhasEU, ind: IndicadorEU) {
  const unit = t.dims.find((d) => d.id === "unit");
  const codUnidade = unit ? e.unit : (typeof ind.filtros?.unit === "string" ? ind.filtros.unit : "");
  const unidade = ind.unidade ?? unit?.categorias.find((c) => c.cod === e.unit)?.nome ?? "";
  // Taxas de variação: homóloga (face ao mesmo período do ano anterior) ou face ao período anterior
  const deTaxa = /PCH|RCH/.test(codUnidade ?? "");
  const homologa = deTaxa && /PCH_SM|RCH_A|M12|Q4|PD_PCH_SM/.test(codUnidade ?? "");
  let casas = ind.casas;
  if (casas === undefined) {
    // As casas com que o Eurostat publica os valores de Portugal (no máximo 2)
    const pt = t.celulas.get(chaveDe(t, e, "PT"));
    let max = 0;
    for (const [v] of pt?.values() ?? []) {
      const d = (String(v).split(".")[1] ?? "").length;
      if (d > max) max = d;
    }
    casas = Math.min(2, max);
    if (/^%|pontos percentuais/.test(unidade) && casas === 0) casas = 1;
  }
  return { unidade, casas, deTaxa, homologa };
}

/** Consulta com valores ajustados de sazonalidade. */
function ajustada(ind: IndicadorEU): boolean {
  const s = ind.filtros?.s_adj;
  return typeof s === "string" && /^(SA|SCA)$/.test(s);
}

/** Série de um país para os gráficos e as listas do site. */
export function serieEU(t: TabelaEU, e: EscolhasEU, geo: string, codigo: string, ind: IndicadorEU, nome: string, rotulo: string): SerieCliente {
  const { pontos, estimados, quebras } = pontosDe(t, e, geo);
  const { unidade, casas, deTaxa, homologa } = medidaDe(t, e, ind);
  return {
    id: `eu.${codigo}.${geo.toLowerCase()}`,
    nome,
    rotulo,
    rotuloCategoria: null,
    unidade,
    casas,
    // Percentagens e saldos de respostas comparam-se pela diferença; índices e níveis, em %
    tipo: /^%|pontos percentuais|^saldo/.test(unidade) ? "taxa" : /^(índice|pontos)/.test(unidade) ? "indice" : "nivel",
    freq: t.freq,
    agregacao: null,
    frequencias: {},
    ajustada: false,
    // Mensais e trimestrais sem ajustamento sazonal comparam-se com o mesmo período do ano anterior
    comparacao: !deTaxa && !ajustada(ind) && (t.freq === "mensal" || t.freq === "trimestral") ? "ano_anterior" : "periodo_anterior",
    polaridade: ind.polaridade ?? "neutra",
    alvo: null,
    referencia: null,
    fonte: { entidade: "Eurostat", url: urlNoEurostat(t.fonte), citacao: `Eurostat, ${t.titulo} (${t.fonte})`, urlValor: null },
    pontos,
    estimados,
    quebras,
    deTaxa,
    ...(homologa ? { taxaFace: "homologa" as const } : {}),
    avaliarQuebra: false,
  };
}

/** Os indicadores de um grupo (ex.: as causas de morte), pela ordem do catálogo. */
export function doGrupo(cat: CatalogoEU, grupo: string | undefined): [string, IndicadorEU][] {
  if (!grupo || !cat.grupos[grupo]) return [];
  return cat.grupos[grupo].membros.filter((c) => cat.indicadores[c]).map((c) => [c, cat.indicadores[c]]);
}

/** Nome do indicador nas listas: o do grupo, quando faz parte de um. */
export function nomeNaLista(cat: CatalogoEU, ind: IndicadorEU): string {
  return ind.grupo ? cat.grupos[ind.grupo]?.nome ?? ind.nome : ind.nome;
}

/** Um por grupo (o primeiro dos membros) e os que não têm grupo. */
export function indicadoresNasListas(cat: CatalogoEU): [string, IndicadorEU][] {
  const vistos = new Set<string>();
  const r: [string, IndicadorEU][] = [];
  for (const [c, i] of Object.entries(cat.indicadores)) {
    if (i.grupo) {
      if (vistos.has(i.grupo)) continue;
      vistos.add(i.grupo);
      r.push([doGrupo(cat, i.grupo)[0][0], i]);
    } else r.push([c, i]);
  }
  return r;
}

/** Períodos mínimos da série de Portugal para o indicador entrar no site (como os do INE). */
export const MINIMO_PERIODOS_EU = 5;

/**
 * Entra no site: Portugal tem pelo menos 5 valores oficiais na escolha por omissão e o último é
 * recente (anuais: dos últimos 3 anos; os outros: do último ano).
 */
export function entraNoSiteEU(t: TabelaEU, ind: IndicadorEU, hoje = new Date()): boolean {
  const { pontos } = pontosDe(t, escolhasPorOmissao(t, ind), "PT");
  if (pontos.length < MINIMO_PERIODOS_EU) return false;
  const ano = Number(pontos[pontos.length - 1][0].slice(0, 4));
  return ano >= hoje.getUTCFullYear() - (t.freq === "anual" ? 3 : 1);
}

/** Resumo para as listas: a série de Portugal na escolha por omissão (só a cópia). */
export async function resumoEU(codigo: string): Promise<SerieCliente | null> {
  const cat = await carregarCatalogoEU();
  const ind = cat.indicadores[codigo];
  if (!ind) return null;
  const t = await lerCopiaEU(codigo, cat);
  if (!t) return null;
  const s = serieEU(t, escolhasPorOmissao(t, ind), "PT", codigo, ind, nomeNaLista(cat, ind), "Portugal");
  return s.pontos.length ? s : null;
}
