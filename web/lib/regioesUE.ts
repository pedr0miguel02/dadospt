/**
 * As regiões de Portugal na Europa (data/paises/regioes.json, ver pipeline/pipeline/regioes_ue.py): para cada
 * indicador, o valor de todas as regiões NUTS 2 da UE no mesmo ano, tal como o Eurostat os publica. Aqui só se
 * ordenam (o lugar de cada região) e se arrumam os nomes.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { PAISES_UE } from "./paisesUE";
import { minuscula } from "./texto";
import type { Polaridade } from "./tipos";

export interface RegiaoValor {
  codigo: string;
  nome: string;
  pais: string;
  valor: number;
  /** «p» provisório, «u» baixa fiabilidade (sinais do Eurostat). */
  sinal: string;
  /** 1 = o melhor valor (pela direção do indicador). */
  lugar: number;
}

export interface IndicadorRegioes {
  chave: string;
  nome: string;
  unidade: string;
  casas: number;
  polaridade: Polaridade;
  tema: string;
  explicacao: string;
  conjunto: string;
  url: string;
  ano: string;
  ue: number | null;
  portugal: number | null;
  regioes: RegiaoValor[];
}

export interface DadosRegioes {
  indicadores: IndicadorRegioes[];
  verificado: string;
}

/** Nomes das regiões de Portugal (NUTS 2024) em português, e os curtos para os rótulos dos gráficos. */
export const REGIOES_PT: Record<string, { nome: string; curto: string }> = {
  PT11: { nome: "Norte", curto: "Norte" },
  PT15: { nome: "Algarve", curto: "Algarve" },
  PT19: { nome: "Centro", curto: "Centro" },
  PT1A: { nome: "Grande Lisboa", curto: "Grande Lisboa" },
  PT1B: { nome: "Península de Setúbal", curto: "P. Setúbal" },
  PT1C: { nome: "Alentejo", curto: "Alentejo" },
  PT1D: { nome: "Oeste e Vale do Tejo", curto: "Oeste e V. Tejo" },
  PT20: { nome: "Região Autónoma dos Açores", curto: "Açores" },
  PT30: { nome: "Região Autónoma da Madeira", curto: "Madeira" },
};

/** O nome do Eurostat sem as versões noutras línguas («A/B») nem o país entre parênteses («(BE)»). */
function nomeLimpo(codigo: string, nome: string): string {
  const pt = REGIOES_PT[codigo];
  if (pt) return pt.nome;
  return nome.split(/\s*\/\s*/)[0].replace(/\s*\([A-Z]{2}\)\s*$/, "").trim() || codigo;
}

let cache: DadosRegioes | null | undefined;
export function dadosRegioes(): DadosRegioes | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "paises", "regioes.json");
  if (!existsSync(f)) return (cache = null);
  const bruto = JSON.parse(readFileSync(f, "utf-8")) as {
    indicadores: (Omit<IndicadorRegioes, "regioes"> & { regioes: [string, number, string?][] })[];
    nomes: Record<string, string>;
    verificado: string;
  };
  const paises = new Set(PAISES_UE.map((p) => p.codigo));
  const indicadores = bruto.indicadores.map((i) => {
    const lista = i.regioes
      .filter(([c]) => paises.has(c.slice(0, 2)))
      .map(([codigo, valor, sinal]) => ({ codigo, nome: nomeLimpo(codigo, bruto.nomes[codigo] ?? codigo), pais: codigo.slice(0, 2), valor, sinal: sinal ?? "", lugar: 0 }));
    const melhor = i.polaridade === "menos_melhor" ? (a: number, b: number) => a - b : (a: number, b: number) => b - a;
    const ordenada = [...lista].sort((a, b) => melhor(a.valor, b.valor));
    // Valores iguais ficam no mesmo lugar
    ordenada.forEach((r, k) => { r.lugar = k > 0 && ordenada[k - 1].valor === r.valor ? ordenada[k - 1].lugar : k + 1; });
    return { ...i, regioes: ordenada };
  });
  // Por ordem alfabética do nome, como as outras listas do site
  indicadores.sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  return (cache = { indicadores, verificado: bruto.verificado });
}

const juntar = (v: string[]) => v.join(", ").replace(/, ([^,]*)$/, " e $1");
/** O que os lugares das nove regiões dizem, em frases. */
export function analiseRegioes(d: DadosRegioes): Achado[] {
  const r: Achado[] = [];
  const quarto = (i: IndicadorRegioes, x: RegiaoValor) => (x.lugar - 1) / i.regioes.length;
  const contas = Object.entries(REGIOES_PT).map(([c, n]) => {
    const ps = d.indicadores.flatMap((i) => { const x = i.regioes.find((q) => q.codigo === c); return x ? [{ i, x, q: quarto(i, x) }] : []; });
    return { c, nome: n.nome, ps, topo: ps.filter((p) => p.q < 0.25), fundo: ps.filter((p) => p.q >= 0.75) };
  });
  const m = [...contas].sort((a, b) => b.topo.length - a.topo.length || a.fundo.length - b.fundo.length)[0];
  r.push({ destaque: m.nome, texto: `Região portuguesa mais vezes no quarto melhor da Europa: **${m.topo.length} dos ${m.ps.length} indicadores**. ${m.topo.length ? `Entre eles, ${juntar(m.topo.sort((a, b) => a.q - b.q).slice(0, 3).map((p) => `${minuscula(p.i.nome)} (${p.x.lugar}.º)`))}.` : ""}` });
  const p = [...contas].sort((a, b) => b.fundo.length - a.fundo.length || a.topo.length - b.topo.length)[0];
  r.push({ destaque: p.nome, texto: `Região portuguesa mais vezes no quarto pior da Europa: **${p.fundo.length} dos ${p.ps.length} indicadores**, como ${juntar(p.fundo.sort((a, b) => b.q - a.q).slice(0, 3).map((x) => `${minuscula(x.i.nome)} (${x.x.lugar}.º em ${x.i.regioes.length})`))}.` });
  const todas = d.indicadores.map((i) => ({ i, pt: i.regioes.filter((x) => x.pais === "PT") })).filter((x) => x.pt.length >= 5);
  const largo = todas.map((x) => { const o = [...x.pt].sort((a, b) => a.lugar - b.lugar); return { ...x, a: o[0], b: o.at(-1)!, d: (o.at(-1)!.lugar - o[0].lugar) / x.i.regioes.length }; }).sort((a, b) => b.d - a.d)[0];
  if (largo) r.push({ destaque: `${largo.b.lugar - largo.a.lugar} lugares`, texto: `A maior diferença entre regiões portuguesas é em **${minuscula(largo.i.nome)}**: ${largo.a.nome} está no ${largo.a.lugar}.º lugar e ${largo.b.nome} no ${largo.b.lugar}.º, entre ${largo.i.regioes.length} regiões.` });
  const bem = todas.filter((x) => x.pt.every((q) => quarto(x.i, q) < 0.5)), mal = todas.filter((x) => x.pt.every((q) => quarto(x.i, q) >= 0.5));
  if (bem.length) r.push({ destaque: String(bem.length), texto: `${bem.length === 1 ? "Há um indicador" : `Há ${bem.length} indicadores`} em que **todas as regiões portuguesas estão na metade melhor** da Europa: ${juntar(bem.map((x) => minuscula(x.i.nome)))}.` });
  if (mal.length) r.push({ destaque: String(mal.length), texto: `${mal.length === 1 ? "Há um indicador" : `Há ${mal.length} indicadores`} em que **todas as regiões portuguesas estão na metade pior** da Europa: ${juntar(mal.map((x) => minuscula(x.i.nome)))}.` });
  return r;
}
