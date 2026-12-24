/**
 * Meteorologia: avisos, perigo de incêndio rural e precipitação por concelho, do IPMA
 * (data/meteorologia, ver pipeline/meteorologia.py).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Aviso } from "./meteoClasses";
import type { DadosObservacoes } from "./observacoesTipos";

export { CLASSES_INCENDIO, NIVEIS_AVISO, type Aviso, type NivelAviso } from "./meteoClasses";

export interface DiaIncendio { data: string; valores: Record<string, number> }

export interface DadosMeteorologia {
  avisos: Aviso[];
  avisos_lidos: string;
  incendio: DiaIncendio[];
  atualizado: string;
}

export interface DadosPrecipitacao {
  datas: string[];
  concelhos: Record<string, (number | null)[]>;
  url: string;
  atualizado: string;
}

function ler<T>(nome: string): T | null {
  const f = path.join(process.cwd(), "..", "data", "meteorologia", nome);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
}

/** Previsão por local: [mínima, máxima, probabilidade de precipitação, tipo de tempo, classe do vento, direção]. */
export type DiaPrevisao = [number | null, number | null, number | null, number, number, string] | null;
export interface LocalTempo { id: string; nome: string; regiao: string; lat: number; lon: number }
/** Mar por local: [ondas mín., máx., período mín., máx., direção, água mín., máx.]. */
export type DiaMar = [number | null, number | null, number | null, number | null, string, number | null, number | null] | null;
export interface Sismo {
  hora: string; area: string; regiao: string; local: string | null; lat: number | null; lon: number | null;
  magnitude: number; tipo: string; profundidade: number | null; sentido: boolean; intensidade: string | null;
}
export interface DadosTempo {
  tipos: Record<string, string>;
  previsao?: { datas: string[]; locais: LocalTempo[]; valores: Record<string, DiaPrevisao[]> };
  uv?: { dias: Record<string, Record<string, number>>; locais: Record<string, { nome: string; regiao: string }> };
  mar?: { datas: string[]; locais: LocalTempo[]; valores: Record<string, DiaMar[]> };
  sismos?: Sismo[];
  atualizado: string;
}

let cacheTempo: DadosTempo | null | undefined;
let cacheObs: DadosObservacoes | null | undefined;
/** As observações horárias das estações do IPMA nas últimas 24 horas. */
export function dadosObservacoes(): DadosObservacoes | null {
  if (cacheObs === undefined) cacheObs = ler<DadosObservacoes>("observacoes.json");
  return cacheObs;
}

export function dadosTempo(): DadosTempo | null {
  if (cacheTempo === undefined) cacheTempo = ler<DadosTempo>("tempo.json");
  return cacheTempo;
}

let cacheMeteo: DadosMeteorologia | null | undefined;
export function dadosMeteorologia(): DadosMeteorologia | null {
  if (cacheMeteo === undefined) cacheMeteo = ler<DadosMeteorologia>("meteorologia.json");
  return cacheMeteo;
}

let cachePrec: DadosPrecipitacao | null | undefined;
export function dadosPrecipitacao(): DadosPrecipitacao | null {
  if (cachePrec === undefined) cachePrec = ler<DadosPrecipitacao>("precipitacao.json");
  return cachePrec;
}

/** A precipitação de um concelho nos dias guardados: [{data, mm}]. */
export function precipitacaoDoConcelho(codigo: string, dias = 30): { data: string; mm: number }[] {
  const d = dadosPrecipitacao();
  const vs = d?.concelhos[codigo];
  if (!d || !vs) return [];
  return d.datas.map((data, k) => ({ data, mm: vs[k] })).filter((x): x is { data: string; mm: number } => x.mm !== null && x.mm !== undefined).slice(-dias);
}

/** A Lua (USNO): fases principais e, para 30 dias a partir do dia da leitura, a fase, a percentagem do disco
 * iluminado e os instantes (UTC) em que a Lua nasce e se põe em Lisboa. */
export type FaseLua = "nova" | "crescente" | "quarto-crescente" | "crescente-gibosa" | "cheia" | "minguante-gibosa" | "quarto-minguante" | "minguante";
export interface DiaLua {
  data: string; fase: FaseLua; iluminada: number; nasce?: string; poe?: string;
  /** O Sol em Lisboa (USNO): nascer, pôr e início e fim do crepúsculo civil, em UTC. */
  sol_nasce?: string; sol_poe?: string; crepusculo_inicio?: string; crepusculo_fim?: string;
}
export interface DadosLua {
  local: string;
  gerado_para: string;
  fases: { fase: FaseLua; instante: string }[];
  dias: DiaLua[];
  fonte: string;
  url: string;
  atualizado: string;
}
let cacheLua: DadosLua | null | undefined;
export function dadosLua(): DadosLua | null {
  if (cacheLua === undefined) cacheLua = ler<DadosLua>("lua.json");
  return cacheLua;
}
