/**
 * Dados das páginas do Calendário (no servidor): os feriados municipais dos 308 concelhos
 * (lib/feriados-municipais.json) e a lista de concelhos para escolher, por distrito.
 */
import { deLugar } from "@/lib/lugares";
import type { FeriadoMunicipal } from "./calendario";
import lista from "./feriados-municipais.json";
import { concelhos, DISTRITOS } from "./territorio";
import type { ConcelhoOpcao } from "@/components/calendario/Local";

export const FERIADOS_MUNICIPAIS = lista as unknown as FeriadoMunicipal[];

/** Primeiro ano com feriados no calendário e quantos anos se mostram. */
export const PRIMEIRO_ANO = 2026;
export function anosDoCalendario(): number[] {
  const ultimo = Math.max(PRIMEIRO_ANO + 4, new Date().getUTCFullYear() + 4);
  return Array.from({ length: ultimo - PRIMEIRO_ANO + 1 }, (_, k) => PRIMEIRO_ANO + k);
}

export async function opcoesConcelhos(): Promise<ConcelhoOpcao[]> {
  const nomes = new Map(DISTRITOS.map((d) => [d.codigo, d.nome]));
  const lista: ConcelhoOpcao[] = (await concelhos()).map((c) => ({
    codigo: c.codigo,
    nome: c.nome,
    regiao: c.distrito === "20" ? "acores" : c.distrito === "30" ? "madeira" : "continente",
    distrito: c.distrito === "20" ? "Região Autónoma dos Açores" : c.distrito === "30" ? "Região Autónoma da Madeira" : `Distrito ${deLugar(nomes.get(c.distrito) ?? "")}`,
  }));
  // Os distritos pela ordem dos códigos, os Açores e a Madeira no fim; dentro de cada um, por nome.
  const ordem = new Map<string, number>();
  for (const c of lista) if (!ordem.has(c.distrito)) ordem.set(c.distrito, ordem.size);
  return lista.sort((x, y) => (ordem.get(x.distrito)! - ordem.get(y.distrito)!) || x.nome.localeCompare(y.nome, "pt"));
}
