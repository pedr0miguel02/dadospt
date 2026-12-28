/** Lê data/temas/eletricidade.json e escreve as frases da análise. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type DadosEletricidade, FONTES_ELETRICAS, type Mensal } from "./eletricidadeTipos";
import { periodoLongo } from "./periodos";

let cache: DadosEletricidade | null | undefined;
export function dadosEletricidade(): DadosEletricidade | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "temas", "eletricidade.json");
  return (cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosEletricidade) : null);
}

const pc = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} %`;
const gwh = (v: number) => `${Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0")}\u00a0GWh`;
const lista = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
const mes = (m: string) => periodoLongo(m, "mensal").replace(/^./, (c) => c.toLowerCase());
const extremo = (l: Mensal, sinal: 1 | -1) => l.reduce<number>((a, v, i) => (v !== null && (l[a] === null || (v - l[a]!) * sinal > 0) ? i : a), 0);

/** O mês mais recente com valores de pelo menos 25 países. */
export function mesDosPaises(d: DadosEletricidade): number {
  const v = Object.values(d.paises.valores);
  for (let i = d.paises.meses.length - 1; i >= 0; i--) if (v.filter((x) => typeof x.RA000?.[i] === "number").length >= 25) return i;
  return 0;
}

export function analiseEletricidade(d: DadosEletricidade, nomes: Record<string, string>): Achado[] {
  const n = d.meses.length - 1, out: Achado[] = [];
  const ren = d.pc.RA000, maior = FONTES_ELETRICAS.filter((f) => d.pc[f.id]?.[n]).sort((a, b) => d.pc[b.id][n]! - d.pc[a.id][n]!);
  out.push({ destaque: pc(ren[n]!), texto: `Em ${mes(d.meses[n])}, **${pc(ren[n]!)}** da eletricidade produzida em Portugal foi de origem renovável. As principais fontes foram ${lista(maior.slice(0, 3).map((f) => `${f.de} (${pc(d.pc[f.id][n]!)})`))}.` });
  const alto = extremo(ren, 1), baixo = extremo(ren, -1);
  out.push({ destaque: pc(ren[alto]!), texto: `O mês com mais renováveis desde ${d.meses[0].slice(0, 4)} foi **${mes(d.meses[alto])}**; o que teve menos foi ${mes(d.meses[baixo])}, com ${pc(ren[baixo]!)}.` });
  const homologo = d.meses.indexOf(`${d.meses[0].slice(0, 4)}${d.meses[n].slice(4)}`), sol = d.pc.RA400;
  if (homologo >= 0 && sol?.[homologo] && sol[n]) out.push({ destaque: pc(sol[n]!), texto: `A energia solar representou **${pc(sol[n]!)}** da eletricidade em ${mes(d.meses[n])}. No mesmo mês de ${d.meses[homologo].slice(0, 4)}, representou ${pc(sol[homologo]!)}.` });
  const carvao = d.gwh.C0000;
  if (carvao) {
    const ult = carvao.reduce<number>((a, v, i) => (v ? i : a), -1);
    if (ult >= 0 && ult < n - 6) out.push({ destaque: d.meses[ult].slice(0, 4), texto: `**${mes(d.meses[ult]).replace(/^./, (c) => c.toUpperCase())}** foi o último mês com eletricidade produzida a carvão. Em ${mes(d.meses[0])}, o carvão representava ${pc(d.pc.C0000[0]!)}.` });
  }
  const vento = extremo(d.gwh.RA300, 1), agua = extremo(d.gwh.RA100, 1), luz = extremo(d.gwh.RA400, 1);
  out.push({ destaque: gwh(d.gwh.RA300[vento]!), texto: `O mês com mais eletricidade eólica foi **${mes(d.meses[vento])}**. O máximo da hídrica é de ${mes(d.meses[agua])} (${gwh(d.gwh.RA100[agua]!)}) e o da solar de ${mes(d.meses[luz])} (${gwh(d.gwh.RA400[luz]!)}).` });
  const imp = extremo(d.trocas.importada, 1), vende = d.meses.filter((_, i) => (d.trocas.exportada[i] ?? 0) > (d.trocas.importada[i] ?? 0));
  out.push({ destaque: gwh(d.trocas.importada[imp]!), texto: `Importação de eletricidade em **${mes(d.meses[imp])}**, o mês com mais importações. ${vende.length ? `O último mês com mais exportações do que importações foi ${mes(vende[vende.length - 1])}.` : ""}` });
  const j = mesDosPaises(d), l = Object.entries(d.paises.valores).filter(([g, x]) => g !== "EU" && typeof x.RA000?.[j] === "number").sort((a, b) => b[1].RA000[j]! - a[1].RA000[j]!), pos = l.findIndex(([g]) => g === "PT");
  if (pos >= 0) out.push({ destaque: `${pos + 1}.º`, texto: `Em ${mes(d.paises.meses[j])}, Portugal foi o **${pos + 1}.º dos ${l.length} países da União** com maior peso das renováveis.${pos ? ` ${pos > 3 ? "Os primeiros são" : "À frente:"} ${lista(l.slice(0, Math.min(pos, 3)).map(([g]) => nomes[g] ?? g))}.` : ""}` });
  return out;
}
