/** As cores do céu de cada estado do tempo (o fundo dos painéis da previsão) e a escala de cores das temperaturas. */
import type { Ceu } from "./meteoClasses";

/** Para cada céu: a cor de cima, a de baixo e o brilho do canto. */
export const CEUS: Record<Ceu, [string, string, string]> = {
  limpo: ["#174a8c", "#5b9ad9", "rgba(255, 196, 140, 0.55)"],
  geada: ["#2a4f86", "#8eb4dc", "rgba(255, 210, 170, 0.35)"],
  "pouco-nublado": ["#24538f", "#7aa6d6", "rgba(255, 200, 150, 0.35)"],
  nublado: ["#3c4a5e", "#7d8ba0", "rgba(255, 255, 255, 0.10)"],
  aguaceiros: ["#2e3d52", "#617389", "rgba(160, 200, 255, 0.12)"],
  "chuva-forte": ["#1f2a3a", "#45566d", "rgba(140, 180, 255, 0.10)"],
  trovoada: ["#221d36", "#4a3f66", "rgba(190, 160, 255, 0.16)"],
  nevoeiro: ["#5d6776", "#a3adba", "rgba(255, 255, 255, 0.18)"],
  neve: ["#5a7392", "#b9cbe0", "rgba(255, 255, 255, 0.30)"],
  granizo: ["#26324a", "#5a6b86", "rgba(180, 210, 255, 0.14)"],
};
/** A cor de uma temperatura, do frio (azul) ao calor (vermelho), sem amarelo. */
const ESCALA_T: [number, number[]][] = [[-5, [70, 110, 210]], [5, [96, 160, 225]], [12, [130, 200, 210]], [17, [176, 214, 160]], [22, [240, 170, 110]], [28, [228, 110, 70]], [35, [180, 45, 45]]];
export function corTemp(v: number): string {
  if (v <= ESCALA_T[0][0]) return `rgb(${ESCALA_T[0][1].join(",")})`;
  for (let i = 1; i < ESCALA_T.length; i++) {
    const [t1, c1] = ESCALA_T[i];
    if (v <= t1) {
      const [t0, c0] = ESCALA_T[i - 1];
      const f = (v - t0) / (t1 - t0);
      return `rgb(${c0.map((c, j) => Math.round(c + (c1[j] - c) * f)).join(",")})`;
    }
  }
  return `rgb(${ESCALA_T[ESCALA_T.length - 1][1].join(",")})`;
}
