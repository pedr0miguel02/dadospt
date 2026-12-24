"use client";

/** O retrato de quem governava, numa moeda da época, para o fio da história. */
import { FOTOS } from "@/lib/fotos";
import { type Governante, retrato } from "@/lib/historia";

const ROMANOS = /\s(I|II|III|IV|V|VI)$/;
/** Quem é conhecido por dois apelidos leva as iniciais deles. */
const CONHECIDOS: Record<string, string> = { "Manuel Teixeira Gomes": "TG", "Francisco da Costa Gomes": "CG", "António Ramalho Eanes": "RE", "Aníbal Cavaco Silva": "CS" };
/** As iniciais que vão ao meio da moeda: «J II», «AH». */
function marca(n: string) { if (CONHECIDOS[n]) return [CONHECIDOS[n], ""]; const s = n.replace(/^D\. /, ""), r = s.match(ROMANOS)?.[1], l = s.replace(ROMANOS, "").split(" ").filter((x) => /^[A-ZÀ-Ý]/.test(x)); return [r ? l[0][0] : l.length > 1 ? l[0][0] + l[l.length - 1][0] : l[0][0], r ?? ""]; }

/** Onde está o rosto, da esquerda (0) para a direita (1), nas fotografias em que não ficou ao meio. */
const ROSTO: Record<string, number> = { "António de Spínola": 0.58, "Aníbal Cavaco Silva": 0.57, "Mário Soares": 0.52, "Jorge Sampaio": 0.49 };
export const rosto = (n: string) => ROSTO[n] ?? 0.5;

/** Uma moeda: o aro, a orla de pontos e, ao meio, o retrato ou as iniciais. */
export function Moeda({ g, a, b }: { g: Governante; a: string; b: string }) {
  const r = retrato(g), f = FOTOS[g.n], src = f ? `/fotos/pessoas/${f.ficheiro}.webp` : r ? `/historia/retratos/${r}-r.webp` : null, x = f ? rosto(g.n) : 0.5;
  return (
    <span className="hh-moeda"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" className="hh-borda" /><circle cx="50" cy="50" r="45" className="hh-face" /><circle cx="50" cy="50" r="44" className="hh-pontos" />{!src && <><text x="50" y={b ? 57 : 63} textAnchor="middle" fontSize={a.length > 2 ? 29 : a.length > 1 ? 34 : 40}>{a}</text>{b && <text x="50" y="78" textAnchor="middle" fontSize="17">{b}</text>}<path d="M20 34A34 34 0 0 1 42 17" className="hh-luz" /></>}</svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <span className="hh-cara"><img src={src} alt="" loading="lazy" width={280} height={280} style={Math.abs(x - 0.5) < 0.05 ? undefined : { transform: "scale(1.14)", transformOrigin: `${x > 0.5 ? 100 : 0}% 4%` }} /></span>}</span>
  );
}
export const iniciais = marca;
