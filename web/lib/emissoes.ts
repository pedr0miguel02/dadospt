/** Emissões das instalações e companhias portuguesas no comércio europeu de licenças (data/temas/emissoes.json, ver pipeline/emissoes.py). */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { DadosEmissoes } from "./emissoesTipos";
import { nomeEntidade } from "./nomeEntidade";

let cache: DadosEmissoes | null | undefined;
export function dadosEmissoes(): DadosEmissoes | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "temas", "emissoes.json");
  if (!existsSync(f)) return (cache = null);
  const d = JSON.parse(readFileSync(f, "utf-8")) as DadosEmissoes;
  return (cache = { ...d, instalacoes: d.instalacoes.map((i) => ({ ...i, n: nomeEntidade(/^Insdustria/.test(i.n) ? i.t : i.n), t: nomeEntidade(i.t) })) });
}
