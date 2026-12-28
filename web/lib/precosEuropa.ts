/** Lê data/temas/precos-europa.json e escreve as frases da análise. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { PAISES_UE } from "./paisesUE";
import { type DadosPrecos, type PaisPrecos, PRODUTOS } from "./precosEuropaTipos";

let cache: DadosPrecos | null | undefined;
export function dadosPrecosEuropa(): DadosPrecos | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "temas", "precos-europa.json");
  return (cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosPrecos) : null);
}

/** «da Alemanha» → «na Alemanha»; «de Portugal» → «em Portugal». */
const em = (de: string) => de.replace(/^da /, "na ").replace(/^do /, "no ").replace(/^dos /, "nos ").replace(/^de /, "em ");
export const PAISES_PRECOS: PaisPrecos[] = [
  ...PAISES_UE.map((p) => ({ codigo: p.codigo, numerico: p.numerico, nome: p.nome, de: p.de, em: em(p.de), ue: true })),
  ...([["IS", "352", "Islândia", "da Islândia"], ["NO", "578", "Noruega", "da Noruega"], ["UK", "826", "Reino Unido", "do Reino Unido"], ["CH", "756", "Suíça", "da Suíça"]] as const).map(([codigo, numerico, nome, de]) => ({ codigo, numerico, nome, de, em: em(de), ue: false })),
].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));

const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pc = (v: number) => `${n1(Math.abs(v - 100))} %`;
const maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

export function analisePrecos(d: DadosPrecos): Achado[] {
  const k = d.anos.length - 1, ano = d.anos[k], out: Achado[] = [];
  const l = PRODUTOS.filter((p) => d.produtos[p.id]?.PT?.[k]).map((p) => ({ ...p, v: d.produtos[p.id].PT[k]!, es: d.produtos[p.id].ES?.[k] ?? null }));
  const caro = [...l].sort((a, b) => b.v - a.v), barato = [...caro].reverse();
  const c = d.conjunto, u = c.anos.length - 1, pt = c.valores.PT;
  const lugar = PAISES_UE.map((p) => c.valores[p.codigo]?.[u] ?? null).filter((v): v is number => v !== null).sort((a, b) => b - a);
  out.push({ destaque: n1(pt[u]!), texto: `Em ${c.anos[u]}, os bens e serviços consumidos pelas famílias custavam em Portugal **${pc(pt[u]!)} menos** do que na média da União. Portugal era o ${lugar.indexOf(pt[u]!) + 1}.º país mais caro dos ${lugar.length}. Em ${c.anos[0]}, a diferença era de ${pc(pt[0]!)}.` });
  out.push({ destaque: `+${pc(caro[0].v)}`, texto: `**${maiuscula(caro[0].frase)}** ${caro[0].plural ? "têm" : "tem"} a maior diferença acima da média: ${caro[0].plural ? "custam" : "custa"} mais ${pc(caro[0].v)} do que na média da União. Seguem-se ${caro[1].frase} (mais ${pc(caro[1].v)}) e ${caro[2].frase} (mais ${pc(caro[2].v)}).` });
  out.push({ destaque: `−${pc(barato[0].v)}`, texto: `**${maiuscula(barato[0].frase)}** ${barato[0].plural ? "têm" : "tem"} a maior diferença abaixo da média: menos ${pc(barato[0].v)}. Seguem-se ${barato[1].frase} (menos ${pc(barato[1].v)}) e ${barato[2].frase} (menos ${pc(barato[2].v)}).` });
  const acima = l.filter((p) => p.v > 100).length;
  out.push({ destaque: `${acima} em ${l.length}`, texto: `Em ${ano}, **${acima} dos ${l.length} grupos de produtos** desta página custavam mais em Portugal do que na média da União.` });
  const comES = l.filter((p) => p.es !== null), mais = comES.filter((p) => p.v > p.es!), dif = [...comES].sort((a, b) => (b.v - b.es!) - (a.v - a.es!))[0];
  out.push({ destaque: `${mais.length} em ${comES.length}`, texto: `Grupos de produtos **mais caros em Portugal do que em Espanha**. A maior diferença é n${dif.frase.startsWith("a") ? "a" : "o"}${dif.frase.slice(1)}: ${n1(dif.v)} em Portugal e ${n1(dif.es!)} em Espanha, com a média da União igual a 100.` });
  const primeiro = d.produtos.A0101.PT.findIndex((v) => v !== null);
  if (primeiro >= 0 && primeiro < k) {
    const [a, b] = [d.produtos.A0101.PT[primeiro]!, d.produtos.A0101.PT[k]!];
    out.push({ destaque: n1(b), texto: `Os alimentos custam em Portugal **${b >= 100 ? "mais" : "menos"} ${pc(b)}** do que na média da União. Em ${d.anos[primeiro]}, custavam ${a >= 100 ? "mais" : "menos"} ${pc(a)}.` });
  }
  return out;
}
