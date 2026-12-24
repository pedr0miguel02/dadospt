/** Lê data/meteorologia/albufeiras.json (no servidor, ao compilar). */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Boletim, DadosAlbufeiras } from "./albufeirasTipos";

let cache: DadosAlbufeiras | null | undefined;

export function dadosAlbufeiras(): DadosAlbufeiras | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "meteorologia", "albufeiras.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosAlbufeiras) : null;
  }
  return cache;
}

/** O boletim de há cerca de um ano (entre 358 e 372 dias antes), se houver. */
export function boletimHaUmAno(d: DadosAlbufeiras, ultimo: Boletim): Boletim | null {
  const alvo = Date.parse(`${ultimo.data}T12:00:00Z`) - 365 * 86_400_000;
  let melhor: Boletim | null = null;
  for (const b of d.boletins) {
    const dist = Math.abs(Date.parse(`${b.data}T12:00:00Z`) - alvo) / 86_400_000;
    if (dist <= 7 && (!melhor || dist < Math.abs(Date.parse(`${melhor.data}T12:00:00Z`) - alvo) / 86_400_000)) melhor = b;
  }
  return melhor;
}
