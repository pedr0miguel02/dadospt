/** O rebentamento de cada tipo de despesa, num círculo de raio 1: raios, pontas e, em alguns, um segundo anel. */
import { TIPOS } from "@/lib/passagemTipos";

const f = (v: number) => v.toFixed(3), raios = (n: number, a: number, b: number, giro = 0, curto = 1) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2 + giro, c = Math.cos(t), s = Math.sin(t), r = i % 2 ? b * curto : b; return `M${f(c * a)} ${f(s * a)}L${f(c * r)} ${f(s * r)}`; }).join("");
/** Pontos: segmentos de comprimento zero, com pontas redondas. */
const pontos = (n: number, r: number, giro = 0, r2 = r) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2 + giro, q = i % 2 ? r2 : r; return `M${f(Math.cos(t) * q)} ${f(Math.sin(t) * q)}h0`; }).join("");
/** Salgueiro: os raios caem no fim. */
const salgueiro = (n: number) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return `M${f(c * 0.12)} ${f(s * 0.12)}Q${f(c * 0.72)} ${f(s * 0.6 - 0.16)} ${f(c * 0.9)} ${f(s * 0.62 + 0.36)}`; }).join("");
const FORMAS: Record<string, [string, string]> = {
  fogo: [raios(22, 0.16, 0.82, 0, 0.72), pontos(22, 0.98, 0, 0.86)], concertos: [raios(10, 0.1, 0.8), pontos(10, 0.98) + pontos(10, 0.56, Math.PI / 10)], palco: [raios(8, 0.3, 0.62, Math.PI / 8), pontos(18, 0.94) + pontos(9, 0.36)],
  producao: [raios(14, 0.12, 0.92, 0, 0.5), pontos(7, 0.7, Math.PI / 7)], anonovo: [salgueiro(12), pontos(8, 0.34)], luzes: [salgueiro(18), pontos(18, 0.5)], seguranca: ["", pontos(20, 0.94) + pontos(12, 0.6) + pontos(6, 0.26)],
  divulgacao: [raios(6, 0.14, 0.9), pontos(12, 0.92, Math.PI / 12)], mesa: [raios(16, 0.5, 0.88), pontos(8, 0.3)], outros: [raios(9, 0.14, 0.86), pontos(9, 0.98)],
};
export const TRACOS = TIPOS.map((t) => FORMAS[t.id]);

/** `r`: o raio em píxeis, para os traços não ficarem finos de mais nos pequenos. */
export function Fogo({ c, r }: { c: number; r: number }) {
  const [a, b] = TRACOS[c], cor = TIPOS[c].cor, w = Math.max(0.035, 1.15 / r);
  return <g fill="none" stroke={cor} strokeLinecap="round"><circle r={1} fill={cor} stroke="none" opacity={0.1} /><circle r={0.42} fill={cor} stroke="none" opacity={0.14} /><path d={a} strokeWidth={w} opacity={0.85} /><path d={b} strokeWidth={w * 2.3} /></g>;
}
export const IconeFogo = ({ c, t = 22 }: { c: number; t?: number }) => <svg className="psg-icone" viewBox="-1.1 -1.1 2.2 2.2" width={t} height={t} aria-hidden="true"><Fogo c={c} r={12} /></svg>;
