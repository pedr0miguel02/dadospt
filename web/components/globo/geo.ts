/** Contas do globo: os países do mapa‑mundo com o seu centro, e pontos na esfera rodados para o ecrã. */
import { geoArea, geoCentroid, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection } from "topojson-specification";

export type Ponto = [number, number];
export type Forma = GeoPermissibleObjects & { id?: string; geometry: { type: string; coordinates: number[][][] | number[][][][] } };
export interface GeoMundo { formas: Forma[]; centros: Map<string, Ponto>; pequenos: { id: string; ll: Ponto }[] }

let guardado: Promise<GeoMundo> | null = null;
export const geoMundo = (): Promise<GeoMundo> => (guardado ??= import("@/lib/mapaMundo").then(({ MUNDO, PONTOS_MUNDO }) => {
  const formas = (feature(MUNDO, MUNDO.objects.paises as GeometryCollection) as unknown as { features: Forma[] }).features.filter((f) => f.id);
  const centros = new Map<string, Ponto>(Object.entries(PONTOS_MUNDO));
  for (const f of formas) {
    // O centro da parte maior: em França ou nos Estados Unidos, o meio de todas as partes cairia no mar
    const partes = f.geometry.type === "Polygon" ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]);
    const maior = partes.map((c) => ({ type: "Polygon", coordinates: c }) as unknown as GeoPermissibleObjects).reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a));
    centros.set(String(f.id), geoCentroid(maior) as Ponto);
  }
  centros.set("PT", [-8.2, 39.6]);
  const ids = new Set(formas.map((f) => String(f.id)));
  return { formas: formas.filter((f) => f.id !== "AQ"), centros, pequenos: Object.entries(PONTOS_MUNDO).filter(([k]) => !ids.has(k)).map(([id, ll]) => ({ id, ll })) };
}));

const G = Math.PI / 180;
export type V3 = [number, number, number];
export const vetor = ([lon, lat]: Ponto): V3 => [Math.cos(lat * G) * Math.cos(lon * G), Math.cos(lat * G) * Math.sin(lon * G), Math.sin(lat * G)];
/** De um ponto da esfera para o ecrã, com o globo centrado em (lon, lat): x para a direita, y para baixo, z para quem vê. */
export function rodador([lon, lat]: Ponto) {
  const cl = Math.cos(lon * G), sl = Math.sin(lon * G), cp = Math.cos(lat * G), sp = Math.sin(lat * G);
  return ([x, y, z]: V3): V3 => { const a = cl * x + sl * y, b = -sl * x + cl * y; return [b, -(-sp * a + cp * z), cp * a + sp * z]; };
}
/** Um arco por cima da Terra, de um ponto ao outro, tanto mais alto quanto mais longe. */
export function arco(de: Ponto, para: Ponto, passos = 48, altura = 0.32): V3[] {
  const a = vetor(de), b = vetor(para), w = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) || 1e-6, s = Math.sin(w), h = Math.min(0.5, w * altura);
  return Array.from({ length: passos + 1 }, (_, i) => { const t = i / passos, p = Math.sin((1 - t) * w) / s, q = Math.sin(t * w) / s, k = 1 + h * Math.sin(Math.PI * t); return [(p * a[0] + q * b[0]) * k, (p * a[1] + q * b[1]) * k, (p * a[2] + q * b[2]) * k]; });
}
