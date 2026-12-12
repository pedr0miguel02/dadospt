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
