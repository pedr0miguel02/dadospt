/**
 * As águas balneares de cada concelho pela classe de qualidade (INE, com dados da Agência Portuguesa
 * do Ambiente): data/autarquias/aguas-balneares.json (pipeline/aguas_balneares.py).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface DadosAguas {
  ano: string;
  /** O código do total das classes. */
  total: string;
  classes: { c: string; n: string }[];
  pais: Record<string, number>;
  concelhos: Record<string, Record<string, number>>;
  fonte: string;
  url: string;
  lido: string;
}

let cache: DadosAguas | null | undefined;
export function dadosAguas(): DadosAguas | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "autarquias", "aguas-balneares.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosAguas) : null;
    cache = d && Object.keys(d.concelhos).length ? d : null;
  }
  return cache;
}

/** A classe pelo nome que o INE lhe dá: a chave das cores e da ordem no site. */
export function tipoClasse(nome: string): "excelente" | "boa" | "aceitavel" | "ma" | "sem" | "outra" {
  const n = nome.toLowerCase();
  if (n.includes("excel")) return "excelente";
  if (n.startsWith("boa") || n === "boa") return "boa";
  if (n.includes("aceit")) return "aceitavel";
  if (n.startsWith("má") || n.startsWith("ma ") || n === "ma" || n.includes("insuficiente")) return "ma";
  if (n.includes("sem")) return "sem";
  return "outra";
}

const ORDEM = ["excelente", "boa", "aceitavel", "ma", "sem", "outra"];
export function classesOrdenadas(d: DadosAguas) {
  return [...d.classes].map((c) => ({ ...c, tipo: tipoClasse(c.n) })).sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo));
}
