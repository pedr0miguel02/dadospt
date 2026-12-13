/**
 * Os hospitais e as unidades locais de saúde do SNS com os indicadores de acesso (Portal da
 * Transparência do SNS): data/autarquias/saude-hospitais.json (pipeline/saude_hospitais.py).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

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
