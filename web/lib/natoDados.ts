/** Os dados da página da NATO, lidos na compilação: a despesa em defesa (data/organizacoes/nato.json) e o mapa dos aliados. */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { geoAzimuthalEqualArea, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature, merge } from "topojson-client";
import type { GeometryCollection } from "topojson-specification";

import { MUNDO } from "./mapaMundo";
import { ADESOES } from "./nato";

export interface DadosNato {
  atualizado: string; edicao: number; anos: number[]; estimados: number[];
  /** % do PIB por país (código do site), mais «aliados» (Europa e Canadá) e «todos». */
  pib: Record<string, (number | null)[]>;
  /** Milhares de militares. */
  militares: Record<string, (number | null)[]>;
  /** Milhões de euros de Portugal, a preços do ano. */
  euros: (number | null)[];
  fatias: Record<"equipamento" | "pessoal" | "infraestruturas" | "outros", (number | null)[]>;
}
export const dadosNato = (): DadosNato => JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "organizacoes", "nato.json"), "utf-8"));

export const VISTA_NATO = [0, 0, 1000, 560] as const;
/** O Atlântico Norte ao centro, como na aliança: os 32 países, cada um com a sua forma, e o resto do mundo numa só. */
export function mapaNato(): { paises: { codigo: string; d: string }[]; resto: string; ilhas: [number, number][]; lisboa: [number, number] } {
  const col = MUNDO.objects.paises as unknown as GeometryCollection, m = MUNDO as never, membros = new Set(ADESOES.flatMap((a) => a.paises));
  const iso = (c: string) => (c === "EL" ? "GR" : c === "UK" ? "GB" : c), proj = geoAzimuthalEqualArea().rotate([38, -56, 0]).scale(505).translate([470, 292]).clipExtent([[-30, -30], [1030, 590]]).precision(0.5), risca = geoPath(proj).digits(1);
  const paises = [...membros].flatMap((codigo) => { const g = col.geometries.find((x) => x.id === iso(codigo)), d = g && risca(feature(m, g as never) as unknown as GeoPermissibleObjects); return d ? [{ codigo, d }] : []; });
  const isos = new Set([...membros].map(iso)), resto = risca(merge(m, col.geometries.filter((g) => !isos.has(String(g.id))) as never) as unknown as GeoPermissibleObjects) ?? "";
  const p = (lo: number, la: number) => (proj([lo, la]) ?? [0, 0]).map((v) => Math.round(v * 10) / 10) as [number, number];
  return { paises, resto, ilhas: [p(-28.6, 38.5), p(-27.2, 38.7), p(-25.5, 37.8), p(-31.2, 39.45), p(-17, 32.75)], lisboa: p(-9.1, 38.7) };
}
