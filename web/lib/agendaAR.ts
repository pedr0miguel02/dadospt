/**
 * A agenda da Assembleia da República e as comissões parlamentares (data/parlamento/agenda.json e
 * comissoes.json, ver pipeline/parlamento_agenda.py).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { semQuebraNoHifen } from "./texto";

export type TipoEventoAR = "plenario" | "comissao" | "subcomissao" | "grupo-trabalho" | "conferencia-lideres" | "presidente";

export interface EventoAR {
  id: number | null;
  data: string;
  inicio: string | null;
  fim: string | null;
  tipo: TipoEventoAR;
  titulo: string;
  reuniao?: string;
  local?: string;
  depois_do_plenario?: boolean;
  pontos?: string[];
}

export interface AgendaAR { eventos: EventoAR[]; fonte: string; url: string; atualizado: string; lido?: string }

export interface ComissaoAR {
  id: number | null;
  numero: number | null;
  nome: string;
  tipo: "permanente" | "eventual" | "inquerito";
  membros: Record<string, number>;
  suplentes: number;
  presidente: { nome: string; grupo: string } | null;
  vices: { nome: string; grupo: string }[];
  reunioes: number;
  ultima: string | null;
  proxima: string | null;
}

export interface ComissoesAR { legislatura: string; comissoes: ComissaoAR[]; fonte: string; url: string; dia: string; lido: string }

function ler<T>(nome: string): T | null {
  const f = path.join(process.cwd(), "..", "data", "parlamento", nome);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
}

let cacheAgenda: AgendaAR | null | undefined;
export function dadosAgendaAR(): AgendaAR | null {
  if (cacheAgenda === undefined) {
    const a = ler<AgendaAR>("agenda.json");
    cacheAgenda = a ? { ...a, eventos: a.eventos.map((e) => ({ ...e, titulo: semQuebraNoHifen(e.titulo), pontos: e.pontos?.map(semQuebraNoHifen) })) } : null;
  }
  return cacheAgenda;
}

let cacheComissoes: ComissoesAR | null | undefined;
export function dadosComissoesAR(): ComissoesAR | null {
  if (cacheComissoes === undefined) {
    const c = ler<ComissoesAR>("comissoes.json");
    cacheComissoes = c ? { ...c, comissoes: c.comissoes.map((x) => ({ ...x, nome: semQuebraNoHifen(x.nome) })) } : null;
  }
  return cacheComissoes;
}

/** Nome curto de uma comissão permanente ("Comissão de Saúde" → "Saúde"). */
export function nomeCurtoComissao(nome: string): string {
  return nome.replace(/^Comissão (de|da|do|dos|das) /, "").replace(/^Comissão Parlamentar de Inquérito /, "Inquérito ").replace(/^Comissão Eventual /, "");
}
