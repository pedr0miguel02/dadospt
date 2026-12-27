/** Graus → metros PT-TM06/ETRS89 (EPSG:3763), o sistema dos mapas oficiais do continente, pelas fórmulas da projeção transversa de Mercator. */
const A0 = 6378137, F = 1 / 298.257222101, LON0 = (-(8 + 7 / 60 + 59.19 / 3600) * Math.PI) / 180, LAT0 = ((39 + 40 / 60 + 5.73 / 3600) * Math.PI) / 180;
const N = F / (2 - F), E = Math.sqrt(F * (2 - F)), A = (A0 / (1 + N)) * (1 + N ** 2 / 4 + N ** 4 / 64);
const ALFA = [N / 2 - (2 * N ** 2) / 3 + (5 * N ** 3) / 16, (13 * N ** 2) / 48 - (3 * N ** 3) / 5, (61 * N ** 3) / 240];

function plano(fi: number, dl: number): [number, number] {
  const t = Math.sinh(Math.atanh(Math.sin(fi)) - E * Math.atanh(E * Math.sin(fi))), xi = Math.atan2(t, Math.cos(dl)), eta = Math.asinh(Math.sin(dl) / Math.hypot(t, Math.cos(dl)));
  return [
    A * (eta + ALFA.reduce((s, c, j) => s + c * Math.cos(2 * (j + 1) * xi) * Math.sinh(2 * (j + 1) * eta), 0)),
    A * (xi + ALFA.reduce((s, c, j) => s + c * Math.sin(2 * (j + 1) * xi) * Math.cosh(2 * (j + 1) * eta), 0)),
  ];
}
const Y0 = plano(LAT0, 0)[1];

export function tm06(lon: number, lat: number): [number, number] {
  const [x, y] = plano((lat * Math.PI) / 180, (lon * Math.PI) / 180 - LON0);
  return [x, y - Y0];
}
