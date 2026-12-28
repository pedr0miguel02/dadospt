/** Lê o fundo do mar (data/mar), a pesca e as orcas (data/temas). Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type DadosMar, type Especie, type FundoTexto, milhoes, noMar, num, type Orca, type Parte, PARTES, type Porto, precoKg, toneladas, type Zona } from "./mar";
import { nomeEspecie } from "./peixes";
import { descodificar } from "./relevo";

const guarda = new Map<string, unknown>();
function ler<T>(f: string): T | null {
  if (!guarda.has(f)) { const p = path.join(process.cwd(), "..", "data", ...f.split("/")); guarda.set(f, existsSync(p) ? JSON.parse(readFileSync(p, "utf-8")) : null); }
  return guarda.get(f) as T | null;
}
export const dadosMar = () => ler<DadosMar>("mar/mar.json");
export const fundoTexto = () => ler<unknown>("mar/fundo.json");

interface PescaCrua {
  atualizado: string; anos: number[]; regioes: Record<Parte, { t: number[]; e: number[] }>; anosEspecies: number[]; especies: Especie[]; anosPortos: number[]; portos: { n: string; t: number[]; e: number[]; esp: [string, number, number][] }[];
  pescadores: { anos: number[]; idades: Record<string, number[]> }; barcos: { anos: number[]; n: number[] }; aquicultura: { anos: number[]; especies: Record<string, number[]> }; zonas: { anos: number[]; t: Record<string, number[]> };
}
/** Onde fica cada porto (longitude, latitude); nas ilhas, o INE soma todos os portos da ilha. */
const ONDE: Record<string, [number, number, Parte]> = {
  "Viana do Castelo": [-8.83, 41.69, "continente"], "Póvoa do Varzim": [-8.77, 41.38, "continente"], Matosinhos: [-8.7, 41.18, "continente"], Aveiro: [-8.73, 40.64, "continente"], "Figueira da Foz": [-8.86, 40.15, "continente"], Nazaré: [-9.08, 39.59, "continente"], Peniche: [-9.38, 39.36, "continente"], Cascais: [-9.42, 38.7, "continente"], Lisboa: [-9.16, 38.7, "continente"], Sesimbra: [-9.11, 38.44, "continente"], Setúbal: [-8.89, 38.52, "continente"], Sines: [-8.87, 37.95, "continente"], Lagos: [-8.67, 37.1, "continente"], Portimão: [-8.53, 37.14, "continente"], Olhão: [-7.84, 37.02, "continente"], Tavira: [-7.65, 37.12, "continente"], "Vila Real de Santo António": [-7.42, 37.19, "continente"],
  "Ilha de São Miguel": [-25.5, 37.78, "acores"], "Ilha de Santa Maria": [-25.1, 36.97, "acores"], "Ilha Terceira": [-27.22, 38.72, "acores"], "Ilha Graciosa": [-28.02, 39.05, "acores"], "Ilha de São Jorge": [-28.03, 38.64, "acores"], "Ilha do Pico": [-28.33, 38.47, "acores"], "Ilha do Faial": [-28.7, 38.58, "acores"], "Ilha das Flores": [-31.2, 39.44, "acores"], "Ilha do Corvo": [-31.11, 39.7, "acores"], "Ilha da Madeira": [-16.98, 32.74, "madeira"], "Ilha de Porto Santo": [-16.35, 33.06, "madeira"],
};
const ZONAS: [string, string, number, number][] = [
  ["continente", "Costa do continente", -10, 39.5], ["acores", "Açores", -28, 38.5], ["africa", "Madeira e África ocidental", -17.5, 24], ["terra-nova", "Terra Nova", -49, 46], ["norte", "Mares da Noruega e de Barents", 18, 73],
  ["gronelandia", "Gronelândia e Atlântico Norte", -34, 60], ["biscaia", "Golfo da Biscaia", -4.5, 45], ["atlantico-sudoeste", "Atlântico Sudoeste", -52, -45], ["atlantico-sudeste", "Atlântico Sudeste", 4, -24], ["indico", "Índico ocidental", 55, -14],
];
export interface Pesca { atualizado: string; anosEsp: number[]; especies: Especie[]; portos: Porto[]; anosPortos: number[]; anos: number[]; total: Record<Parte, number[]>; valor: number[]; zonas: Zona[]; anosZonas: number[]; barcos: (number | null)[]; anosBarcos: number[]; pescadores: Record<number, number>; aqua: { anos: number[]; t: number[] }; aquaEsp: [string, number][] }
let feita: Pesca | null = null;
export function pesca(): Pesca | null {
  if (feita) return feita;
  const d = ler<PescaCrua>("temas/pesca.json"); if (!d) return null;
  const pes: Record<number, number> = {}; d.pescadores.anos.forEach((a, i) => { pes[a] = Object.values(d.pescadores.idades).reduce((s, v) => s + (v[i] ?? 0), 0); });
  const u = d.aquicultura.anos.length - 1;
  return (feita = {
    atualizado: d.atualizado, anosEsp: d.anosEspecies, anos: d.anos, anosPortos: d.anosPortos,
    especies: d.especies.filter((e) => e.t.some((v) => v > 0)).map((e) => ({ ...e, n: nomeEspecie(e.n) })),
    portos: d.portos.filter((p) => ONDE[p.n] && p.t[p.t.length - 1] > 0).map((p) => { const [lon, lat, g] = ONDE[p.n], [x, y] = noMar(lon, lat); return { ...p, n: p.n.replace("do Varzim", "de Varzim"), g, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }; }),
    total: { continente: d.regioes.continente.t, acores: d.regioes.acores.t, madeira: d.regioes.madeira.t }, valor: d.anos.map((_, i) => PARTES.reduce((s, p) => s + (d.regioes[p.k].e[i] ?? 0), 0)),
    zonas: ZONAS.map(([k, nome, lon, lat]) => ({ k, nome, lon, lat, t: d.zonas.t[k] ?? [] })), anosZonas: d.zonas.anos,
    barcos: d.barcos.n.map((v) => v || null), anosBarcos: d.barcos.anos, pescadores: pes,
    aqua: { anos: d.aquicultura.anos, t: d.aquicultura.especies.Total }, aquaEsp: Object.entries(d.aquicultura.especies).filter(([k]) => !["Total", "Peixes marinhos", "Moluscos"].includes(k)).map(([k, v]) => [nomeEspecie(k), v[u]] as [string, number]).sort((a, b) => b[1] - a[1]),
  });
}
export interface Orcas { lido: string; lista: Orca[] }
export function orcas(): Orcas | null {
  const d = ler<{ lido: string; avisos: [string, number, number, 0 | 1][] }>("temas/orcas.json"); if (!d?.avisos.length) return null;
  // Um aviso com as coordenadas em terra foi mal escrito: não se sabe onde foi
  const g = ler<FundoTexto>("mar/fundo.json"), z = g && descodificar(g), c = g ? g.c / 1000 : 1;
  const noAgua = (x: number, y: number) => { if (!g || !z) return true; const i = Math.floor((x - g.x0) / c), j = Math.floor((y + g.y1) / c); if (i < 0 || j < 0 || i >= g.w || j >= g.h) return true; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (z[(j + b) * g.w + i + a] >= 0) return true; return x < 995; };
  return { lido: d.lido, lista: d.avisos.map(([q, lon, lat, i]) => { const [x, y] = noMar(lon, lat); return { d: q, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, i }; }).filter((o) => noAgua(o.x, o.y)) };
}

const porExtenso = (v: number) => toneladas(v).replace(/t$/, "toneladas");

export function analiseMar(m: DadosMar, p: Pesca): Achado[] {
  const r: Achado[] = [], mar = PARTES.reduce((s, x) => s + m.partes[x.k].km2, 0), terra = PARTES.reduce((s, x) => s + x.terra, 0), u = p.anosEsp.length - 1, ano = p.anosEsp[u];
  r.push({ destaque: `${num((mar / (mar + terra)) * 100)} %`, texto: `do território administrado por Portugal, em terra e na zona económica exclusiva, **é mar**. Metade do fundo marinho está a mais de ${num(m.abaixo.findIndex((v) => v < 50) * 100)} metros de profundidade.` });
  const esp = [...p.especies].sort((a, b) => b.t[u] - a.t[u]), tot = esp.reduce((s, e) => s + e.t[u], 0), v = [...p.especies].sort((a, b) => b.e[u] - a.e[u]);
  r.push({ destaque: `${num((esp[0].t[u] / tot) * 100)} %`, texto: `Quase um em cada ${num(tot / esp[0].t[u])} quilos descarregados em ${ano} foi de **${esp[0].n.toLowerCase()}**. Em valor, ${v[0].c === esp[0].c ? "também foi a primeira" : `a primeira foi ${v[0].n.toLowerCase()}`}, com ${milhoes(v[0].e[u]).replace(/€$/, "euros")}; em segundo lugar ficou «${v[1].n.toLowerCase()}», com ${milhoes(v[1].e[u]).replace(/€$/, "euros")}.` });
  const cara = p.especies.filter((e) => e.t[u] >= 5 && !e.n.startsWith("Diversos")).sort((a, b) => b.e[u] / b.t[u] - a.e[u] / a.t[u])[0];
  r.push({ destaque: precoKg(cara.e[u] / cara.t[u]), texto: `A **${cara.n.toLowerCase()}** foi a espécie mais cara na primeira venda em ${ano}, por quilo: ${num(cara.e[u] / cara.t[u] / (esp[0].e[u] / esp[0].t[u]))} vezes o preço da ${esp[0].n.toLowerCase()}. Nesse ano foram descarregadas ${porExtenso(cara.t[u])}.` });
  const i86 = p.anos.map((_, i) => PARTES.reduce((s, x) => s + (p.total[x.k][i] ?? 0), 0)), topo = i86.indexOf(Math.max(...i86)), z = i86.length - 1;
  r.push({ destaque: `−${num((1 - i86[z] / i86[topo]) * 100)} %`, texto: `Em ${p.anos[topo]} foram descarregadas ${porExtenso(i86[topo])} de peixe fresco nos portos portugueses, **o máximo desde ${p.anos[0]}**. Em ${p.anos[z]} foram ${porExtenso(i86[z])}.` });
  const a = p.aqua, k = a.anos.length - 1, j = p.anos.indexOf(a.anos[k]);
  if (j >= 0) r.push({ destaque: `${num((a.t[k] / (a.t[k] + i86[j])) * 100)} %`, texto: `do pescado produzido em Portugal em ${a.anos[k]} teve origem em **aquacultura**, em viveiros e tanques. Em ${a.anos[0]} eram ${num((a.t[0] / (a.t[0] + i86[p.anos.indexOf(a.anos[0])])) * 100)} %.` });
  return r;
}
