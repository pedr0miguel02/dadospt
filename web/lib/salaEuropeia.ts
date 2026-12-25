/** Os lugares da sala do Parlamento Europeu: cada grupo numa fatia, da esquerda para a direita, com os portugueses espalhados dentro do seu. */
import { type Eurodeputado, type GrupoPE, ORDEM_GRUPOS } from "./europeu";
import { type Lugar, lugaresHemiciclo } from "./hemiciclo";

export interface LugarPE { x: number; y: number; r: number; g: GrupoPE; /** O índice do eurodeputado português que aqui se senta. */ m?: number; v?: "F" | "C" | "A" }
const FILAS = 13, dist = (l: Lugar) => Math.hypot(l.x - 500, l.y - 500);

/** Escolhe, numa fatia, lugares afastados uns dos outros: divide-a em partes iguais e alterna as filas. */
function espalhar(fatia: number[], lugares: Lugar[], n: number): number[] {
  const alvo = [0.62, 0.84, 0.72], out: number[] = [];
  for (let k = 0; k < n; k++) {
    const parte = fatia.slice(Math.floor((k * fatia.length) / n), Math.max(Math.floor(((k + 1) * fatia.length) / n), Math.floor((k * fatia.length) / n) + 1)), meio = parte[Math.floor(parte.length / 2)], a = lugares[meio].angulo, d = alvo[k % 3] * 480;
    out.push(parte.reduce((m, i) => { const c = (j: number) => Math.abs(dist(lugares[j]) - d) + Math.abs(lugares[j].angulo - a) * 260 + (out.includes(j) ? 1e6 : 0); return c(i) < c(m) ? i : m; }));
  }
  return out;
}

export function salaDeHoje(lugares: Record<GrupoPE, number>, meps: Eurodeputado[]): LugarPE[] {
  const total = ORDEM_GRUPOS.reduce((s, g) => s + lugares[g], 0), L = lugaresHemiciclo(total, FILAS), out: LugarPE[] = []; let i = 0;
  for (const g of ORDEM_GRUPOS) {
    const fatia = Array.from({ length: lugares[g] }, (_, k) => i + k), meus = meps.flatMap((m, k) => (m.grupo === g && !m.ate ? [k] : [])), onde = meus.length ? espalhar(fatia, L, meus.length) : [];
    for (const k of fatia) out.push({ x: L[k].x, y: L[k].y, r: L[k].r, g, m: onde.includes(k) ? meus[onde.indexOf(k)] : undefined });
    i += lugares[g];
  }
  return out;
}

/** A mesma sala numa votação: só quem votou, em cada grupo primeiro quem votou a favor, depois as abstenções e quem votou contra. */
export function salaDaVotacao(grupos: GrupoPE[], contagem: [number, number, number][], pos: string, meps: Eurodeputado[]): LugarPE[] {
  const de = (g: GrupoPE) => contagem[grupos.indexOf(g)], total = ORDEM_GRUPOS.reduce((s, g) => s + de(g)[0] + de(g)[1] + de(g)[2], 0), L = lugaresHemiciclo(total, FILAS), out: LugarPE[] = []; let i = 0;
  for (const g of ORDEM_GRUPOS) for (const v of ["F", "A", "C"] as const) {
    const n = de(g)["FCA".indexOf(v)], fatia = Array.from({ length: n }, (_, k) => i + k), meus = meps.flatMap((m, k) => (m.grupo === g && pos[k] === v ? [k] : [])).slice(0, n), onde = meus.length ? espalhar(fatia, L, meus.length) : [];
    for (const k of fatia) out.push({ x: L[k].x, y: L[k].y, r: L[k].r, g, v, m: onde.includes(k) ? meus[onde.indexOf(k)] : undefined });
    i += n;
  }
  return out;
}
