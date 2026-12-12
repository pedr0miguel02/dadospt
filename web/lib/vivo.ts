/**
 * Valores em tempo real nos indicadores do site: ao abrir uma página (ou quando a linha de um
 * indicador aparece no ecrã), o browser pergunta à fonte qual é o último valor publicado e junta-o
 * aos valores guardados, se for mais recente ou se a fonte o tiver revisto. Os valores guardados
 * (recolhidos e validados pelo pipeline) aparecem logo e ficam se a fonte não responder.
 *
 * Usa a ligação "Ver este valor na fonte" de cada série (fonte.urlValor, ver
 * pipeline/pipeline/modelos.py, url_do_valor), que já tem a série exata:
 * - INE: pindica.jsp sem período → o último período publicado (pedido pelo próprio domínio,
 *   /fonte/ine/valores, que guarda a resposta do INE alguns minutos na CDN);
 * - Eurostat: a API com os filtros da série, desde o último período guardado (o Eurostat deixa o
 *   browser pedir diretamente);
 * - Banco de Portugal: a série no BPstat (metadados e observações; também direto).
 * As outras fontes (BCE, OCDE, SNS, Comissão Europeia, Banco Mundial) continuam a ser atualizadas
 * só pela recolha automática.
 *
 * Regras de sempre: estimativas não entram; valores provisórios ficam assinalados; nada se calcula.
 */
import { useEffect, useMemo, useState } from "react";

import { pedirValoresINE } from "./ine";
import type { Frequencia, Ponto, SerieCliente } from "./tipos";

const MESES: Record<string, number> = {
  janeiro: 1, fevereiro: 2, "março": 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
};

/** Período da fonte (rótulo do INE, código do Eurostat ou data do BPstat) no formato do site, para a frequência da série. */
export function periodoDaFonte(texto: string, freq: Frequencia): string | null {
  const t = texto.trim();
  let m: RegExpExecArray | null;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t))) {
    const ano = Number(m[1]), mes = Number(m[2]);
    if (freq === "diaria") return t.slice(0, 10);
    if (freq === "mensal") return `${ano}-${m[2]}`;
    if (freq === "trimestral") return `${ano}-Q${Math.floor((mes - 1) / 3) + 1}`;
    if (freq === "semestral") return `${ano}-S${mes <= 6 ? 1 : 2}`;
    if (freq === "letivo") return String(mes >= 9 ? ano + 1 : ano);
    if (freq === "anual") return String(ano);
    return null;
  }
  if (freq === "letivo") {
    if ((m = /^(\d{4})\s*\/\s*(\d{2}|\d{4})$/.exec(t))) {
      const fim = m[2].length === 4 ? Number(m[2]) : Number(m[1]) + 1;
      return fim === Number(m[1]) + 1 ? String(fim) : null;
    }
    return /^\d{4}$/.test(t) ? t : null;
  }
  const candidatos: [Frequencia, string][] = [];
  if ((m = /^(\d{4})$/.exec(t))) candidatos.push(["anual", m[1]]);
  else if ((m = /^(\d{4})-?M?(\d{1,2})$/.exec(t))) candidatos.push(["mensal", `${m[1]}-${m[2].padStart(2, "0")}`]);
  else if ((m = /^(\d{4})-?[QT]([1-4])$/.exec(t))) candidatos.push(["trimestral", `${m[1]}-Q${m[2]}`]);
  else if ((m = /^(\d{4})-?[SH]([12])$/.exec(t))) candidatos.push(["semestral", `${m[1]}-S${m[2]}`]);
  else if ((m = /^([1-4])\s*\.?\s*[ºo°]?\s*trimestre\s+de\s+(\d{4})$/i.exec(t))) candidatos.push(["trimestral", `${m[2]}-Q${m[1]}`]);
  else if ((m = /^([12])\s*\.?\s*[ºo°]?\s*semestre\s+de\s+(\d{4})$/i.exec(t))) candidatos.push(["semestral", `${m[2]}-S${m[1]}`]);
  else if ((m = /^([A-Za-zçÇ]+)\s+de\s+(\d{4})$/i.exec(t)) && MESES[m[1].toLowerCase()]) {
    const mes = MESES[m[1].toLowerCase()];
    candidatos.push(["mensal", `${m[2]}-${String(mes).padStart(2, "0")}`]);
    // Séries trimestrais publicadas pelo INE como "trimestres terminados em cada mês": só os meses 3, 6, 9 e 12.
    if (freq === "trimestral" && mes % 3 === 0) return `${m[2]}-Q${mes / 3}`;
  }
  const c = candidatos.find(([f]) => f === freq);
  return c ? c[1] : null;
}

/** [período, valor, provisório] lidos da fonte (sem estimativas). */
type Lido = [string, number, boolean];

function numero(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

async function doINE(url: URL, freq: Frequencia, sinal?: AbortSignal): Promise<Lido[]> {
  const params = Object.fromEntries(url.searchParams);
  const o = await pedirValoresINE(params, sinal);
  const dados = o.Dados as Record<string, Record<string, unknown>[]> | undefined;
  const r: Lido[] = [];
  for (const [rotulo, registos] of Object.entries(dados ?? {})) {
    // A ligação abre uma só série: mais de uma linha quer dizer que falta uma escolha; não se usa.
    if (!registos || registos.length !== 1) continue;
    const reg = registos[0];
    const p = periodoDaFonte(rotulo, freq);
    const v = numero(reg.valor);
    const sinal_ = String(reg.sinal_conv ?? "").trim();
    const desc = String(reg.sinal_conv_desc ?? "").toLowerCase();
    if (!p || v === null || ["e", "Es", "Est"].includes(sinal_) || desc.includes("estimad")) continue;
    r.push([p, v, ["&", "Po", "Pe", "Pr"].includes(sinal_) || desc.includes("provis") || desc.includes("prelimin")]);
  }
  return r;
}

/** (provisório, estimativa) pelo estado de cada observação. Eurostat: "p" provisório; "e", "f", "s", "i" estimativas. */
type Classificar = (estado: string) => [boolean, boolean];
const estadoEurostat: Classificar = (e) => {
  if (!e) return [false, false];
  if (["e", "f", "s", "i", "E", "F"].includes(e) || e.startsWith("|")) return [false, true];
  if (/^[a-z]{1,4}$/.test(e)) return [e.includes("p"), /[efsi]/.test(e)];
  return [e === "P", false];
};
/** BPstat: "F" é o estado normal (não é previsão); "P" provisório, "E" estimado (ver pipeline/adapters/bpstat.py). */
const estadoBPstat: Classificar = (e) => [e.toUpperCase() === "P", e.toUpperCase() === "E"];

/**
 * Observações de um dataset JSON-stat com uma só série (as outras dimensões com uma categoria) ou,
 * com `geo`, a série desse país num pedido com vários países (ver eurostatEmLote).
 */
function doJSONStat(doc: Record<string, unknown>, freq: Frequencia, nomesTempo: string[], classificar: Classificar, geo?: string): Lido[] {
  const ds = (doc.class === "dataset" || "dimension" in doc ? doc : (Object.values(doc).find((x) => x && typeof x === "object" && "dimension" in (x as object)) ?? {})) as Record<string, unknown>;
  const ids = (ds.id as string[] | undefined) ?? [];
  const tamanhos = (ds.size as number[] | undefined) ?? [];
  const dims = (ds.dimension ?? {}) as Record<string, { category?: { index?: Record<string, number> | string[] } }>;
  const tempo = ids.find((d) => nomesTempo.includes(d));
  const porGeo = !!geo && ids.includes("geo");
  if (!tempo || ids.some((d, i) => d !== tempo && !(porGeo && d === "geo") && tamanhos[i] !== 1)) return [];
  // Posição de cada observação: com vários países, a do país pedido
  const passo = (d: string) => tamanhos.slice(ids.indexOf(d) + 1).reduce((a, b) => a * b, 1);
  let base = 0;
  if (porGeo) {
    const ig = dims.geo?.category?.index;
    const pos = Array.isArray(ig) ? ig.indexOf(geo!) : (ig ?? {})[geo!];
    if (pos === undefined || pos < 0) return [];
    base = pos * passo("geo");
  }
  const passoTempo = passo(tempo);
  const indice = dims[tempo]?.category?.index;
  const codigos = Array.isArray(indice) ? indice : Object.entries(indice ?? {}).sort((a, b) => a[1] - b[1]).map(([c]) => c);
  const valores = ds.value as Record<string, unknown> | unknown[] | undefined;
  const estados = ds.status as Record<string, unknown> | unknown[] | string | undefined;
  const em = (x: typeof valores | typeof estados, i: number) =>
    Array.isArray(x) ? x[i] : x && typeof x === "object" ? (x as Record<string, unknown>)[String(i)] : x;
  const r: Lido[] = [];
  codigos.forEach((cod, t) => {
    const i = base + t * passoTempo;
    const v = numero(em(valores, i));
    const [provisorio, estimado] = classificar(String(em(estados, i) ?? "").trim());
    const p = periodoDaFonte(cod, freq);
    if (v === null || estimado || !p) return;
    r.push([p, v, provisorio]);
  });
  return r;
}

async function obterJSON(url: string, sinal?: AbortSignal): Promise<Record<string, unknown>> {
  const r = await fetch(url, { signal: sinal, headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as Record<string, unknown>;
}

/**
 * Pedidos ao Eurostat do mesmo indicador para vários países (Portugal e as comparações do gráfico)
 * juntam-se num só, com todos os países (geo=PT&geo=ES&…), desde o período mais antigo pedido.
 */
interface LoteEurostat { base: URL; geos: Set<string>; desde: string | null; fechado: boolean; doc: Promise<Record<string, unknown>> }
const lotesEurostat = new Map<string, LoteEurostat>();
function eurostatEmLote(url: URL): Promise<Record<string, unknown>> {
  const base = new URL(url);
  base.searchParams.delete("geo");
  const desde = base.searchParams.get("sinceTimePeriod");
  base.searchParams.delete("sinceTimePeriod");
  const chave = base.toString();
  let lote = lotesEurostat.get(chave);
  if (!lote || lote.fechado) {
    const novo: LoteEurostat = { base, geos: new Set(), desde: null, fechado: false, doc: Promise.resolve({}) };
    novo.doc = new Promise((ok) => setTimeout(ok, 50)).then(() => {
      novo.fechado = true;
      const u = new URL(novo.base);
      for (const g of novo.geos) u.searchParams.append("geo", g);
      if (novo.desde) u.searchParams.set("sinceTimePeriod", novo.desde);
      return obterJSON(u.toString());
    });
    lotesEurostat.set(chave, novo);
    lote = novo;
  }
  for (const g of url.searchParams.getAll("geo")) lote.geos.add(g);
  if (desde && (!lote.desde || desde < lote.desde)) lote.desde = desde;
  return lote.doc;
}

async function doEurostat(url: URL, freq: Frequencia): Promise<Lido[]> {
  const geos = url.searchParams.getAll("geo");
  if (geos.length !== 1) return doJSONStat(await obterJSON(url.toString()), freq, ["time", "TIME_PERIOD"], estadoEurostat);
  return doJSONStat(await eurostatEmLote(url), freq, ["time", "TIME_PERIOD"], estadoEurostat, geos[0]);
}

async function doBPstat(id: string, freq: Frequencia, sinal?: AbortSignal): Promise<Lido[]> {
  const BASE = "https://bpstat.bportugal.pt/data/v1";
  const meta = (await obterJSON(`${BASE}/series/?lang=PT&series_ids=${encodeURIComponent(id)}`, sinal)) as unknown as { dataset_id?: string; domain_ids?: number[] }[];
  const m = Array.isArray(meta) ? meta[0] : null;
  const ok = (x: unknown) => /^[A-Za-z0-9_-]{1,64}$/.test(String(x ?? ""));
  if (!m || !ok(m.dataset_id) || !ok(m.domain_ids?.[0])) return [];
  const doc = await obterJSON(`${BASE}/domains/${m.domain_ids![0]}/datasets/${m.dataset_id}/?lang=PT&series_ids=${encodeURIComponent(id)}`, sinal);
  return doJSONStat(doc, freq, ["reference_date", "date", "time"], estadoBPstat);
}

/** Pede à fonte os valores mais recentes da série (já na escala do site). null: fonte sem leitura em tempo real. */
export async function lerDaFonte(serie: SerieCliente, sinal?: AbortSignal): Promise<Lido[] | null> {
  const u = serie.fonte.urlValor;
  if (!u) return null;
  let url: URL;
  try {
    url = new URL(u);
  } catch {
    return null;
  }
  let lidos: Lido[];
  if (url.hostname === "www.ine.pt" && url.pathname.endsWith("/pindica.jsp")) lidos = await doINE(url, serie.freq, sinal);
  else if (url.hostname === "ec.europa.eu" && url.pathname.includes("/eurostat/api/")) lidos = await doEurostat(url, serie.freq);
  else if (url.hostname === "bpstat.bportugal.pt" && /^\/serie\/\d+$/.test(url.pathname)) lidos = await doBPstat(url.pathname.split("/").pop()!, serie.freq, sinal);
  else return null;
  const escala = serie.fonte.escala ?? 1;
  return lidos.map(([p, v, prov]) => [p, escala === 1 ? v : Number((v * escala).toPrecision(12)), prov]);
}

/**
 * Junta os valores lidos aos guardados: períodos novos no fim, valores revistos no lugar. Um valor
 * fora de qualquer proporção com a série (mais de 20 vezes o maior valor guardado, ou outra
 * escala) não entra: a página fica com os valores validados pelo pipeline.
 */
export function juntar(serie: SerieCliente, lidos: Lido[]): { serie: SerieCliente; novos: number; revistos: number } {
  const guardados = serie.pontos.filter((p) => p[1] !== null).map((p) => Math.abs(p[1] as number));
  const maximo = guardados.length ? Math.max(...guardados) : Infinity;
  const pontos = new Map<string, Ponto>(serie.pontos.map((p) => [p[0], p]));
  let novos = 0;
  let revistos = 0;
  const ultimo = serie.pontos[serie.pontos.length - 1]?.[0] ?? "";
  for (const [periodo, valor, prov] of lidos) {
    if (maximo > 0 && Math.abs(valor) > 20 * maximo) continue;
    const v = Number(valor.toPrecision(8));
    const antes = pontos.get(periodo);
    if (!antes) {
      if (periodo <= ultimo) continue; // buracos antigos ficam como o pipeline os deixou
      pontos.set(periodo, [periodo, v, prov ? 1 : 0]);
      novos++;
    } else if (antes[1] !== null && Math.abs((antes[1] as number) - v) > Math.max(1e-9, Math.abs(v) * 1e-7)) {
      pontos.set(periodo, [periodo, v, prov ? 1 : 0]);
      revistos++;
    } else if (antes[1] !== null && antes[2] !== (prov ? 1 : 0)) {
      pontos.set(periodo, [periodo, antes[1], prov ? 1 : 0]);
    }
  }
  if (!novos && !revistos) return { serie, novos, revistos };
  const ordenados = [...pontos.values()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return { serie: { ...serie, pontos: ordenados }, novos, revistos };
}

// ---------------------------------------------------------------------------------------------
// Uma leitura por série e por visita, partilhada por todos os componentes da página (o número no
// topo, o gráfico, as listas). Guarda-se o que a fonte devolveu; cada componente junta-o à sua
// série (as listas só têm os últimos anos; o gráfico tem a série toda).

export interface LeituraViva {
  lidos: Lido[];
  em: Date;
}

const leituras = new Map<string, Promise<LeituraViva | null>>();
const prontas = new Map<string, LeituraViva | null>();
const ouvintes = new Map<string, Set<() => void>>();
const chaveDe = (s: SerieCliente) => s.fonte.urlValor ?? s.id;

/** No máximo quatro pedidos às fontes ao mesmo tempo (listas com muitos indicadores). */
const fila: (() => void)[] = [];
let ativos = 0;
async function naFila<T>(f: () => Promise<T>): Promise<T> {
  if (ativos >= 4) await new Promise<void>((r) => fila.push(r));
  ativos++;
  try {
    return await f();
  } finally {
    ativos--;
    fila.shift()?.();
  }
}

/** Pergunta à fonte (uma vez por visita); null se a fonte não tiver leitura em tempo real ou não responder. */
export function lerVivo(serie: SerieCliente): Promise<LeituraViva | null> {
  const chave = chaveDe(serie);
  const existente = leituras.get(chave);
  if (existente) return existente;
  const ler = async () => {
    try {
      const lidos = await lerDaFonte(serie);
      return lidos ? { lidos, em: new Date() } : null;
    } catch {
      return null;
    }
  };
  // Os pedidos ao Eurostat de vários países juntam-se num só (eurostatEmLote): não esperam na fila
  const p = /ec\.europa\.eu\/eurostat\/api\//.test(serie.fonte.urlValor ?? "") ? ler() : naFila(ler);
  leituras.set(chave, p);
  p.then((r) => {
    prontas.set(chave, r);
    for (const f of ouvintes.get(chave) ?? []) f();
  });
  return p;
}

/** A leitura já feita, sem pedir (undefined: ainda não há resposta). */
export function leituraPronta(serie: SerieCliente): LeituraViva | null | undefined {
  return prontas.get(chaveDe(serie));
}

export function ouvirVivo(serie: SerieCliente, f: () => void): () => void {
  const chave = chaveDe(serie);
  if (!ouvintes.has(chave)) ouvintes.set(chave, new Set());
  ouvintes.get(chave)!.add(f);
  return () => ouvintes.get(chave)?.delete(f);
}

export interface SerieViva {
  serie: SerieCliente;
  /** undefined: a perguntar; null: sem leitura em tempo real (ou a fonte não respondeu). */
  leitura: LeituraViva | null | undefined;
  novos: number;
  revistos: number;
}

/**
 * A série com os valores mais recentes da fonte. Com `pedir = false` não pergunta (só usa uma
 * leitura que outro componente já tenha feito): as listas só pedem quando a linha aparece no ecrã.
 */
export function usarSerieViva(serie: SerieCliente, pedir = true): SerieViva {
  const [, mudou] = useState(0);
  useEffect(() => {
    const parar = ouvirVivo(serie, () => mudou((x) => x + 1));
    if (pedir) lerVivo(serie);
    return parar;
  }, [serie, pedir]);
  const leitura = leituraPronta(serie);
  return useMemo(() => {
    if (!leitura) return { serie, leitura, novos: 0, revistos: 0 };
    const j = juntar(serie, leitura.lidos);
    return { ...j, leitura };
  }, [serie, leitura]);
}
