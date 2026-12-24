/** Lê data/temas/minas.json e centrais.json (DGEG). Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import type { DadosCentrais, DadosMinas } from "./geologiaTipos";

type Com<T> = T & { fonte: string; url: string; atualizado: string };
function ler<T>(nome: string): T | null {
  const f = path.join(process.cwd(), "..", "data", "temas", nome);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
}
let m: Com<DadosMinas> | null | undefined, c: Com<DadosCentrais> | null | undefined;
export const dadosMinas = () => (m === undefined ? (m = ler("minas.json")) : m);
export const dadosCentrais = () => (c === undefined ? (c = ler("centrais.json")) : c);
const lista = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
/** «Penela, Ansião» e «Azambuja e Cartaxo» são mais de um concelho. */
export const concelhosDe = (l: string | null) => (l ? l.split(/\s*,\s*|\s+e\s+/).map((x) => x.trim()).filter(Boolean) : []);

export function analiseMinas(d: DadosMinas): Achado[] {
  const out: Achado[] = [], conc = d.titulos.filter((t) => t.t === "concessao" && !t.pedido), conta = new Map<string, number>();
  for (const t of conc) for (const s of t.s) conta.set(s, (conta.get(s) ?? 0) + 1);
  const topo = [...conta].sort((a, b) => b[1] - a[1]);
  out.push({ destaque: n0(conc.length), texto: `Concessões de **minas** em vigor. ${topo[0][0]}, ${topo[1][0].toLowerCase()} e ${topo[2][0].toLowerCase()}, que servem para fazer cerâmica e vidro, são os minerais que mais aparecem.` });
  const li = d.titulos.filter((t) => t.s.includes("Lítio")), lic = li.filter((t) => t.t === "concessao" && !t.pedido).length;
  out.push({ destaque: n0(li.length), texto: `Títulos e pedidos que incluem o **lítio**. Destes, ${n0(lic)} são concessões em vigor.` });
  const r = new Map<number, number>();
  for (const p of d.pedreiras) r.set(p[2], (r.get(p[2]) ?? 0) + 1);
  const g = [...r].sort((a, b) => b[1] - a[1]);
  out.push({ destaque: n0(d.pedreiras.length), texto: `**Pedreiras** no cadastro da DGEG, ${n0(g[0][1])} de ${d.rochas[g[0][0]].toLowerCase()} e ${n0(g[1][1])} de ${d.rochas[g[1][0]].toLowerCase()}.` });
  const por = d.antigas.filter((a) => a[3] === "Por Intervencionar");
  out.push({ destaque: n0(por.length), texto: `**Minas antigas por recuperar**, de ${n0(d.antigas.length)} identificadas. ${n0(d.antigas.filter((a) => a[4] === "Radioativos").length)} foram minas de minérios radioativos.` });
  const q = [...d.aguas].filter((a) => a[3] !== null).sort((a, b) => b[3]! - a[3]!);
  out.push({ destaque: `${q[0][3]} °C`, texto: `A água mineral **mais quente**, em ${q[0][2]}. Seguem-se ${q[1][2]}, com ${q[1][3]} °C, e ${q[2][2]}, com ${q[2][3]} °C.` });
  const co = new Map<string, number>();
  for (const p of d.pedreiras) if (p[7]) co.set(p[7], (co.get(p[7]) ?? 0) + 1);
  const c1 = [...co].sort((a, b) => b[1] - a[1]);
  out.push({ destaque: n0(c1[0][1]), texto: `Pedreiras em **${c1[0][0]}**, o concelho com mais. A seguir vêm ${c1[1][0]} (${n0(c1[1][1])}) e ${c1[2][0]} (${n0(c1[2][1])}).` });
  return out;
}

export function analiseCentrais(d: DadosCentrais): Achado[] {
  const out: Achado[] = [], v = d.pontos.filter((p) => d.centrais[p[2]].t === "eolica"), sol = d.centrais.filter((x) => x.t === "solar"), conta = new Map<string, number>();
  out.push({ destaque: n0(v.length), texto: `**Aerogeradores** licenciados, em ${n0(d.centrais.filter((x) => x.t === "eolica").length)} parques eólicos.` });
  const dec = v.filter((p) => p[3] && p[3] >= 2004 && p[3] <= 2011).length;
  out.push({ destaque: n0(dec), texto: `Dos aerogeradores têm licença **de 2004 a 2011**, os anos em que se licenciaram mais.` });
  out.push({ destaque: n0(sol.length), texto: `**Centrais solares** licenciadas. Em ${n0(sol.filter((x) => !x.funciona).length)} ainda não há licença de exploração registada.` });
  const area = [...sol].filter((x) => x.ha).sort((a, b) => b.ha! - a.ha!);
  out.push({ destaque: `${n0(area[0].ha!)} ha`, texto: `A área de painéis de **${area[0].n}**, em ${lista(concelhosDe(area[0].l))}, a maior das licenciadas. Seguem-se ${area[1].n} (${n0(area[1].ha!)} ha) e ${area[2].n} (${n0(area[2].ha!)} ha).` });
  for (const p of v) { const l = concelhosDe(d.centrais[p[2]].l); if (l.length === 1) conta.set(l[0], (conta.get(l[0]) ?? 0) + 1); }
  const r = v.map((p) => p[4]).filter((x): x is number => !!x), g = Math.max(...r);
  out.push({ destaque: `${n0(g * 2)} m`, texto: `De ponta a ponta, o **maior rotor** licenciado. Os primeiros, de 1991, tinham ${n0(Math.min(...v.filter((p) => p[3] === 1991).map((p) => p[4] ?? 99)) * 2)} metros.` });
  const hid = d.centrais.filter((x) => x.t === "hidrica");
  out.push({ destaque: n0(hid.length), texto: `Centrais em **rios e barragens**, ${n0(hid.filter((x) => x.sub === "Mini-hidrica").length)} das quais são mini-hídricas.` });
  return out;
}
