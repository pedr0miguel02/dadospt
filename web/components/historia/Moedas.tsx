"use client";

/** O retrato de quem governava, numa moeda da época, para o fio da história. */
import { FOTOS } from "@/lib/fotos";
import { type Governante, retrato } from "@/lib/historia";

const ROMANOS = /\s(I|II|III|IV|V|VI)$/;
/** Quem é conhecido por dois apelidos leva as iniciais deles. */
const CONHECIDOS: Record<string, string> = { "Manuel Teixeira Gomes": "TG", "Francisco da Costa Gomes": "CG", "António Ramalho Eanes": "RE", "Aníbal Cavaco Silva": "CS" };
/** As iniciais que vão ao meio da moeda: «J II», «AH». */
function marca(n: string) { if (CONHECIDOS[n]) return [CONHECIDOS[n], ""]; const s = n.replace(/^D\. /, ""), r = s.match(ROMANOS)?.[1], l = s.replace(ROMANOS, "").split(" ").filter((x) => /^[A-ZÀ-Ý]/.test(x)); return [r ? l[0][0] : l.length > 1 ? l[0][0] + l[l.length - 1][0] : l[0][0], r ?? ""]; }

/** Uma moeda: o aro, a orla de pontos e, ao meio, o retrato ou as iniciais. */
export function Moeda({ g, a, b, grande = false }: { g: Governante; a: string; b: string; grande?: boolean }) {
  const r = retrato(g), f = FOTOS[g.n], src = f ? `/fotos/pessoas/${f.ficheiro}.webp` : r ? `/historia/retratos/${r}${grande ? "-g" : ""}.webp` : null;
  return (
    <span className="hh-moeda"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" className="hh-borda" /><circle cx="50" cy="50" r="45" className="hh-face" /><circle cx="50" cy="50" r="44" className="hh-pontos" />{!src && <><text x="50" y={b ? 57 : 63} textAnchor="middle" fontSize={a.length > 2 ? 29 : a.length > 1 ? 34 : 40}>{a}</text>{b && <text x="50" y="78" textAnchor="middle" fontSize="17">{b}</text>}<path d="M20 34A34 34 0 0 1 42 17" className="hh-luz" /></>}</svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" loading="lazy" width={grande ? 400 : 160} height={grande ? 400 : 160} />}</span>
  );
}
export const iniciais = marca;
