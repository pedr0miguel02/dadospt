/**
 * Os dados do simulador do método de Hondt: as legislativas com todos os círculos (os 20 do
 * território nacional e os dois da emigração), com os votos de cada lista e os mandatos oficiais.
 */
import { nacionais } from "./eleicoes";
import type { Resultado } from "./eleicoesCalc";

export interface CirculoHondt { c: string; nome: string; lugares: number; votantes: number; votos: Record<string, number>; mandatos: Record<string, number> }
export interface EleicaoHondt { id: string; data: string; pagina: string; circulos: CirculoHondt[] }

const NOMES_FORA: Record<string, string> = { EU: "Europa", FE: "Fora da Europa" };

export function dadosHondt(): { eleicoes: EleicaoHondt[]; fonte: { entidade: string; pagina: string } } {
  const { fonte, eleicoes } = nacionais("legislativas");
  const r: EleicaoHondt[] = [];
  for (const e of eleicoes) {
    const fora = e.circulos_fora ?? {};
    if (!fora.EU || !fora.FE) continue;
    const circulos: CirculoHondt[] = [];
    const juntar = (c: string, nome: string, x: Resultado) => {
      const mandatos = Object.fromEntries(Object.entries(x.mandatos ?? {}).filter(([, n]) => n > 0));
      const lugares = Object.values(mandatos).reduce((s, n) => s + n, 0);
      if (lugares > 0) circulos.push({ c, nome, lugares, votantes: x.votantes ?? 0, votos: x.votos ?? {}, mandatos });
    };
    for (const [c, x] of Object.entries(e.distritos ?? {})) juntar(c, x.nome ?? c, x);
    for (const [c, x] of Object.entries(fora)) juntar(c, NOMES_FORA[c] ?? x.nome ?? c, x);
    circulos.sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    const total = circulos.reduce((s, c) => s + c.lugares, 0);
    if (total !== 230) continue;
    r.push({ id: e.id, data: e.data, pagina: e.pagina, circulos });
  }
  r.sort((a, b) => b.id.localeCompare(a.id));
  return { eleicoes: r, fonte };
}
