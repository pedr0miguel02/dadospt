/** Os dados da página do comércio com o mundo, lidos na compilação (data/temas/comercio-mundo.json: Eurostat e INE). */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import type { ConcelhoComercio, Familia, PaisComercio, Setor } from "./comercioMundoTipos";
import { SETORES } from "./comercioMundoTipos";
import { nomePais } from "./paisesMundo";

interface Bruto { atualizado: string; anos: number[]; total: { exp: number[]; imp: number[] }; familias: Familia[]; paises: Record<string, Omit<PaisComercio, "nome">>; anoConcelhos: number; concelhos: Record<string, ConcelhoComercio> }
let bruto: Bruto | null = null;
const ler = () => (bruto ??= JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "temas", "comercio-mundo.json"), "utf-8")) as Bruto);

/** Os nomes dos conjuntos que o INE só dá por capítulo, em cada concelho. */
const DO_INE: Record<string, { nome: string; setor: Setor }> = { energia: { nome: "Combustíveis e energia", setor: "energia" }, automoveis: { nome: "Automóveis, peças e outros veículos", setor: "veiculos" } };

export function dadosComercioMundo() {
  const d = ler(), ordem = Object.keys(SETORES), u = d.anos.length - 1;
  const semPaises = (l: [string, number][]) => l.filter(([k]) => k.length === 2).slice(0, 10);
  const familias = d.familias.map((f) => ({ ...f, exp: f.exp.map((v) => Math.max(0, Math.round(v))), imp: f.imp.map((v) => Math.max(0, Math.round(v))), paraOnde: semPaises(f.paraOnde), deOnde: semPaises(f.deOnde) })).sort((a, b) => ordem.indexOf(a.setor) - ordem.indexOf(b.setor) || (a.id === "outros" ? 1 : b.id === "outros" ? -1 : b.exp[u] - a.exp[u]));
  // Só os países com trocas que se vejam no globo: os outros somam menos de um por mil
  const paises = Object.fromEntries(Object.entries(d.paises).filter(([k, p]) => k.length === 2 && p.exp[u] + p.imp[u] >= 1).map(([k, p]) => [k, { ...p, nome: nomePais(k), exp: p.exp.map((v) => Math.round(v * 10) / 10), imp: p.imp.map((v) => Math.round(v * 10) / 10) }])) as Record<string, PaisComercio>;
  const produtos: Record<string, { nome: string; setor: Setor }> = { ...Object.fromEntries(familias.map((f) => [f.id, { nome: f.nome, setor: f.setor }])), ...DO_INE };
  return { anos: d.anos, total: d.total, familias, paises, produtos, anoConcelhos: d.anoConcelhos, concelhos: d.concelhos, situado: Object.values(d.concelhos).reduce((s, c) => s + c.exp, 0) / d.total.exp[d.anos.indexOf(d.anoConcelhos)], bordo: d.paises.bordo?.exp[u] ?? 0, atualizado: d.atualizado };
}
export type DadosComercioMundo = ReturnType<typeof dadosComercioMundo>;
