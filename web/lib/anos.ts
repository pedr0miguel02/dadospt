/** Os anos com página "… em números" (app/ano/[ano]). Sem leitura de ficheiros: serve em qualquer página. */
import { hojeLisboa } from "./calendario";

/** O primeiro ano com página (o site começou em 2026; o ano anterior já tem os dados do ano inteiro). */
export const PRIMEIRO_ANO = 2025;

/** Os anos com página: os anteriores ao atual e o atual a partir de dezembro (à data da compilação). */
export function anosComPagina(hoje = hojeLisboa()): number[] {
  const ano = Number(hoje.slice(0, 4));
  const ultimo = Number(hoje.slice(5, 7)) >= 12 ? ano : ano - 1;
  const res: number[] = [];
  for (let a = PRIMEIRO_ANO; a <= ultimo; a++) res.push(a);
  return res;
}
