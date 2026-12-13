/**
 * Portugal no mundo (página /mundo): indicadores do Banco Mundial para Portugal, a União Europeia e
 * países de fora da UE (data/paises/mundo.json, pipeline/mundo.py).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface IndicadorMundo {
  id: string;
  nome: string;
  unidade: string;
  casas: number;
  polaridade: "mais_melhor" | "menos_melhor" | "neutra";
  descricao: string;
  url: string;
  /** {país ISO 2: {ano: valor}}; "EU" é a União Europeia. */
  valores: Record<string, Record<string, number>>;
}
export interface DadosMundo { paises: Record<string, string>; indicadores: IndicadorMundo[]; fonte: string; licenca: string; url: string; atualizado: string }

let cache: DadosMundo | null | undefined;
export function dadosMundo(): DadosMundo | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "paises", "mundo.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosMundo) : null;
  }
  return cache;
}

/** O último valor de cada país (no máximo quatro anos antes do mais recente do indicador). */
export function ultimos(i: IndicadorMundo): { pais: string; ano: string; valor: number }[] {
  const todos = Object.entries(i.valores).map(([pais, v]) => {
    const anos = Object.keys(v).sort();
    const ano = anos[anos.length - 1];
    return { pais, ano, valor: v[ano] };
  });
  const recente = Math.max(...todos.map((x) => Number(x.ano)));
  return todos.filter((x) => Number(x.ano) >= recente - 4);
}

/** Do melhor para o pior (ou, sem melhor nem pior, do maior para o menor), sem a média da UE. */
export function ordenar(i: IndicadorMundo, xs: { pais: string; valor: number }[]) {
  const s = [...xs].filter((x) => x.pais !== "EU");
  return s.sort((a, b) => (i.polaridade === "menos_melhor" ? a.valor - b.valor : b.valor - a.valor));
}
