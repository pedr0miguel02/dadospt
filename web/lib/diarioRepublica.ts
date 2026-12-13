/**
 * Os atos da 1.ª série do Diário da República dos últimos dias, com o sumário oficial
 * (data/parlamento/diario-republica.json, pipeline/diario_republica.py).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface AtoDR { id: string; tipo: string; numero: string; data: string; diario?: string; suplemento: boolean; emissor: string; sumario: string; url: string }
export interface DadosDR { atos: AtoDR[]; fonte: string; url: string; atualizado: string }

let cache: DadosDR | null | undefined;
export function dadosDR(): DadosDR | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "parlamento", "diario-republica.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosDR) : null;
    cache = d && d.atos.length ? d : null;
  }
  return cache;
}

/** Os grupos de tipos de ato, pela ordem em que aparecem nos filtros. */
export const GRUPOS_DR: { id: string; nome: string; tipos: RegExp }[] = [
  { id: "leis", nome: "Leis", tipos: /^Lei( Orgânica)?$/ },
  { id: "decretos-lei", nome: "Decretos-leis", tipos: /^Decreto-Lei$/ },
  { id: "resolucoes-cm", nome: "Resoluções do Conselho de Ministros", tipos: /^Resolução do Conselho de Ministros$/ },
  { id: "resolucoes-ar", nome: "Resoluções da Assembleia", tipos: /^Resolução da Assembleia da República$/ },
  { id: "portarias", nome: "Portarias", tipos: /^Portaria$/ },
  { id: "presidente", nome: "Decretos do Presidente", tipos: /^Decreto do Presidente da República$/ },
  { id: "regioes", nome: "Regiões autónomas", tipos: /Regional/ },
];
export function grupoDe(tipo: string): string {
  return GRUPOS_DR.find((g) => g.tipos.test(tipo))?.id ?? "outros";
}
