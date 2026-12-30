/** As cores do mapa das rotas, usadas no mapa e na legenda. */
export const MAR = [6, 26, 58];
/** Da água sem navios à mais atravessada: uma só cor, do escuro ao claro. O primeiro valor é log(1 + n) / log(1 + teto). */
export const RAMPA: [number, [number, number, number, number]][] = [[0, [40, 96, 180, 0]], [0.12, [40, 96, 180, 46]], [0.26, [44, 112, 204, 112]], [0.42, [64, 150, 240, 190]], [0.58, [124, 204, 255, 240]], [0.76, [206, 240, 255, 255]], [1, [255, 255, 255, 255]]];
