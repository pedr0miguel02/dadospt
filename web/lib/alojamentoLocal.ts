/** Lê data/autarquias/alojamento-local.json (Registo Nacional de Alojamento Local, agregado). */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface DadosAlojamento {
  total: number;
  utentes: number;
  ultimo_registo: string;
  modalidades: { nome: string; n: number; utentes: number }[];
  concelhos: Record<string, { nome: string; n: number; utentes: number; mod: Record<string, number> }>;
  freguesias: Record<string, { nome: string; concelho: string; n: number; utentes: number }>;
  freguesias_com_al: number;
  por_ano: { ano: string; n: number }[];
  por_mes: { mes: string; n: number }[];
  fonte: string;
  licenca: string;
  pagina: string;
  atualizado: string;
  lido: string;
}

let cache: DadosAlojamento | null | undefined;
export function dadosAlojamento(): DadosAlojamento | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "autarquias", "alojamento-local.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosAlojamento) : null;
  }
  return cache;
}
