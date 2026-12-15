/**
 * Os nomes dos concelhos para os mapas com zoom (components/MapaZoom.tsx), no desenho de cada mapa: o dos mapas
 * por concelho (lib/mapaConcelhos.ts) ou o dos mapas de pontos do continente (lib/mapaTempo.ts).
 */
import type { Caixa, Lugar } from "@/components/MapaZoom";

import { ESCALA_TEMPO, ROTULOS_CONCELHOS } from "./rotulosConcelhos";

/** Nomes dos concelhos do mapa de pontos do continente (sem as ilhas). */
export const LUGARES_PONTOS: Lugar[] = ROTULOS_CONCELHOS
  .filter((r) => r[6] !== null)
  .map(([, nome, , , r, capital, x, y]) => ({ nome, x: x as number, y: y as number, r: r * ESCALA_TEMPO, principal: capital === 1 }));

/** Nomes dos concelhos do mapa por concelho; só os do continente, se o mapa não tiver as ilhas. */
export function lugaresConcelhos(continente: boolean): Lugar[] {
  return ROTULOS_CONCELHOS
    .filter(([codigo]) => !continente || !(codigo.startsWith("3") || codigo.startsWith("4")))
    .map(([, nome, x, y, r, capital]) => ({ nome, x, y, r, principal: capital === 1 }));
}

/** A caixa que contém estes pontos (para o mapa se aproximar deles). */
export function caixaDe(pontos: [number, number][]): Caixa | null {
  if (!pontos.length) return null;
  const xs = pontos.map((p) => p[0]), ys = pontos.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0];
}

/** Uma caixa quadrada à volta de um ponto. */
export const caixaEm = (x: number, y: number, raio: number): Caixa => [x - raio, y - raio, 2 * raio, 2 * raio];
