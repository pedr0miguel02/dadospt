/**
 * As zonas dos mapas dos sismos (o continente e a Madeira, e os Açores, como o IPMA as separa) e a projeção de
 * Mercator comum aos dois mapas. O desenho, mais pesado, está em lib/mapaSismos.ts. Gerado por
 * scripts/mapa-sismos.py (não se recalcula na compilação).
 */

export type Caixa = [number, number, number, number];
export type ZonaSismos = "continente" | "acores";
/** zona: a zona do IPMA no desenho (x, y, largura, altura); recorte: até onde há desenho à volta dela. */
export const ZONAS_SISMOS: Record<ZonaSismos, { zona: Caixa; recorte: Caixa }> = {"continente":{"zona":[1209.3,492.4,1000.0,858.0],"recorte":[837.2,219.5,1720.9,1342.8]},"acores":{"zona":[604.7,525.2,395.3,519.2],"recorte":[232.6,254.7,1139.5,986.6]}};

const LON0 = -45.0;
const S = 46.51162790697674;
const Y1 = 61.08656629615306;

/** Latitude e longitude → posição no desenho (a mesma projeção nos dois mapas). */
export function pontoSismo(lat: number, lon: number): [number, number] {
  const y = (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  return [(lon - LON0) * S, (Y1 - y) * S];
}

/** A posição de um meridiano e de um paralelo no desenho (para a quadrícula). */
export const xDaLongitude = (lon: number) => (lon - LON0) * S;
export const yDaLatitude = (lat: number) => pontoSismo(lat, LON0)[1];
