/** Lê data/imi/ihpc-classes.json: a inflação e o peso de cada classe de despesa (Eurostat, IHPC). */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface DadosInflacaoClasses {
  mes: string;
  ano_pesos: string;
  total: number;
  total_serie: Record<string, number>;
  classes: { codigo: string; nome: string; taxa: number; peso: number; serie: Record<string, number> }[];
  fonte: string;
  urls: { taxas: string; pesos: string };
  atualizado: string;
  lido: string;
}

export function dadosInflacaoClasses(): DadosInflacaoClasses | null {
  const f = path.join(process.cwd(), "..", "data", "imi", "ihpc-classes.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosInflacaoClasses) : null;
}
