/** Os dados da página do PISA, lidos na compilação (data/temas/pisa.json, da OCDE). */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import type { DadosPisa, Disciplina, Notas } from "./pisaTipos";

interface Bruto { url: string; ciclos: number[]; ocde: string[]; nomes: Record<string, string>; reserva: string[]; disciplinas: Record<Disciplina, Omit<Notas, "raparigas" | "rapazes" | "origem"> & { raparigas: Record<string, (number | null)[]>; rapazes: Record<string, (number | null)[]>; origem: Record<string, (number[] | null)[]> }> }

export function dadosPisa(): DadosPisa {
  const d = JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "temas", "pisa.json"), "utf-8")) as Bruto;
  const notas = Object.fromEntries((Object.keys(d.disciplinas) as Disciplina[]).map((k) => { const x = d.disciplinas[k]; return [k, { media: x.media, erro: x.erro, extremos: x.extremos, raparigas: x.raparigas.PT, rapazes: x.rapazes.PT, origem: x.origem.PT }]; })) as DadosPisa["notas"];
  return { ciclos: d.ciclos, ocde: d.ocde, nomes: d.nomes, reserva: d.reserva, notas };
}
