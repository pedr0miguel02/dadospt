/**
 * O alfabeto do glossário: cada letra é montada com as peças dos ícones e dos azulejos (retângulos, meios círculos, quartos de aro
 * e triângulos), numa grelha de 100 por 100 e com a mesma paleta. As peças juntam-se quando a letra entra no ecrã (letra.css).
 */
import "./letra.css";

type Peca = [cor: "a" | "m" | "y" | "c" | "e", d: string];
const barra = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`, disco = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
/** Quartos de aro: em cima à esquerda, em cima à direita, em baixo à direita e em baixo à esquerda. */
const ARO = ["M0 50A50 50 0 0 1 50 0V33A17 17 0 0 0 33 50z", "M50 0A50 50 0 0 1 100 50H67A17 17 0 0 0 50 33z", "M100 50A50 50 0 0 1 50 100V67A17 17 0 0 0 67 50z", "M50 100A50 50 0 0 1 0 50H33A17 17 0 0 0 50 67z"];

/** As peças de cada letra, para quem a quer desenhar dentro de outro desenho. */
export const LETRAS: Record<string, Peca[]> = {
  A: [["m", "M50 0V52L32 100H0L36 0z"], ["a", "M50 0V52L68 100H100L64 0z"], ["y", disco(50, 74, 13)]],
  B: [["a", "M30 0h25a25 25 0 0 1 0 50H30z"], ["c", "M30 50h30a25 25 0 0 1 0 50H30z"], ["m", barra(0, 0, 34, 100)]],
  C: [["a", ARO[0]], ["m", ARO[3]], ["y", "M50 0A50 50 0 0 1 92 23L64 41A17 17 0 0 0 50 33z"], ["c", "M50 100A50 50 0 0 0 92 77L64 59A17 17 0 0 1 50 67z"]],
  D: [["a", "M34 0h10a50 50 0 0 1 0 100H34z"], ["m", barra(0, 0, 34, 100)], ["y", "M34 32a18 18 0 0 1 0 36z"]],
  E: [["a", barra(34, 0, 56, 30)], ["y", "M34 35h31a15 15 0 0 1 0 30H34z"], ["c", barra(34, 70, 56, 30)], ["m", barra(0, 0, 34, 100)]],
  F: [["a", barra(34, 0, 56, 32)], ["y", "M34 38h32a16 16 0 0 1 0 32H34z"], ["m", barra(0, 0, 34, 100)]],
  G: [["a", ARO[0]], ["m", ARO[3]], ["c", ARO[2]], ["y", "M50 0A50 50 0 0 1 92 23L64 41A17 17 0 0 0 50 33z"], ["e", barra(50, 46, 50, 20)]],
  H: [["m", barra(0, 0, 34, 100)], ["a", barra(66, 0, 34, 100)], ["y", disco(50, 50, 16.5)]],
  I: [["m", barra(32, 40, 36, 60)], ["c", disco(50, 17, 17.5)]],
  J: [["a", barra(52, 0, 34, 66)], ["m", "M16 66h70a35 35 0 0 1-70 0z"], ["y", disco(34, 48, 12)]],
  K: [["a", "M34 50A50 50 0 0 0 84 0H98A64 64 0 0 1 34 64z"], ["c", "M46 52L62 38 100 100H64z"], ["m", barra(0, 0, 34, 100)]],
  L: [["y", "M34 66h40a17 17 0 0 1 0 34H34z"], ["m", barra(0, 0, 34, 100)]],
  M: [["m", barra(0, 0, 30, 100)], ["a", barra(70, 0, 30, 100)], ["c", "M30 0 50 34 70 0V44L50 78 30 44z"]],
  N: [["m", barra(0, 0, 32, 100)], ["a", barra(68, 0, 32, 100)], ["y", "M32 0 68 58V100L32 42z"]],
  O: [["a", ARO[0]], ["y", ARO[1]], ["c", ARO[2]], ["m", ARO[3]]],
  P: [["a", "M34 0h26a32 32 0 0 1 0 64H34z"], ["m", barra(0, 0, 34, 100)], ["y", disco(56, 32, 13)]],
  Q: [["a", ARO[0]], ["e", ARO[1]], ["a", ARO[2]], ["m", ARO[3]], ["c", "M56 52H80L104 100H80z"]],
  R: [["a", "M34 0h26a30 30 0 0 1 0 60H34z"], ["c", "M40 60H72L98 100H62z"], ["m", barra(0, 0, 34, 100)], ["y", disco(55, 30, 12)]],
  S: [["a", "M94 0H36a33 33 0 0 0 0 66h14V33h44z"], ["c", "M6 100h58a33 33 0 0 0 0-66H50v33H6z"]],
  T: [["m", barra(33, 32, 34, 68)], ["a", "M2 0h96v32H2z"], ["y", "M33 32h34a17 17 0 0 1-34 0z"]],
  U: [["m", barra(2, 0, 33, 52)], ["a", barra(65, 0, 33, 52)], ["y", "M2 52h96a48 48 0 0 1-96 0z"]],
  V: [["m", "M0 0H34L50 50V100H34z"], ["a", "M100 0H66L50 50V100H66z"]],
  W: [["m", "M0 0H50L25 100z"], ["a", "M50 0H100L75 100z"], ["y", disco(50, 20, 12)]],
  X: [["m", "M0 0H36L100 100H64z"], ["a", "M64 0H100L36 100H0z"], ["y", disco(50, 50, 15)]],
  Y: [["m", "M0 0H36L50 26V60H33z"], ["a", "M100 0H64L50 26V60H67z"], ["c", barra(33, 60, 34, 40)]],
  Z: [["m", barra(4, 0, 92, 32)], ["y", "M58 32H96L42 68H4z"], ["a", barra(4, 68, 92, 32)]],
};
const DE = [[-16, -10], [16, -8], [6, 18], [-10, 14], [14, 12]];

export function Letra({ l, viva = false }: { l: string; viva?: boolean }) {
  return (
    <svg className={`letra${viva ? " viva" : ""}`} viewBox="-2 -2 104 104" aria-hidden="true">
      {LETRAS[l]?.map(([cor, d], i) => <path key={i} d={d} className={`p-${cor}`} style={{ "--x": `${DE[i][0]}px`, "--y": `${DE[i][1]}px`, "--i": i } as React.CSSProperties} />)}
    </svg>
  );
}
