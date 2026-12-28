/**
 * Parlamento: a composição da Assembleia da República e as votações das iniciativas da legislatura
 * atual, dos dados abertos da AR (data/parlamento/legislatura.json, gerado por
 * `python -m pipeline parlamento`). Corre só na compilação; as contas são contagens dos registos
 * da AR, sem estimativas.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { ordemEspetro } from "./partidos";
import { semQuebraNoHifen } from "./texto";

export interface VotoAR {
  fase: string;
  data: string;
  resultado: string;
  unanime?: boolean;
  /** Grupos parlamentares (sigla) ou parte de um grupo ("PS:6", seis deputados do PS). */
  favor?: string[];
  contra?: string[];
  abstencao?: string[];
  ausentes?: string[];
  /** Deputados que a AR regista pelo nome, por votarem à parte do grupo: [posição, nome, grupo]. */
  nominais?: [string, string, string][];
}

export interface IniciativaAR {
  id: string;
  tipo: string;
  nr: string;
  titulo: string;
  autores: string[];
  entrada: string | null;
  votos?: VotoAR[];
  publicada?: string;
}


/** Um membro do Governo, como o Portal do Governo o apresenta. */
export interface MembroPortal {
  id: string | null;
  nome: string;
  sexo: "F" | "M" | null;
  tipo: "pm" | "ministro" | "se";
  cargo: string;
  area: string;
  area_slug: string;
  inicio: string | null;
  fim: string | null;
  url: string;
  foto: string | null;
}
export interface GovernoPortal {
  nome: string;
  codigo: string;
  inicio: string | null;
  membros: MembroPortal[];
  saidas: MembroPortal[];
  fonte: string;
  url: string;
  atualizado: string;
  ultima_verificacao: string;
}

export interface DadosParlamento {
  legislatura: { sigla: string; inicio: string; fim: string | null; sessoes: { numero: number; inicio: string; fim: string | null }[] };
  grupos: { sigla: string; nome: string; lugares: number }[];
  deputados: number;
  lista_deputados: { id: string; nome: string; grupo: string; circulo: string; foto?: boolean; cargo?: string; cargo_desde?: string | null }[];
  iniciativas: IniciativaAR[];
  /** As iniciativas que o ficheiro da Assembleia deixou de trazer, e o último dia em que as trouxe (ver pipeline/pipeline/parlamento.py). */
  anteriores?: { quantas: number; ate: string };
  fonte: string;
  url: string;
  atualizado: string;
  ultima_verificacao: string;
}

/** Nomes dos partidos com a grafia do próprio partido, quando a da AR difere só nas maiúsculas. */
const GRAFIA: Record<string, string> = { "Bloco De Esquerda": "Bloco de Esquerda", Ninsc: "Deputados não inscritos" };

let cache: DadosParlamento | null | undefined;
export function dadosParlamento(): DadosParlamento | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "parlamento", "legislatura.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosParlamento) : null;
    if (d) {
      // Palavras com hífen ("Decreto-Lei", "Pessoas-Animais-Natureza") sem quebra de linha no hífen
      d.grupos = d.grupos.map((g) => ({ ...g, nome: semQuebraNoHifen(GRAFIA[g.nome] ?? g.nome) }));
      d.iniciativas = d.iniciativas.map((i) => ({ ...i, titulo: semQuebraNoHifen(i.titulo), tipo: semQuebraNoHifen(i.tipo) }));
      d.lista_deputados = d.lista_deputados.map((x) => ({ ...x, nome: semQuebraNoHifen(x.nome) }));
    }
    cache = d;
  }
  return cache;
}

let cacheGoverno: GovernoPortal | null | undefined;
/** O Governo em funções (data/parlamento/governo.json, do Portal do Governo). */
export function dadosGoverno(): GovernoPortal | null {
  if (cacheGoverno === undefined) {
    const f = path.join(process.cwd(), "..", "data", "parlamento", "governo.json");
    const g = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as GovernoPortal) : null;
    const limpo = (m: MembroPortal): MembroPortal => ({ ...m, nome: semQuebraNoHifen(m.nome), cargo: semQuebraNoHifen(m.cargo), area: semQuebraNoHifen(m.area) });
    cacheGoverno = g && g.membros.length ? { ...g, membros: g.membros.map(limpo), saidas: g.saidas.map(limpo) } : null;
  }
  return cacheGoverno;
}

export interface PerfilDeputados {
  deputados: number;
  grupos: Record<string, { F: number; M: number; estreantes: number }>;
  idades: { de: number; F: number; M: number }[];
  habilitacoes: { nivel: string; F: number; M: number }[];
  profissoes: { nome: string; F: number; M: number }[];
  legislaturas: { n: number; deputados: number }[];
  data_referencia: string;
  url: string;
  atualizado: string;
}
export interface AreaPerguntas { area: string; recebidas: number; no_prazo: number; fora_do_prazo: number; sem_resposta: number; a_correr: number }
export interface Escrutinio {
  perguntas: { total: number; areas: AreaPerguntas[]; outras: number; grupos: Record<string, number>; meses: { mes: string; n: number }[]; prazo: number };
  peticoes: {
    total: number;
    assinaturas: number;
    bandas: { ate_1000: number; ate_2500: number; ate_7500: number; mais_7500: number };
    situacoes: Record<string, number>;
    mais_assinadas: { nr: string; assunto: string; assinaturas: number; entrada: string | null; situacao: string }[];
  };
  url_perguntas: string;
  url_peticoes: string;
  atualizado: string;
}

function lerParlamento<T>(nome: string): T | null {
  const f = path.join(process.cwd(), "..", "data", "parlamento", `${nome}.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
}
let cachePerfil: PerfilDeputados | null | undefined;
/** Os deputados em funções em totais (registo biográfico da AR). */
export function dadosPerfil(): PerfilDeputados | null {
  if (cachePerfil === undefined) cachePerfil = lerParlamento<PerfilDeputados>("perfil");
  return cachePerfil;
}
let cacheEscrutinio: Escrutinio | null | undefined;
/** Perguntas ao Governo e petições (dados abertos da AR). */
export function dadosEscrutinio(): Escrutinio | null {
  if (cacheEscrutinio === undefined) {
    const e = lerParlamento<Escrutinio>("escrutinio");
    cacheEscrutinio = e && {
      ...e,
      perguntas: { ...e.perguntas, areas: e.perguntas.areas.map((a) => ({ ...a, area: semQuebraNoHifen(a.area) })) },
      peticoes: { ...e.peticoes, mais_assinadas: e.peticoes.mais_assinadas.map((p) => ({ ...p, assunto: semQuebraNoHifen(p.assunto) })) },
    };
  }
  return cacheEscrutinio;
}

/** "Secretário de Estado do Orçamento" → "Orçamento"; "… para a Digitalização" → "Digitalização";
 *  "Secretário de Estado Adjunto e da Justiça" → "Adjunto e da Justiça" (há também um da Justiça). */
export function pastaDoSecretario(cargo: string): string {
  return semJuntorCargo(cargo)
    .replace(/^Secret[áa]ri[oa] de Estado\s+/u, "")
    .replace(/^(para a|para o|da|das|do|dos|de)\s+/u, "")
    .replace(/^./u, (c) => c.toUpperCase());
}


/** Página da iniciativa no site da AR. */
export const urlIniciativa = (id: string) => `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${encodeURIComponent(id)}`;

/** Nomes por extenso dos autores que não são grupos parlamentares. */
export const NOMES_AUTORES: Record<string, string> = {
  PAR: "Presidente da Assembleia",
  Governo: "Governo",
};

/** Uma votação em plenário, já com a iniciativa a que pertence (para as listas do site). */
export interface LinhaVotacao {
  /** id da iniciativa + índice da votação. */
  k: string;
  id: string;
  tipo: string;
  nr: string;
  titulo: string;
  autores: string[];
  fase: string;
  data: string;
  resultado: string;
  unanime?: boolean;
  favor?: string[];
  contra?: string[];
  abstencao?: string[];
  ausentes?: string[];
  nominais?: [string, string, string][];
}

export function votacoes(d: DadosParlamento): LinhaVotacao[] {
  const res: LinhaVotacao[] = [];
  for (const i of d.iniciativas) {
    (i.votos ?? []).forEach((v, n) => {
      res.push({ k: `${i.id}-${n}`, id: i.id, tipo: i.tipo, nr: i.nr, titulo: i.titulo, autores: i.autores, ...v });
    });
  }
  // Mais recentes primeiro; no mesmo dia, pela ordem de entrada das iniciativas (as mais recentes primeiro)
  return res.sort((a, b) => (a.data !== b.data ? (a.data < b.data ? 1 : -1) : Number(b.id) - Number(a.id)));
}

/** O resultado da última votação em plenário de uma iniciativa (ou null, se ainda não foi votada). */
export function ultimoResultado(i: IniciativaAR): string | null {
  const v = i.votos?.at(-1);
  return v ? v.resultado : null;
}

export interface ContasGrupo {
  sigla: string;
  nome: string;
  lugares: number;
  apresentadas: number;
  aprovadas: number;
  rejeitadas: number;
  publicadas: number;
  /** Votações em plenário em que o grupo votou a favor, contra ou se absteve (como grupo). */
  favor: number;
  contra: number;
  abstencao: number;
}

/** Contagens por grupo parlamentar e para o Governo (só como autor de iniciativas). */
export function contasPorGrupo(d: DadosParlamento): { grupos: ContasGrupo[]; governo: Omit<ContasGrupo, "lugares" | "favor" | "contra" | "abstencao" | "nome" | "sigla"> } {
  const grupos: ContasGrupo[] = d.grupos.map((g) => ({ ...g, apresentadas: 0, aprovadas: 0, rejeitadas: 0, publicadas: 0, favor: 0, contra: 0, abstencao: 0 }));
  const porSigla = new Map(grupos.map((g) => [g.sigla, g]));
  const governo = { apresentadas: 0, aprovadas: 0, rejeitadas: 0, publicadas: 0 };
  for (const i of d.iniciativas) {
    const r = ultimoResultado(i);
    const alvos = [...i.autores.map((a) => porSigla.get(a)).filter((g): g is ContasGrupo => !!g), ...(i.autores.includes("Governo") ? [governo] : [])];
    for (const g of alvos) {
      g.apresentadas++;
      if (r === "Aprovado") g.aprovadas++;
      if (r === "Rejeitado") g.rejeitadas++;
      if (i.publicada) g.publicadas++;
    }
    for (const v of i.votos ?? []) {
      for (const g of grupos) {
        if (v.ausentes?.includes(g.sigla)) continue;
        if (v.favor?.includes(g.sigla) || (v.unanime && !v.contra?.length && !v.abstencao?.length && v.resultado === "Aprovado")) g.favor++;
        else if (v.contra?.includes(g.sigla)) g.contra++;
        else if (v.abstencao?.includes(g.sigla)) g.abstencao++;
      }
    }
  }
  return { grupos, governo };
}

export interface Resumo {
  iniciativas: number;
  porTipo: [string, number][];
  votacoes: number;
  aprovadas: number;
  rejeitadas: number;
  unanimes: number;
  leis: number;
  resolucoes: number;
}

export function resumoLegislatura(d: DadosParlamento): Resumo {
  const porTipo = new Map<string, number>();
  let votos = 0, aprovadas = 0, rejeitadas = 0, unanimes = 0, leis = 0, resolucoes = 0;
  for (const i of d.iniciativas) {
    porTipo.set(i.tipo, (porTipo.get(i.tipo) ?? 0) + 1);
    for (const v of i.votos ?? []) {
      votos++;
      if (v.resultado === "Aprovado") aprovadas++;
      if (v.resultado === "Rejeitado") rejeitadas++;
      if (v.unanime) unanimes++;
    }
    if (i.publicada) {
      if (/de Lei$/.test(i.tipo)) leis++;
      else resolucoes++;
    }
  }
  return {
    iniciativas: d.iniciativas.length,
    porTipo: [...porTipo.entries()].sort((a, b) => b[1] - a[1]),
    votacoes: votos, aprovadas, rejeitadas, unanimes, leis, resolucoes,
  };
}

/** A pasta de um ministro, sem o título: "Ministra da Justiça" → "Justiça"; para ordenar e mostrar. */
export function pastaDe(cargo: string): string {
  return semJuntorCargo(cargo)
    .replace(/^(Ministr[oa]|Primeir[oa]-Ministr[oa])\s*/u, "")
    .replace(/^(de Estado e|Adjunto e|Adjunta e)\s+/u, "")
    .replace(/^(da|das|do|dos|de)\s+/u, "")
    .replace(/^./u, (c) => c.toUpperCase());
}

/** "Ministra" ou "Primeira-Ministra": o cargo diz se é uma mulher ou um homem. */
export const eMinistra = (cargo: string) => /^(Ministra|Primeira-Ministra)\b/u.test(semJuntorCargo(cargo));

/** O primeiro-ministro (ou a primeira-ministra). */
export const ePrimeiroMinistro = (cargo: string) => /^Primeir[oa]-Ministr[oa]/u.test(semJuntorCargo(cargo));

/** O cargo sem o sinal invisível que impede a quebra de linha no hífen. */
const semJuntorCargo = (t: string) => t.replace(/\u2060/gu, "");

/* --- Da esquerda para a direita, como nas páginas das eleições ---------------------------------------- */

/** O partido (da lista das eleições) de cada grupo parlamentar. */
export const PARTIDO_DO_GRUPO: Record<string, string> = {
  PSD: "psd", CH: "ch", PS: "ps", IL: "il", L: "livre", PCP: "cdu", "CDS-PP": "cds", BE: "be", JPP: "jpp", PAN: "pan", PEV: "pev",
};
export const ordemDoGrupo = (sigla: string) => ordemEspetro(PARTIDO_DO_GRUPO[sigla] ?? sigla.toLowerCase());

/** Os grupos da esquerda para a direita (a mesma ordem dos hemiciclos das eleições). */
export function daEsquerdaParaADireita<T extends { sigla: string; lugares?: number }>(gs: T[]): T[] {
  return [...gs].sort((a, b) => ordemDoGrupo(a.sigla) - ordemDoGrupo(b.sigla) || (b.lugares ?? 0) - (a.lugares ?? 0));
}

type SentidoAR = "favor" | "contra" | "abstencao";
export function sentidoDe(v: VotoAR, sigla: string): SentidoAR | null {
  if (v.ausentes?.includes(sigla)) return null;
  for (const s of ["favor", "contra", "abstencao"] as const) if (v[s]?.includes(sigla)) return s;
  return null;
}

/**
 * Quem vota a favor de quem: para cada grupo (linha) e cada autor de propostas (coluna: um grupo ou o
 * Governo), a parte das votações dessas propostas em que o grupo votou a favor, entre as votações em
 * que votou como grupo. As votações por unanimidade contam como votos a favor dos grupos presentes.
 */
export function apoio(d: DadosParlamento, votantes: string[], autores: string[]): { pct: (number | null)[][]; n: number[][] } {
  const favor = votantes.map(() => new Array<number>(autores.length).fill(0));
  const total = votantes.map(() => new Array<number>(autores.length).fill(0));
  for (const i of d.iniciativas) {
    const cols = autores.map((a, k) => (i.autores.includes(a) ? k : -1)).filter((k) => k >= 0);
    if (!cols.length) continue;
    for (const v of i.votos ?? []) {
      votantes.forEach((g, r) => {
        let s = sentidoDe(v, g);
        if (!s && v.unanime && v.resultado === "Aprovado" && !v.ausentes?.includes(g)) s = "favor";
        if (!s) return;
        for (const c of cols) {
          total[r][c]++;
          if (s === "favor") favor[r][c]++;
        }
      });
    }
  }
  return {
    pct: favor.map((linha, r) => linha.map((f, c) => (total[r][c] ? (f / total[r][c]) * 100 : null))),
    n: total,
  };
}

/** Os grupos com pelo menos um voto registado pelo nome do grupo (a favor, contra ou abstenção). */
export function gruposComVotos(d: DadosParlamento): Set<string> {
  const res = new Set<string>();
  for (const i of d.iniciativas) for (const v of i.votos ?? []) for (const k of ["favor", "contra", "abstencao"] as const) for (const g of v[k] ?? []) res.add(g.split(":")[0]);
  return res;
}
