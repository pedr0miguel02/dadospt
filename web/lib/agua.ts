/** Lê data/temas/agua.json (ERSAR e INE) e prepara a página da água da torneira. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type ConcelhoAgua, type DadosAgua, type IndicadorAgua, type Ramo, RAMOS } from "./aguaTipos";
import { deLugar, emLugar } from "./lugares";
import { nomeEntidade } from "./nomeEntidade";

interface Balanco { entrada: number; medida: number; faturadaSemMedir: number; gratisMedida: number; gratisSemMedir: number; furtada: number; erros: number; fugas: number }
interface Ficheiro {
  fonte: string; url: string; nota: string; fonteSegura: string; urlSegura: string; atualizado: string; anoEncargo: number; anoIndicadores: number; comTaxasDesde: number; entidades: number; balanco: Balanco;
  indicadores: { codigo: string; ramo: Ramo; nome: string; unidade: string; nota: string }[]; valores: Record<string, Record<string, [number, number]>>;
  concelhos: Record<string, { entidades: Partial<Record<Ramo, [string, number][]>>; encargo: Partial<Record<Ramo, Record<string, number>>>; social?: Partial<Record<Ramo, number>>; modelo?: Partial<Record<Ramo, string>>; balanco?: Balanco }>;
  segura: Record<string, { pais: number; concelhos: Record<string, number> }>;
}

// Os indicadores que se mostram, por ordem, com o nome em linguagem corrente e a unidade por extenso
const LEGIVEL: [string, string, string][] = [
  ["AA04b", "Água segura", "%"], ["AA08b", "Água que entra na rede e não é cobrada", "%"], ["AA15b", "Fugas, por ramal", "litros por dia"], ["AA15b*", "Fugas, por quilómetro de rede", "m³ por dia"], ["AA03b", "Falhas de mais de quatro horas", "por mil ramais"],
  ["AA10b", "Avarias nas condutas", "por 100 km"], ["AA09b", "Condutas renovadas por ano", "%"], ["AA05b", "Reclamações e pedidos com resposta a tempo", "%"], ["AA06b", "Receitas face aos gastos", "%"], ["AA02b", "Peso da conta no rendimento das famílias", "%"], ["AA07b", "Casas que aderiram à rede", "%"],
  ["AR04b", "Inundações de esgoto", "por mil ramais"], ["AR10b", "Coletores com colapso estrutural", "por 100 km"], ["AR09b", "Coletores renovados por ano", "%"], ["AR11b", "Coletores antigos inspecionados", "%"], ["AR20b", "Descargas de emergência controladas", "%"], ["AR05b", "Reclamações e pedidos com resposta a tempo", "%"], ["AR06b", "Receitas face aos gastos", "%"], ["AR03b", "Peso da conta no rendimento das famílias", "%"], ["AR08b", "Casas que aderiram à rede", "%"],
  ["RU19b", "Resíduos recolhidos em separado", "%"], ["RU04b", "Lavagem dos contentores", "vezes por ano"], ["RU08b", "Viaturas de recolha disponíveis", "%"], ["RU09b", "Quilómetros feitos por cada viatura", "km"], ["RU06b", "Reclamações e pedidos com resposta a tempo", "%"], ["RU07b", "Receitas face aos gastos", "%"], ["RU03b", "Peso da conta no rendimento das famílias", "%"],
];
const cem = (b: Balanco): number[] => { const l = [b.medida + b.faturadaSemMedir, b.fugas, b.erros, b.gratisMedida + b.gratisSemMedir, b.furtada], t = l.reduce((s, x) => s + x, 0); return l.map((x) => Math.round((x / t) * 1000) / 10); };
/** «CM de Lisboa» → «Câmara de Lisboa»; as siglas dos serviços municipalizados ficam por extenso. */
const entidade = (n: string) => nomeEntidade(n.replace(/^CM d(e|o|a)\b/, "Câmara d$1").replace(/^SM d(e|o|a)\b/, "Serviços municipalizados d$1").replace(/^SMAS d(e|o|a)\b/, "Serviços municipalizados d$1").replace(/ \(Parceria Estado\/municípios\)/, ""));

let c: (DadosAgua & { ficheiro: Omit<Ficheiro, "concelhos" | "valores">; anos: number[]; anosSegura: number[]; segPais: number[]; indicadores: IndicadorAgua[]; total: number[] }) | null | undefined;
export function dadosAgua() {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "agua.json");
  if (!existsSync(f)) return (c = null);
  const { concelhos: C, valores, ...resto } = JSON.parse(readFileSync(f, "utf-8")) as Ficheiro;
  const anos = [...new Set(Object.values(C).flatMap((x) => RAMOS.flatMap((r) => Object.keys(x.encargo[r.id] ?? {}))))].map(Number).sort((a, b) => a - b), anosSegura = Object.keys(resto.segura).map(Number).sort((a, b) => a - b);
  const quantos = new Map<string, number>();
  for (const x of Object.values(C)) { const e = x.entidades.AA?.[0]?.[0]; if (e) quantos.set(e, (quantos.get(e) ?? 0) + 1); }
  const indicadores = LEGIVEL.flatMap(([codigo, nome, unidade]) => { const i = resto.indicadores.find((x) => x.codigo === codigo), v = Object.values(valores[codigo] ?? {}); return i && v.length ? [{ codigo, ramo: i.ramo, nome, oficial: i.nome, unidade, nota: codigo.startsWith("AA15b") ? "Água perdida em fugas, ruturas e extravasamentos." : i.nota, classes: [1, 2, 3].map((k) => v.filter((x) => x[1] === k).length) as [number, number, number] }] : []; });
  const concelhos: Record<string, ConcelhoAgua> = Object.fromEntries(Object.entries(C).map(([k, x]) => [k, {
    e: Object.fromEntries(Object.entries(x.entidades).map(([r, l]) => [r, l.map(([n, p]) => [entidade(n), Math.round(p)])])), p: Object.fromEntries(RAMOS.map((r) => [r.id, anos.map((a) => x.encargo[r.id]?.[a] ?? null)])), s: x.social ?? {}, g: x.modelo?.AA ?? null, b: x.balanco ? cem(x.balanco) : null,
    partilha: quantos.get(x.entidades.AA?.[0]?.[0] ?? "") ?? 1, v: Object.fromEntries(indicadores.flatMap((i) => (valores[i.codigo][k] ? [[i.codigo, valores[i.codigo][k]]] : []))),
  } satisfies ConcelhoAgua]));
  const segura: Record<string, (number | null)[]> = {};
  for (const [i, a] of anosSegura.entries()) for (const [k, v] of Object.entries(resto.segura[a].concelhos)) (segura[k] ??= anosSegura.map(() => null))[i] = v;
  return (c = { concelhos, segura, ficheiro: resto, anos, anosSegura, segPais: anosSegura.map((a) => resto.segura[a].pais), indicadores, total: cem(resto.balanco) });
}

export function analiseAgua(d: NonNullable<ReturnType<typeof dadosAgua>>, nome: (m: string) => string): Achado[] {
  const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }), n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), e2 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 }), out: Achado[] = [], u = d.anos.length - 1, B = d.ficheiro.balanco;
  const t = Object.entries(d.concelhos).flatMap(([k, x]) => { const l = RAMOS.map((r) => x.p[r.id]?.[u] ?? null); return l.every((v) => v !== null) ? [[k, l.reduce((s: number, v) => s + v!, 0)] as const] : []; }).sort((a, b) => b[1] - a[1]);
  out.push({ destaque: `${n0(t[0][1])} €`, texto: `Custo anual da água, do saneamento e dos resíduos para uma família **${deLugar(nome(t[0][0]))}** com um consumo de 120 m³, em ${d.anos[u]}: o valor mais alto de ${t.length} concelhos. O mais baixo foi o ${deLugar(nome(t.at(-1)![0]))}, ${n0(t.at(-1)![1])} €.` });
  out.push({ destaque: `${n0(B.fugas / 1e6)} hm³`, texto: `de água perdida em **fugas** nas redes do continente em ${d.anos[u]}, em ${n0(B.entrada / 1e6)} hm³ que entraram na rede.` });
  const f = Object.entries(d.concelhos).filter(([, x]) => x.b && x.b[1] >= 50).length, comB = Object.values(d.concelhos).filter((x) => x.b).length;
  out.push({ destaque: n0(f), texto: `Concelhos onde a entidade gestora perde em fugas **metade ou mais** da água que entra na rede, entre os ${comB} com as contas completas.` });
  const us = d.anosSegura.length - 1, pior = Object.entries(d.segura).flatMap(([k, l]) => (l[us] === null ? [] : [[k, l[us]!] as const])).sort((a, b) => a[1] - b[1]);
  out.push({ destaque: `${e2(d.segPais[us])} %`, texto: `Percentagem da água da torneira **controlada e de boa qualidade** no país, em ${d.anosSegura[us]}. O valor mais baixo foi ${e2(pior[0][1])} %, ${emLugar(nome(pior[0][0]))}; ${pior.filter((x) => x[1] >= 99).length} concelhos ficaram nos 99 % ou acima.` });
  const nf = d.indicadores.find((i) => i.codigo === "AA08b");
  if (nf) out.push({ destaque: n0(nf.classes[0]), texto: `Concelhos em que o regulador classifica como **insatisfatória** a percentagem de água não cobrada, em ${d.ficheiro.anoIndicadores}. Só ${nf.classes[2]} têm classificação boa.` });
  const g = d.concelhos, soc = Object.values(g).filter((x) => x.s.AA).length;
  out.push({ destaque: n0(soc), texto: `Concelhos onde há **tarifa social** da água indicada pela entidade gestora, em ${d.anos[u]}, num total de ${Object.keys(g).length} no continente.` });
  return out;
}
