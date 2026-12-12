/**
 * Símbolo do site: o contorno de Portugal continental desenhado como uma linha, com os
 * Açores e a Madeira à esquerda. A fronteira terrestre fica a azul-escuro e a costa a azul:
 * a linha do mar sobe do Algarve ao Minho como uma série.
 *
 * O contorno vem dos limites oficiais (CAOP, Direção-Geral do Território), simplificado e
 * suavizado para se ler a 34 px, numa grelha de 40 por 40. Nas duas pontas (Caminha e foz
 * do Guadiana), a fronteira começa e acaba um pouco por baixo da costa, sobre o mesmo
 * traçado: em grande, as duas cores encontram-se num corte limpo, sem uma falha no canto.
 * As cores e o movimento vêm do CSS (.marca). Com `anima`, o símbolo desenha-se: primeiro a
 * fronteira, de Caminha ao Guadiana, depois a costa, do Algarve para norte, e por fim as
 * ilhas (o arranque, depois de a página carregar, é do MarcaViva). Ao passar o rato, as
 * ilhas sobem em onda. O ícone do separador (app/icon.svg) é só o contorno do continente.
 */
export const FRONTEIRA =
  "M23.9 5.01C23.78 4.55 23.7 4.15 23.71 3.83C23.75 2.61 24.6 2.68 25.21 2.31C25.83 1.93 26.98 1.31 27.41 1.6C27.84 1.89 27.09 3.64 27.79 4.05C28.49 4.46 30.22 4.23 31.62 4.05C33.02 3.87 35.07 2.66 36.2 2.94C37.33 3.22 38.69 4.6 38.38 5.71C38.07 6.82 34.87 8.16 34.33 9.58C33.79 11.01 35.22 12.66 35.14 14.26C35.07 15.87 34.56 18.37 33.87 19.2C33.18 20.03 30.97 18.51 31.02 19.24C31.07 19.96 33.98 22.09 34.16 23.54C34.35 24.99 32.62 26.23 32.13 27.95C31.64 29.66 31.26 32.34 31.21 33.84C31.16 35.34 32.15 36.19 31.81 36.95C31.66 37.27 31.37 37.56 30.99 37.81";
export const COSTA =
  "M31.81 36.95C31.46 37.71 30.25 38.35 29.15 38.4C28.05 38.45 26.22 37.33 25.2 37.26C24.19 37.19 23.23 38.35 23.05 37.97C22.87 37.6 23.95 36.54 24.14 34.99C24.33 33.44 24.58 29.81 24.2 28.67C23.81 27.52 22.3 28.51 21.82 28.11C21.33 27.71 21.52 26.71 21.26 26.27C21.01 25.84 20.38 26.32 20.3 25.51C20.22 24.7 20.42 22.36 20.8 21.41C21.18 20.45 22.11 20.69 22.61 19.8C23.1 18.9 23.37 17.72 23.76 16.03C24.16 14.34 24.98 11.69 24.98 9.66C24.97 7.62 23.67 5.06 23.71 3.83";
// Açores (grupos ocidental, central e oriental) e Madeira (Madeira e Porto Santo), em esquema
export const ILHAS: [number, number, number][] = [
  [4.6, 19.8, 0.95],
  [8.9, 21.5, 1.5],
  [13.3, 23.1, 1.2],
  [12.4, 31.8, 1.4],
  [14.7, 30.7, 0.75],
];

export function Marca({ tamanho = 40, classe = "", anima = false }: { tamanho?: number; classe?: string; anima?: boolean }) {
  return (
    <svg
      className={`marca${anima ? " marca-anima" : ""} ${classe}`}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 40 40"
      aria-hidden="true"
    >
      <path className="marca-fronteira" pathLength={1} d={FRONTEIRA} />
      <path className="marca-costa" pathLength={1} d={COSTA} />
      {ILHAS.map(([x, y, r], i) => (
        <circle key={`${x}-${y}`} className="marca-ilha" style={{ "--i": i } as React.CSSProperties} cx={x} cy={y} r={r} />
      ))}
    </svg>
  );
}
