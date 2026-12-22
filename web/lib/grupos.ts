/**
 * Os grupos de concelhos com página própria: os distritos (e regiões autónomas) e as regiões NUTS II e NUTS III de 2024. Cada
 * concelho pertence a um distrito (o código) e a uma sub-região NUTS III (lib/nuts3Concelhos.json, dos códigos do INE).
 */
import { deLugar } from "@/lib/lugares";
import "server-only";

import NUTS3 from "./nuts3Concelhos.json";
import { compararNomes } from "./ordem";
import { concelhos, DISTRITOS, paraSlug, regioesNuts3, type Concelho } from "./territorio";

const DE: Record<string, string> = NUTS3.concelhos;

const NUTS2: [string, string][] = [
  ["11", "Norte"], ["19", "Centro"], ["1D", "Oeste e Vale do Tejo"], ["1A", "Grande Lisboa"], ["1B", "Península de Setúbal"],
  ["1C", "Alentejo"], ["15", "Algarve"], ["20", "Região Autónoma dos Açores"], ["30", "Região Autónoma da Madeira"],
];

export interface RegiaoPagina {
  slug: string;
  nome: string;
  /** Código NUTS II (dois carateres) ou NUTS III (três). */
  codigo: string;
  nivel: "nuts2" | "nuts3";
  /** A região é, ao mesmo tempo, NUTS II e NUTS III (Algarve, Grande Lisboa, Península de Setúbal, Açores e Madeira). */
  ambas: boolean;
  /** A NUTS II de que faz parte (nas NUTS III). */
  pai: { nome: string; slug: string } | null;
  /** As NUTS III que a compõem (nas NUTS II). */
  partes: { nome: string; slug: string }[];
  concelhos: Concelho[];
}

let cache: RegiaoPagina[] | null = null;
/** As 30 páginas de regiões: 9 NUTS II e as NUTS III que não são iguais à sua NUTS II. */
export async function regioesComPagina(): Promise<RegiaoPagina[]> {
  if (cache) return cache;
  const todos = await concelhos();
  const n3 = await regioesNuts3();
  const de3 = (c: string) => todos.filter((x) => DE[x.codigo] === c);
  const slug2 = (nome: string, codigo: string) => (codigo === "20" ? "acores" : codigo === "30" ? "madeira" : paraSlug(nome));
  const segundas = NUTS2.map(([codigo, nome]): RegiaoPagina => {
    const partes = n3.filter((r) => r.codigo.startsWith(codigo));
    return {
      slug: slug2(nome, codigo), nome, codigo, nivel: "nuts2", ambas: partes.length === 1, pai: null,
      partes: partes.length > 1 ? partes.map((r) => ({ nome: r.nome, slug: r.slug })) : [],
      concelhos: partes.flatMap((r) => de3(r.codigo)).sort((a, b) => compararNomes(a.nome, b.nome)),
    };
  });
  const terceiras = n3.flatMap((r): RegiaoPagina[] => {
    const mae = segundas.find((s) => r.codigo.startsWith(s.codigo))!;
    if (mae.ambas) return [];
    return [{ slug: r.slug, nome: r.nome, codigo: r.codigo, nivel: "nuts3", ambas: false, pai: { nome: mae.nome, slug: mae.slug }, partes: [], concelhos: de3(r.codigo) }];
  });
  cache = [...segundas, ...terceiras];
  return cache;
}

export async function regiaoDoConcelho(codigo: string): Promise<RegiaoPagina | null> {
  const todas = await regioesComPagina();
  return todas.find((r) => r.nivel === "nuts3" && r.codigo === DE[codigo]) ?? todas.find((r) => r.ambas && DE[codigo]?.startsWith(r.codigo)) ?? null;
}

/** «o distrito de Aveiro», «a Região Autónoma da Madeira». */
export const doDistrito = (d: { codigo: string; nome: string }) => (d.codigo > "18" ? `da ${d.nome}` : `do distrito ${deLugar(d.nome)}`);
export { DISTRITOS };
