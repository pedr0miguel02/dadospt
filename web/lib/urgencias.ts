/** Lê data/temas/urgencias.json e urgencias-diario.json e escreve as frases. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { extenso, isoDe } from "./dias";
import { type DadosDiarios, type DadosUrgencias, minutos, REGIOES_URG } from "./urgenciasTipos";

const ler = <T>(n: string): T | null => { const f = path.join(process.cwd(), "..", "data", "temas", n); return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null; };
let a: DadosUrgencias | null | undefined, b: DadosDiarios | null | undefined;
export const dadosUrgencias = () => (a === undefined ? (a = ler<DadosUrgencias>("urgencias.json")) : a);
export const diasUrgencias = () => (b === undefined ? (b = ler<DadosDiarios>("urgencias-diario.json")) : b);

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const soma = (l: number[]) => l.reduce((x, y) => x + y, 0);
const maior = (l: (number | null)[]) => l.reduce<number>((m, v, i) => (v !== null && (l[m] === null || v > l[m]!) ? i : m), 0);

/** O último dia com valor em cada região. */
export const ultimoDia = (d: DadosDiarios) => { const e = d.valores.pt.espera; let k = e.length - 1; while (k > 0 && e[k] === null) k--; return { k, iso: isoDe(d.inicio, k) }; };

export function analiseUrgencias(d: DadosUrgencias, s: DadosDiarios): Achado[] {
  const out: Achado[] = [], pt = s.valores.pt, e = maior(pt.espera), q = maior(pt.episodios), u = ultimoDia(s);
  const topo = pt.espera.map((v, i) => [v ?? -1, i] as const).sort((x, y) => y[0] - x[0]).slice(0, 10), festas = topo.filter(([, i]) => { const x = isoDe(s.inicio, i).slice(5); return x >= "12-24" || x <= "01-10"; }).length;
  out.push({ destaque: minutos(pt.espera[u.k]!), texto: `**Espera média entre a triagem e o médico** no Continente a ${extenso(u.iso)}, o último dia publicado, com ${n0(pt.episodios[u.k] ?? 0)} episódios de urgência.` });
  out.push({ destaque: minutos(pt.espera[e]!), texto: `Espera média mais longa num só dia, a **${extenso(isoDe(s.inicio, e))}**.${festas >= 5 ? ` Dos dez dias com mais espera desde 2016, ${festas === 10 ? "todos" : festas} foram entre 24 de dezembro e 10 de janeiro.` : ""}` });
  out.push({ destaque: n0(pt.episodios[q]!), texto: `Episódios de urgência a **${extenso(isoDe(s.inicio, q))}**, o dia com mais episódios desde novembro de 2016.` });
  const r = REGIOES_URG.slice(1).map(([id, nome]) => ({ nome, v: s.valores[id].espera[u.k] })).filter((x): x is { nome: string; v: number } => x.v != null).sort((x, y) => y.v - x.v);
  if (r.length > 2) out.push({ destaque: r[0].nome === "Lisboa e Vale do Tejo" ? "Lisboa" : r[0].nome, texto: `Região com a espera média mais longa nesse dia: **${minutos(r[0].v)}**, em comparação com ${minutos(r[r.length - 1].v)} em ${r[r.length - 1].nome === "Lisboa e Vale do Tejo" ? r[r.length - 1].nome : `${r[r.length - 1].nome}`}.`.replace(" em Norte", " no Norte").replace(" em Centro", " no Centro").replace(" em Alentejo", " no Alentejo").replace(" em Algarve", " no Algarve") });
  const anos = Object.keys(d.cores.anos), z = d.cores.anos[anos[anos.length - 1]], y = d.cores.anos["2019"] ?? d.cores.anos[anos[0]], lv = (v: number[]) => (soma(v.slice(3, 6)) / soma(v)) * 100;
  out.push({ destaque: `${n1(lv(z))} %`, texto: `dos atendimentos de ${anos[anos.length - 1]} tiveram pulseira **verde, azul ou branca**. Em 2019 eram ${n1(lv(y))} %.` });
  const t = d.tipos.anos, p1 = t[anos[anos.length - 1]][1], p0 = t["2019"][1], dif = ((p1 - p0) / p0) * 100;
  out.push({ destaque: `${dif > 0 ? "+" : "−"}${n1(Math.abs(dif))} %`, texto: `A **urgência pediátrica** teve ${n0(p1)} atendimentos em ${anos[anos.length - 1]}, em comparação com ${n0(p0)} em 2019.` });
  return out;
}
