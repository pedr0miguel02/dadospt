/**
 * As regiões de Portugal na Europa (data/paises/regioes.json, ver pipeline/pipeline/regioes_ue.py): para cada
 * indicador, o valor de todas as regiões NUTS 2 da UE no mesmo ano, tal como o Eurostat os publica. Aqui só se
 * ordenam (o lugar de cada região) e se arrumam os nomes.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { PAISES_UE } from "./paisesUE";
import type { Polaridade } from "./tipos";

export interface RegiaoValor {
  codigo: string;
  nome: string;
  pais: string;
  valor: number;
  /** «p» provisório, «u» baixa fiabilidade (sinais do Eurostat). */
  sinal: string;
  /** 1 = o melhor valor (pela direção do indicador). */
  lugar: number;
}

export interface IndicadorRegioes {
  chave: string;
  nome: string;
  unidade: string;
  casas: number;
  polaridade: Polaridade;
  tema: string;
  explicacao: string;
  conjunto: string;
  url: string;
  ano: string;
  ue: number | null;
  portugal: number | null;
  regioes: RegiaoValor[];
}

export interface DadosRegioes {
  indicadores: IndicadorRegioes[];
  verificado: string;
}

/** Nomes das regiões de Portugal (NUTS 2024) em português, e os curtos para os rótulos dos gráficos. */
export const REGIOES_PT: Record<string, { nome: string; curto: string }> = {
  PT11: { nome: "Norte", curto: "Norte" },
  PT15: { nome: "Algarve", curto: "Algarve" },
  PT19: { nome: "Centro", curto: "Centro" },
  PT1A: { nome: "Grande Lisboa", curto: "Grande Lisboa" },
  PT1B: { nome: "Península de Setúbal", curto: "P. Setúbal" },
  PT1C: { nome: "Alentejo", curto: "Alentejo" },
  PT1D: { nome: "Oeste e Vale do Tejo", curto: "Oeste e V. Tejo" },
  PT20: { nome: "Região Autónoma dos Açores", curto: "Açores" },
  PT30: { nome: "Região Autónoma da Madeira", curto: "Madeira" },
};

/** O nome do Eurostat sem as versões noutras línguas («A/B») nem o país entre parênteses («(BE)»). */
function nomeLimpo(codigo: string, nome: string): string {
  const pt = REGIOES_PT[codigo];
  if (pt) return pt.nome;
  return nome.split(/\s*\/\s*/)[0].replace(/\s*\([A-Z]{2}\)\s*$/, "").trim() || codigo;
}

let cache: DadosRegioes | null | undefined;
export function dadosRegioes(): DadosRegioes | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "paises", "regioes.json");
  if (!existsSync(f)) return (cache = null);
  const bruto = JSON.parse(readFileSync(f, "utf-8")) as {
    indicadores: (Omit<IndicadorRegioes, "regioes"> & { regioes: [string, number, string?][] })[];
    nomes: Record<string, string>;
    verificado: string;
  };
  const paises = new Set(PAISES_UE.map((p) => p.codigo));
  const indicadores = bruto.indicadores.map((i) => {
    const lista = i.regioes
      .filter(([c]) => paises.has(c.slice(0, 2)))
      .map(([codigo, valor, sinal]) => ({ codigo, nome: nomeLimpo(codigo, bruto.nomes[codigo] ?? codigo), pais: codigo.slice(0, 2), valor, sinal: sinal ?? "", lugar: 0 }));
    const melhor = i.polaridade === "menos_melhor" ? (a: number, b: number) => a - b : (a: number, b: number) => b - a;
    const ordenada = [...lista].sort((a, b) => melhor(a.valor, b.valor));
    // Valores iguais ficam no mesmo lugar
    ordenada.forEach((r, k) => { r.lugar = k > 0 && ordenada[k - 1].valor === r.valor ? ordenada[k - 1].lugar : k + 1; });
    return { ...i, regioes: ordenada };
  });
  // Por ordem alfabética do nome, como as outras listas do site
  indicadores.sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  return (cache = { indicadores, verificado: bruto.verificado });
}
