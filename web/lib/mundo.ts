/**
 * Portugal no mundo (página /mundo): indicadores do Banco Mundial para todos os países do mundo, com a
 * União Europeia e o mundo como referências (data/paises/mundo.json) e as séries desde 1990 de um
 * conjunto de países (data/paises/mundo-series.json), tudo de pipeline/mundo.py.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { PAISES } from "./paisesMundo";

import type { DadosMundo, IndicadorLeve } from "./mundoComum";

export * from "./mundoComum";

let cache: DadosMundo | null | undefined;
export function dadosMundo(): DadosMundo | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "paises", "mundo.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosMundo) : null;
    cache = d && d.indicadores?.length && d.indicadores[0].ultimos ? d : null;
  }
  return cache;
}

/** Só tira o ruído dos números com vírgula flutuante (0,30000000000000004); não arredonda os valores. */
const arred = (v: number) => Number(v.toPrecision(12));
export function indicadoresLeves(d: DadosMundo): IndicadorLeve[] {
  return d.indicadores.map(({ ultimos, ...resto }) => {
    const ano = ultimos.PT[0];
    const minimo = Number(ano) - 4;
    const pontos = Object.entries(ultimos)
      .filter(([p, [a]]) => PAISES[p] && d.paises[p] && Number(a) >= minimo)
      .map(([p, [a, v]]) => [p, arred(v), a] as [string, number, string]);
    const ref = (k: string): [number, string] | null => (ultimos[k] && Number(ultimos[k][0]) >= minimo ? [arred(ultimos[k][1]), ultimos[k][0]] : null);
    return { ...resto, ano, pontos, ue: ref("EU"), mundo: ref("1W") };
  });
}
