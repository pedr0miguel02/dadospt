/** Os jovens e a casa (página /habitacao/jovens). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { europeuDe, historiaEuropeia, type IndicadorEuropeu } from "./dados";
import { percentagem } from "./euros";

interface Bruto { situacoes: Record<string, Record<string, number[]>>; donos: { vagas: Record<string, Record<string, number>> }; atualizado: string; verificado: string }
let cache: Bruto | null | undefined;
export function dadosJovensCasa(): Bruto | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "paises", "jovens-casa.json");
  return (cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as Bruto) : null);
}

/**
 * De cada 100 famílias em que a pessoa de referência tem menos de 35 anos: donas com empréstimo, donas sem empréstimo, inquilinas e em
 * casa cedida. Os valores são os do Banco de Portugal, Boletim Económico de dezembro de 2026, gráfico C4.6, feito com os Censos (INE)
 * e com o Inquérito à Situação Financeira das Famílias (Banco de Portugal e INE). Atualiza-se à mão quando houver nova publicação.
 */
export const REGIMES_JOVENS: { fonte: "Censos" | "Inquérito"; ano: number; partes: [number, number, number, number] }[] = [
  { fonte: "Censos", ano: 1981, partes: [12, 30, 50, 8] },
  { fonte: "Censos", ano: 1991, partes: [22, 32, 33, 13] },
  { fonte: "Censos", ano: 2001, partes: [46, 24, 23, 7] },
  { fonte: "Censos", ano: 2011, partes: [48, 10, 31, 11] },
  { fonte: "Censos", ano: 2021, partes: [28, 12, 46, 14] },
  { fonte: "Inquérito", ano: 2010, partes: [51, 8, 31, 10] },
  { fonte: "Inquérito", ano: 2017, partes: [33, 8, 40, 19] },
  { fonte: "Inquérito", ano: 2024, partes: [23, 14, 48, 15] },
];

export interface JovensEmCasa { anos: string[]; pt: number[]; ref: (number | null)[]; nomeRef: string }
/** A percentagem dos 25 aos 34 anos que vive com os pais, em Portugal e na média europeia que a série tiver. */
export function emCasaDosPais(): JovensEmCasa | null {
  const i = europeuDe("jovens-em-casa-dos-pais");
  const h = historiaEuropeia("jovens-em-casa-dos-pais");
  if (!i || !h) return null;
  const c = i.referencia?.codigo;
  return { anos: h.periodos.map((p) => p.slice(0, 4)), pt: h.paises.PT.map((v) => v!), ref: c ? h.paises[c] ?? [] : [], nomeRef: c?.startsWith("EU") ? "União Europeia" : "Zona Euro" };
}
export const idadeDeSaida = (): IndicadorEuropeu | null => europeuDe("idade-de-saida-de-casa-dos-pais");

export function analiseJovens(): Achado[] {
  const r: Achado[] = [];
  const c = emCasaDosPais(), d = dadosJovensCasa(), i = idadeDeSaida();
  if (c) {
    const [k, topo] = [c.anos.length - 1, c.pt.indexOf(Math.max(...c.pt))];
    r.push({ destaque: percentagem(c.pt[k]), texto: `Em ${c.anos[k]}, **${percentagem(c.pt[k])} dos jovens dos 25 aos 34 anos** viviam com os pais. O valor mais alto foi em ${c.anos[topo]}: ${percentagem(c.pt[topo])}.` });
  }
  if (d) {
    const a = Object.keys(d.situacoes.PT).at(-1)!;
    const s = d.situacoes.PT[a], ue = d.situacoes.EU27_2020[a];
    r.push({ destaque: percentagem(s[0]), texto: `Viver com os pais não é o mesmo que estar sem trabalho: em ${a}, **${percentagem(s[0])} dos que lá viviam trabalhavam a tempo inteiro**${ue ? `. Na União Europeia eram ${percentagem(ue[0])}` : ""}.` });
    const v = d.donos.vagas, [v0, v1] = [Object.keys(v)[0], Object.keys(v).at(-1)!];
    r.push({ destaque: percentagem(v[v1].PT), texto: `Das famílias encabeçadas por alguém com menos de 35 anos, **${percentagem(v[v1].PT)} são donas da casa**. Em ${v0} eram ${percentagem(v[v0].PT)}.` });
  }
  if (i) {
    const ps = i.paises.filter((p) => !/^(EU|EA)/.test(p.codigo)), pt = ps.find((p) => p.codigo === "PT")!;
    const cedo = [...ps].sort((a, b) => a.valor - b.valor)[0];
    const n = (x: number) => x.toLocaleString("pt-PT", { minimumFractionDigits: 1 });
    r.push({ destaque: `${n(pt.valor)} anos`, texto: `Metade dos jovens portugueses sai de casa dos pais até aos **${n(pt.valor)} anos** (${i.periodo}). ${ps.filter((p) => p.valor > pt.valor).length} dos ${ps.length} países comparados saem mais tarde. A idade mais baixa é ${n(cedo.valor)} anos (${cedo.nome}).` });
  }
  const c21 = REGIMES_JOVENS.find((x) => x.ano === 2021)!, c01 = REGIMES_JOVENS.find((x) => x.ano === 2001)!;
  r.push({ destaque: `${c01.partes[0] + c01.partes[1]} → ${c21.partes[0] + c21.partes[1]}`, texto: `Em 2001, **${c01.partes[0] + c01.partes[1]} em cada 100 famílias jovens** eram donas da casa, com ou sem empréstimo. Em 2021 eram ${c21.partes[0] + c21.partes[1]}, e as que arrendavam passaram de ${c01.partes[2]} para ${c21.partes[2]}.` });
  return r;
}
