/** Lê data/rios/*.json (scripts/preparar-rios.py) e a água guardada nas albufeiras esta semana. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { dadosAlbufeiras } from "./albufeiras";
import type { Agua, DadosEstado, DadosRios, RedeTexto, Viagem } from "./rios";
import { kmTexto, lerRede, seguir } from "./rios";

const guarda = new Map<string, unknown>();
function ler<T>(f: string): T | null {
  if (!guarda.has(f)) { const p = path.join(process.cwd(), "..", "data", "rios", f); guarda.set(f, existsSync(p) ? JSON.parse(readFileSync(p, "utf-8")) : null); }
  return guarda.get(f) as T | null;
}
export const dadosRios = () => ler<DadosRios>("rios.json");
export const redeTexto = () => ler<RedeTexto>("rede.json");
export const aguas = () => ler<Agua[]>("aguas.json") ?? [];
export const estado = () => ler<DadosEstado>("estado.json");

const NAS_ALBUFEIRAS: Record<string, string[]> = { Lima: ["lima"], Cávado: ["cavado"], Ave: ["ave"], Douro: ["douro"], Vouga: ["vouga"], Mondego: ["mondego"], "Ribeiras do Oeste": ["oeste"], Tejo: ["tejo"], Sado: ["sado"], "Ribeiras do Alentejo": ["alentejo"], Mira: ["mira"], Guadiana: ["guadiana"], Arade: ["arade"] };
export interface Guardada { data: string; por: Record<string, { atual: number; media: number }> }
/** Por bacia, a percentagem da capacidade das albufeiras com água, no último boletim, e a média para esta altura do ano. */
export function aguaGuardada(): Guardada | null {
  const d = dadosAlbufeiras(), b = d?.boletins[d.boletins.length - 1];
  if (!b) return null;
  const por: Guardada["por"] = {};
  for (const [n, ids] of Object.entries(NAS_ALBUFEIRAS)) { const v = b.bacias[ids[0]]; if (v?.atual != null && v.media != null) por[n] = { atual: v.atual, media: v.media }; }
  return { data: b.data, por };
}

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }).replace(/\s/g, "\u00a0");
const artigo = (n: string) => (n.startsWith("Ribeir") || n.startsWith("Vala") ? "a" : "o");
export function analiseRios(d: DadosRios, e: DadosEstado | null, a: Agua[]): Achado[] {
  const r: Achado[] = [], rios = d.rios, nac = rios.filter((x) => !["Douro", "Tejo", "Guadiana", "Minho", "Lima"].includes(x.b) || x.para), soNosso = nac.filter((x) => !x.fora && !x.para)[0];
  r.push({ destaque: kmTexto(d.km), texto: `É o comprimento de todos os rios e ribeiras do continente **a partir da terceira ordem**, quando já juntaram a água de várias nascentes. É mais de metade da volta à Terra.` });
  if (soNosso) r.push({ destaque: kmTexto(soNosso.km), texto: `O **${soNosso.n}** é o rio mais comprido que nasce em Portugal e chega ao mar sem sair do país. Nasce a ${n0(soNosso.z)} metros de altitude.` });
  const af = rios.filter((x) => x.para && !x.fora)[0];
  if (af) r.push({ destaque: kmTexto(af.km), texto: `O maior afluente que nasce em Portugal é ${artigo(af.n)} **${af.n}**: desce de ${n0(af.z)} metros até ao ${af.para} e passa por ${af.cc.length} concelhos.` });
  const inter = d.bacias.filter((b) => b.total), pt = inter.reduce((t, b) => t + b.km2, 0), tudo = d.bacias.reduce((t, b) => t + b.km2, 0);
  r.push({ destaque: `${Math.round((pt / tudo) * 100)} %`, texto: `Do continente escoa para rios **partilhados com Espanha**: ${inter.sort((x, y) => y.km2 - x.km2).map((b) => b.n).join(", ").replace(/, ([^,]*)$/, " e $1")}.` });
  if (e) { const t = e.massas.length, bom = e.massas.filter((m) => m[0] <= 2).length; r.push({ destaque: `${Math.round((bom / t) * 100)} %`, texto: `Dos ${n0(t)} troços de rio avaliados tinham um estado ecológico **bom ou excelente** entre ${e.anos.replace(" a ", " e ")}. Só ${e.massas.filter((m) => m[0] === 1).length} chegaram a excelente.` }); }
  const maior = a.filter((x) => x.t === "albufeira")[0], lag = a.filter((x) => x.t === "lagoa")[0];
  if (maior && lag) r.push({ destaque: `${n0(maior.km2)} km²`, texto: `**${maior.n.replace("Albufeira de ", "")}** é, de longe, o maior espelho de água do país. Tem o tamanho de ${n0(maior.km2 / lag.km2)} vezes a ${lag.n}, a maior lagoa natural do continente.` });
  return r;
}

/** A primeira viagem da página, para já estar desenhada quando se abre: do cimo do Zêzere, na serra da Estrela, até ao mar. */
export function viagemInicial(): (Viagem & { cods: string[] }) | null {
  const t = redeTexto(); if (!t) return null;
  const rede = lerRede(t); let m: Viagem | null = null;
  rede.t.forEach((x, i) => { if (x.n === "Rio Zêzere") { const v = seguir(rede, i); if (!m || v.km > m.km) m = v; } });
  if (!m) return null;
  const v = m as Viagem; return { ...v, cods: v.concelhos.map((c) => rede.concelhos[c]) };
}
/** Por bacia, quantos troços em cada classe de estado ecológico (0 é sem avaliação). */
export function resumoEstado(): { n: string; c: number[] }[] {
  const e = estado(), t = redeTexto(); if (!e || !t) return [];
  return t.bacias.map((n, i) => ({ n, c: [0, 1, 2, 3, 4, 5].map((c) => e.massas.filter((m) => m[1] === i && m[0] === c).length) }));
}
