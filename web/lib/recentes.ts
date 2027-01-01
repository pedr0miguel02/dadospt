/** Os contratos mais recentes do BASE (data/contratos/recentes.json, pipeline/contratos_recentes.py). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { arrumarNome } from "./contratos";
import { euros, percentagem } from "./euros";
import { codigoDaCamara, codigoDoLocal, indiceDosConcelhos } from "./locaisBase";
import { fichasEmpresas, fichasEntidades } from "./lupa";
import { ehDoConcelho, type ContratoRecente, type NomeRecente } from "./recentesTipos";
import { concelhos } from "./territorio";

interface Bruto {
  ate: string; atualizado: string; url: string;
  /** Até onde vai o ficheiro do IMPIC; daí para a frente, os contratos vêm do próprio portal (pipeline/contratos_base.py). */
  ficheiro_ate?: string; base_lido?: string;
  /** Os dias por acabar de ler e quantos contratos lhes faltam (-1 quando ainda não se sabe). */
  faltam?: Record<string, number>;
  dias: [string, number, number][];
  nomes: [string | null, string][];
  locais: string[];
  contratos: [string, string, string, number, number, number, string, string, number[], string][];
}
export interface Recentes { ate: string; atualizado: string; url: string; faltam: Record<string, number>; dias: [string, number, number][]; nomes: NomeRecente[]; contratos: ContratoRecente[] }

/** «Lisboa|Loures» → o código do concelho (as abreviaturas do portal: lib/locaisBase.ts). */
export async function codigosDosLocais(locais: string[]): Promise<(string | null)[]> {
  const indice = indiceDosConcelhos(await concelhos());
  return locais.map((l) => codigoDoLocal(l, indice));
}

let cache: Recentes | null | undefined;
/** Todos os contratos do ficheiro, com os locais já trocados pelo código do concelho. */
export async function dadosRecentes(): Promise<Recentes | null> {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "contratos", "recentes.json");
  if (!existsSync(f)) return (cache = null);
  const d = JSON.parse(readFileSync(f, "utf-8")) as Bruto;
  const [fe, fm] = [fichasEntidades(), fichasEmpresas()];
  const indice = indiceDosConcelhos(await concelhos());
  const codigos = d.locais.map((l) => codigoDoLocal(l, indice));
  const nomeDoConcelho = new Map((await concelhos()).map((c) => [c.codigo, c.nome])), camaras = d.nomes.map(([k, n]) => codigoDaCamara(k, n, indice));
  const usos = d.contratos.reduce((m, c) => { m.e.add(c[3]); if (c[4] >= 0) m.m.add(c[4]); return m; }, { e: new Set<number>(), m: new Set<number>() });
  cache = {
    ate: d.ate, atualizado: [d.atualizado, d.base_lido ?? ""].sort().at(-1)!, url: d.url, dias: d.dias, faltam: d.faltam ?? {},
    nomes: d.nomes.map(([k, n], i) => {
      const ficha = (k && usos.e.has(i) && fe[k] ? 1 : 0) + (k && usos.m.has(i) && fm[k] ? 2 : 0), camara = camaras[i];
      return camara ? [k, arrumarNome(n), ficha, camara] : [k, arrumarNome(n), ficha];
    }),
    contratos: d.contratos.map(([id, pub, cel, e, m, v, g, o, l, cpv]) => [id, pub, cel, e, m, v, g, frase(o, nomeDoConcelho.get(camaras[e] ?? "")), l.flatMap((x) => codigos[x] ?? []), cpv]),
  };
  return cache;
}
/** O objeto sem tudo em maiúsculas. `lugar`: o nome do município que contrata, que fica com maiúsculas («carnaval de Loulé»). */
export function frase(t: string, lugar?: string): string {
  const letras = t.replace(/[^\p{L}]/gu, "");
  if (letras.length < 8 || letras !== letras.toUpperCase()) return t;
  const r = t.toLowerCase().replace(/^\P{L}*\p{L}/u, (c) => c.toUpperCase());
  if (!lugar) return r;
  const nome = lugar.replace(/\s*\(.*\)$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return r.replace(new RegExp(`(?<=(?:^|[^\\p{L}])(?:d[eoa]s?|em|n[oa]s?|concelho|município|vila|cidade)\\s)${nome}(?![\\p{L}])`, "giu"), lugar.replace(/\s*\(.*\)$/, ""));
}

/** Só alguns contratos, com a lista de nomes reduzida aos que lá aparecem. */
export function recorte(d: Recentes, quais: ContratoRecente[]): { nomes: NomeRecente[]; contratos: ContratoRecente[] } {
  const novo = new Map<number, number>();
  const nomes: NomeRecente[] = [];
  const por = (i: number) => { if (i < 0) return i; if (!novo.has(i)) { novo.set(i, nomes.length); nomes.push(d.nomes[i]); } return novo.get(i)!; };
  return { contratos: quais.map((c) => { const x = [...c] as ContratoRecente; x[3] = por(c[3]); x[4] = por(c[4]); return x; }), nomes };
}
export const dosUltimosDias = (d: Recentes) => { const de = d.dias[0]?.[0] ?? d.ate; return d.contratos.filter((c) => c[1] >= de); };
export const doConcelho = (d: Recentes, codigo: string) => d.contratos.filter((c) => ehDoConcelho(c, d.nomes, codigo));

/** Quantos contratos destes dias faltam ler no portal (0: nenhum; -1: não se sabe). */
export function quantosPorLer(d: Recentes): number {
  const faltas = Object.values(d.faltam);
  return faltas.some((x) => x < 0) ? -1 : faltas.reduce((t, x) => t + x, 0);
}

const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });
export function analiseRecentes(d: Recentes, nomes: Record<string, string>): Achado[] {
  const cs = dosUltimosDias(d);
  const total = cs.reduce((t, c) => t + c[5], 0);
  const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
  const dia = (x: string) => DIA.format(new Date(`${x}T12:00:00Z`));
  const r: Achado[] = [];
  const porLer = quantosPorLer(d);
  r.push({ destaque: n(cs.length), texto: `De ${dia(d.dias[0][0])} a ${dia(d.ate)} foram publicados **${n(cs.length)} contratos**, no valor de ${euros(total)}${porLer ? `, sem contar com ${porLer > 0 ? `os ${n(porLer)} que falta` : "os de alguns dias que falta"} ler no portal` : ""}.` });
  const maior = [...cs].sort((a, b) => b[5] - a[5])[0];
  r.push({ destaque: euros(maior[5]), texto: `O contrato de maior valor é de **${d.nomes[maior[3]][1]}**${maior[4] >= 0 ? `, com ${d.nomes[maior[4]][1]}` : ""}: «${maior[7].replace(/[.\s]+$/, "")}».` });
  const ad = cs.filter((c) => c[6] === "a");
  r.push({ destaque: percentagem((ad.length / cs.length) * 100), texto: `**${n(ad.length)} são ajustes diretos**: ${percentagem((ad.length / cs.length) * 100)} dos contratos e ${percentagem((ad.reduce((t, c) => t + c[5], 0) / total) * 100)} do valor.` });
  const mais = new Map<number, number>();
  for (const c of cs) mais.set(c[3], (mais.get(c[3]) ?? 0) + 1);
  const [e, q] = [...mais].sort((a, b) => b[1] - a[1])[0];
  r.push({ destaque: n(q), texto: `A entidade com mais contratos publicados foi **${d.nomes[e][1]}**, com ${n(q)}.` });
  const onde = new Map<string, number>();
  for (const c of cs) for (const l of c[8]) onde.set(l, (onde.get(l) ?? 0) + 1);
  const topo = [...onde].sort((a, b) => b[1] - a[1]).slice(0, 3);
  r.push({ destaque: n(onde.size), texto: `Os contratos são executados em **${n(onde.size)} dos 308 concelhos**. Os concelhos com mais contratos são ${topo.map(([l, k]) => `${nomes[l]} (${n(k)})`).join(", ").replace(/, ([^,]*)$/, " e $1")}.` });
  const atraso = cs.filter((c) => c[2]).map((c) => (Date.parse(c[1]) - Date.parse(c[2])) / 86_400_000).filter((x) => x >= 0).sort((a, b) => a - b);
  if (atraso.length > 100) { const tarde = atraso.filter((x) => x > 90).length; r.push({ destaque: `${n(Math.round(atraso[Math.floor(atraso.length / 2)]))} dias`, texto: `Metade destes contratos foi publicada até **${n(Math.round(atraso[Math.floor(atraso.length / 2)]))} dias** depois de assinada. ${n(tarde)} foram assinados há mais de três meses.` }); }
  return r;
}
