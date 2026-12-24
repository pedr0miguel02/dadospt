/**
 * Os hospitais e as unidades locais de saúde do SNS com os indicadores de acesso (Portal da
 * Transparência do SNS): data/autarquias/saude-hospitais.json (pipeline/saude_hospitais.py).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { lerSerie } from "./dados";
import type { FichaHospital, MedidaHospital } from "./hospitaisTipos";


export interface IndicadorHospital { id: string; nome: string; unidade: string; casas: number; polaridade: "mais_melhor" | "menos_melhor" | "neutra"; descricao: string; periodo: string; url: string }
export interface Instituicao { n: string; r: string; lat: number; lon: number; v: Record<string, number> }
export interface DadosHospitais { indicadores: IndicadorHospital[]; instituicoes: Instituicao[]; fonte: string; url: string; atualizado: string }

let cache: DadosHospitais | null | undefined;
export function dadosHospitais(): DadosHospitais | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "autarquias", "saude-hospitais.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosHospitais) : null;
    cache = d && d.instituicoes.length ? d : null;
  }
  return cache;
}

/* O nome de cada instituição nas séries do Portal da Transparência (pt.saude.<medida>.<nome>), quando não sai do nome por extenso */
const OUTROS: Record<string, string> = { centro: "ipo-coimbra", lisboa: "ipo-lisboa", porto: "ipo-porto", "povoa-de-varzim-vila-do-conde": "povoa-varzim-vila-conde", "dao-lafoes": "viseu-dao-lafoes", "tras-os-montes-e-alto-douro": "tras-os-montes-alto-douro", "vila-nova-de-gaia-espinho": "gaia-espinho" };
function slugHospital(nome: string): string {
  const s = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/unidade local de saude|instituto portugues oncologia f\. gentil/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").replace(/^(do|da|de|dos|das)-/, "");
  return OUTROS[s] ?? s;
}
const MEDIDAS: [MedidaHospital, string][] = [["urgencias", "urgencias"], ["consultas", "consultas-hospitais"], ["cirurgias", "cirurgias"], ["partos", "partos"], ["trabalhadores", "trabalhadores-sns"], ["espera", "espera-cirurgia"], ["divida", "divida-sns"]];
/** O que cada instituição fez, ano a ano, e quantos lá trabalham, quantos esperam e quanto deve, mês a mês. */
export function fichasHospitais(): FichaHospital[] {
  return (dadosHospitais()?.instituicoes ?? []).map((i) => ({ n: i.n, m: Object.fromEntries(MEDIDAS.flatMap(([k, id]) => { const f = lerSerie(`pt.saude.${id}.${slugHospital(i.n)}`), l = f?.observacoes.filter((o) => o.valor !== null).map((o) => [o.periodo, o.valor as number] as [string, number]); return l?.length ? [[k, l]] : []; })) }));
}
