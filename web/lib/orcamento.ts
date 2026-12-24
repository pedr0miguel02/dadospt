/**
 * O Orçamento do Estado na Assembleia: data/parlamento/orcamento.json (propostas de alteração e
 * votações, dados abertos da AR) e a votação da proposta de lei (legislatura.json).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { dadosParlamento, type VotoAR } from "./parlamento";
import { semQuebraNoHifen } from "./texto";

export interface PartidoOE { sigla: string; apresentadas: number; aprovadas: number; favor: number; abstencao: number; contra: number }
export interface PropostaAprovada { numero: string; partidos: string[]; assunto: string; temas: string[]; estado: string; url: string | null }
export interface OrcamentoAno {
  ano: number;
  propostas: number;
  aprovadas: number;
  rejeitadas: number;
  outras: number;
  partidos: PartidoOE[];
  apoio: Record<string, Record<string, { favor: number; n: number }>>;
  temas: { tema: string; apresentadas: number; aprovadas: number }[];
  lista_aprovadas: PropostaAprovada[];
}
export interface DadosOrcamento { orcamentos: OrcamentoAno[]; url: string; atualizado: string }

let cache: DadosOrcamento | null | undefined;
export function dadosOrcamento(): DadosOrcamento | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "parlamento", "orcamento.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosOrcamento) : null;
    cache = d && d.orcamentos.length
      ? {
          ...d,
          orcamentos: d.orcamentos.map((o) => ({
            ...o,
            lista_aprovadas: o.lista_aprovadas.map((a) => ({ ...a, assunto: semQuebraNoHifen(a.assunto) })),
          })),
        }
      : null;
  }
  return cache;
}

/** A proposta de lei do Orçamento desse ano e as votações em plenário (generalidade e final global). */
export function propostaDoOrcamento(ano: number): { id: string; nr: string; votos: VotoAR[] } | null {
  const d = dadosParlamento();
  const i = d?.iniciativas.find((x) => x.tipo.replace(/⁠/g, "") === "Proposta de Lei" && new RegExp(`^Orçamento do Estado para ${ano}$`).test(x.titulo.replace(/⁠/g, "")));
  return i ? { id: i.id, nr: i.nr, votos: i.votos ?? [] } : null;
}

/* --- O Orçamento aprovado em números (Entidade Orçamental, data/parlamento/orcamento-estado.json) --- */
export interface FuncaoOE { c: string; n: string; v: number }
export interface AnoOE {
  funcional: FuncaoOE[];
  /** Administração Central, contabilidade pública (milhões de euros). */
  ac?: Record<string, number>;
  /** Administrações Públicas, contabilidade nacional (milhões de euros e % do PIB). */
  ap?: Record<string, number>;
}
export interface DadosOrcamentoEstado { anos: Record<string, AnoOE>; unidade: string; fonte: string; licenca: string; urls: Record<string, string>; atualizado: string }

let cacheOE: DadosOrcamentoEstado | null | undefined;
export function dadosOrcamentoEstado(): DadosOrcamentoEstado | null {
  if (cacheOE === undefined) {
    const f = path.join(process.cwd(), "..", "data", "parlamento", "orcamento-estado.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosOrcamentoEstado) : null;
    cacheOE = d && Object.keys(d.anos).length ? d : null;
  }
  return cacheOE;
}

/** Os nomes das funções (COFOG) como se escrevem no site. */
export const NOMES_FUNCOES: Record<string, string> = {
  "01": "Serviços gerais das administrações públicas",
  "02": "Defesa",
  "03": "Segurança e ordem pública",
  "04": "Assuntos económicos",
  "05": "Proteção do ambiente",
  "06": "Habitação e infraestruturas coletivas",
  "07": "Saúde",
  "08": "Desporto, recreação, cultura e religião",
  "09": "Educação",
  "10": "Proteção social",
};
