/** Lê data/geologia/*.json e as erupções (data/temas/vulcoes.json). Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { anosTexto, type DadosGeologia, type Erupcao, horas, type MapaGeologia, num, ROCHAS } from "./chao";
import { emLugar } from "./lugares";

const guarda = new Map<string, unknown>();
function ler<T>(f: string): T | null {
  if (!guarda.has(f)) { const p = path.join(process.cwd(), "..", "data", ...f.split("/")); guarda.set(f, existsSync(p) ? JSON.parse(readFileSync(p, "utf-8")) : null); }
  return guarda.get(f) as T | null;
}
export const dadosGeologia = () => ler<DadosGeologia>("geologia/geologia.json");
export const mapaGeologia = () => ler<MapaGeologia>("geologia/mapa.json");
export interface Vulcoes { lido: string; vulcoes: Record<string, [number, number, number]>; erupcoes: Erupcao[] }
export const vulcoes = () => ler<Vulcoes>("temas/vulcoes.json");

export function analiseGeologia(d: DadosGeologia, v: Vulcoes | null, nomes: Record<string, { nome: string }>): Achado[] {
  const r: Achado[] = [], tot = d.unidades.reduce((s, u) => s + u.km2, 0), por = ROCHAS.map((x, i) => ({ x, km2: d.unidades.filter((u) => u.r === i).reduce((s, u) => s + u.km2, 0) })).sort((a, b) => b.km2 - a.km2);
  r.push({ destaque: `${num(((por[0].km2 + por[1].km2) / tot) * 100)} %`, texto: `da superfície do continente é de **${por[0].x.nome.toLowerCase()}** ou de **${por[1].x.nome.toLowerCase()}**.` });
  const velho = d.unidades.filter((u) => u.ma >= 251).reduce((s, u) => s + u.km2, 0);
  r.push({ destaque: `${num((velho / tot) * 100)} %`, texto: `da área do continente já existia quando apareceram os primeiros **dinossauros**, no Triásico, há menos de ${num(d.sistemas[7][1])} milhões de anos.` });
  const novo = d.unidades.filter((u) => u.s === 12).reduce((s, u) => s + u.km2, 0);
  r.push({ destaque: `${num((novo / tot) * 100)} %`, texto: `Terrenos do **Quaternário**, com menos de ${num(d.sistemas[12][1], 1)} milhões de anos: aluviões dos rios, dunas e areias das praias.` });
  const media = d.concelhos.map(([c, l]) => { const s = l.reduce((t, [, p]) => t + p, 0); return { c, ma: l.reduce((t, [i, p]) => t + d.unidades[i].ma * p, 0) / s }; }).sort((a, b) => b.ma - a.ma);
  r.push({ destaque: nomes[media[0].c]?.nome ?? "", texto: `Concelho com as rochas **mais antigas**: em média, pelo menos ${anosTexto(media[0].ma)}. As rochas mais recentes estão ${emLugar(nomes[media[media.length - 1].c]?.nome ?? "")}.` });
  r.push({ destaque: horas(d.sistemas[0][2]).slice(0, 5), texto: `Se a história da Terra fosse um dia de 24 horas, **as rochas mais antigas** do continente estariam formadas a esta hora. A extinção dos dinossauros seria às ${horas(66).slice(0, 5)}.` });
  if (v) { const h = v.erupcoes.filter((e) => e[1] >= 1439), u = h[h.length - 1]; r.push({ destaque: num(h.length), texto: `Erupções confirmadas nos **Açores** desde o povoamento, no século XV. A última foi no mar, ao largo da ${u[0]}, entre ${u[1]} e ${u[2]}.` }); }
  return r;
}
