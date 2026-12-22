/** As séries de cada escolha nos filtros da fonte, lidas no Eurostat ou no INE pelo navegador. */
import { frequenciaDoPeriodo } from "./eurostat";
import { frequenciaDe, lerMetadados, lerValores, serieDoSite, type MetaINE } from "./ine";
import type { FiltroFonte, OrigemFiltros } from "./filtrosTipos";
import type { Ponto, SerieCliente } from "./tipos";

export type Escolhas = Record<string, string>;

const BASE_EU = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data";
export const PAISES = ["BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU", "HU", "MT", "NL", "AT", "PL", "RO", "SI", "SK", "FI", "SE"];
const ESPERA = 20_000;

interface JsonStat {
  id: string[]; size: number[]; value: Record<string, number> | (number | null)[]; status?: Record<string, string>;
  dimension: Record<string, { category: { index: Record<string, number> } }>;
}
export interface Lida { pontos: Ponto[]; estimados: string[]; quebras: string[] }

const guardadas = new Map<string, Promise<Map<string, Lida>>>();

async function pedirEU(url: string, livre: string, escala: number): Promise<Map<string, Lida>> {
  const r = await fetch(url, { signal: AbortSignal.timeout(ESPERA) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = (await r.json()) as JsonStat;
  const passo = j.id.map(() => 1);
  for (let i = j.id.length - 2; i >= 0; i--) passo[i] = passo[i + 1] * j.size[i + 1];
  const iL = j.id.indexOf(livre), iT = j.id.indexOf("time");
  const inv = (d: string) => Object.fromEntries(Object.entries(j.dimension[d].category.index).map(([c, i]) => [i, c]));
  const cats = inv(livre), tempos = inv("time");
  const saida = new Map<string, Lida>();
  for (const [k, v] of Object.entries(j.value)) {
    if (v === null) continue;
    const n = Number(k);
    const cat = cats[Math.floor(n / passo[iL]) % j.size[iL]], t = tempos[Math.floor(n / passo[iT]) % j.size[iT]];
    const s = j.status?.[k] ?? "";
    const media = /^(EU|EA)/.test(cat);
    // Como no resto do site: as estimativas da fonte só se mostram nas médias europeias
    if (/[efi]/.test(s) && !media) continue;
    if (!saida.has(cat)) saida.set(cat, { pontos: [], estimados: [], quebras: [] });
    const l = saida.get(cat)!;
    l.pontos.push([t, v * escala, s.includes("p") ? 1 : 0]);
    if (/[efi]/.test(s)) l.estimados.push(t);
    if (s.includes("b")) l.quebras.push(t);
  }
  for (const l of saida.values()) l.pontos.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return saida;
}

/** Uma série por categoria da dimensão «livre» (um filtro ou «geo», os países), com as outras escolhas fixas. */
export function lerEurostat(o: Extract<OrigemFiltros, { tipo: "eurostat" }>, filtros: FiltroFonte[], escolhas: Escolhas, livre: string, categorias: string[]) {
  const q = new URLSearchParams({ format: "JSON", lang: "en", ...o.fixos });
  for (const f of filtros) if (f.id !== livre) q.append(f.id, escolhas[f.id]);
  for (const c of categorias) q.append(livre, c);
  if (livre !== "geo") q.append("geo", "PT");
  const url = `${BASE_EU}/${o.dataset}?${q}`;
  let p = guardadas.get(url);
  if (!p) { p = pedirEU(url, livre, o.escala); guardadas.set(url, p); p.catch(() => guardadas.delete(url)); }
  return p;
}

const ficheirosBP = new Map<string, Promise<{ series: Record<string, [string, number][]> }>>();
/** As séries das categorias de um filtro do Banco de Portugal, na escala da página. */
export async function lerBportugal(o: Extract<OrigemFiltros, { tipo: "bportugal" }>, pagina: SerieCliente, chaves: string[]): Promise<Map<string, Ponto[]>> {
  let p = ficheirosBP.get(o.ficheiro);
  if (!p) { p = fetch(o.ficheiro, { signal: AbortSignal.timeout(ESPERA) }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }); ficheirosBP.set(o.ficheiro, p); p.catch(() => ficheirosBP.delete(o.ficheiro)); }
  const d = await p;
  // Milhões na fonte e milhares de milhões na página (ou o contrário): a razão entre as duas no mesmo período, numa categoria que a página já mostra
  const daPagina = new Map(pagina.pontos.filter((x) => x[1]).map((x) => [x[0], x[1] as number]));
  let fator = 1;
  procura: for (const sid of new Set(Object.values(o.series))) {
    const l = d.series[sid] ?? [];
    let iguais = 0, f = 1;
    for (const [per, v] of l.slice(-12)) {
      const q = daPagina.get(per);
      if (!q || !v) continue;
      const e = Math.log10(q / v);
      if (Math.abs(e - Math.round(e)) > 0.002) { iguais = 0; break; }
      f = 10 ** Math.round(e); iguais++;
    }
    if (iguais >= 3) { fator = f; break procura; }
  }
  return new Map(chaves.map((c) => [c, (d.series[o.series[c]] ?? []).map(([per, v]): Ponto => [per, v * fator, 0])]));
}

const metas = new Map<string, Promise<MetaINE>>();
export function metadadosINE(varcd: string): Promise<MetaINE> {
  let p = metas.get(varcd);
  if (!p) { p = lerMetadados(varcd); metas.set(varcd, p); p.catch(() => metas.delete(varcd)); }
  return p;
}

const igual = (a: string | undefined, b: string) => (a ?? "").replace(/[.\s]/g, "") === b.replace(/[.\s]/g, "");
export async function lerINE(o: Extract<OrigemFiltros, { tipo: "ine" }>, escolhas: Escolhas, livre: string | null, categorias: string[]): Promise<Map<string, SerieCliente>> {
  const meta = await metadadosINE(o.varcd);
  const freq = frequenciaDe(meta);
  if (!freq) throw new Error("períodos que o gráfico não mostra");
  const pedido: Record<number, string[]> = {};
  for (const d of meta.dims.slice(1)) pedido[d.num] = String(d.num) === livre ? categorias : [escolhas[d.num] ?? o.base[d.num]].filter(Boolean);
  const linhas = await lerValores(meta, pedido);
  const saida = new Map<string, SerieCliente>();
  for (const c of livre ? categorias : [""]) {
    const s = serieDoSite(meta, livre ? linhas.filter((l) => igual(l.cats[Number(livre)], c)) : linhas, `${o.varcd}.${c}`, c, freq);
    if (s.pontos.some((p) => p[1] !== null)) saida.set(c, s);
  }
  return saida;
}

/** O fator entre os valores da fonte e os da página (ex.: milhares → unidades), pela razão entre os dois no mesmo período. */
export function fatorINE(pagina: SerieCliente, fonte: SerieCliente): number {
  const m = new Map(fonte.pontos.filter((p) => p[1]).map((p) => [p[0], p[1] as number]));
  for (const p of [...pagina.pontos].reverse()) {
    const v = m.get(p[0]);
    if (!v || !p[1]) continue;
    const e = Math.log10(p[1] / v);
    return Math.abs(e - Math.round(e)) < 0.02 ? 10 ** Math.round(e) : 1;
  }
  return 1;
}

export { frequenciaDoPeriodo };
