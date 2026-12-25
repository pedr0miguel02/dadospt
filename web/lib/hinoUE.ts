/**
 * O tema do Hino à Alegria (Beethoven, Nona Sinfonia, 1823), como o canta o coro: 62 notas em ré maior.
 * Cada par é a nota (número MIDI: 62 é o ré acima do dó central) e quantos tempos dura.
 */
const A: [number, number][] = [[66, 1], [66, 1], [67, 1], [69, 1], [69, 1], [67, 1], [66, 1], [64, 1], [62, 1], [62, 1], [64, 1], [66, 1]];
const FIM: [number, number][] = [[64, 1.5], [62, 0.5], [62, 2]];
export const HINO: [number, number][] = [
  ...A, [66, 1.5], [64, 0.5], [64, 2], ...A, ...FIM,
  [64, 1], [64, 1], [66, 1], [62, 1], [64, 1], [66, 0.5], [67, 0.5], [66, 1], [62, 1], [64, 1], [66, 0.5], [67, 0.5], [66, 1], [64, 1], [62, 1], [64, 1], [57, 2],
  ...A, ...FIM,
];
/** Tempos por minuto. */
export const ANDAMENTO = 116;
export const frequencia = (nota: number) => 440 * 2 ** ((nota - 69) / 12);
/** Quando começa cada nota, em segundos, e quando acaba a melodia. */
export function calendarioDoHino(): { inicio: number[]; fim: number } {
  const s = 60 / ANDAMENTO, inicio: number[] = []; let t = 0;
  for (const [, d] of HINO) { inicio.push(t); t += d * s; }
  return { inicio, fim: t };
}
