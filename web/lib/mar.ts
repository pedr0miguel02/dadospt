/** O mar português: os tipos de data/mar/*.json (scripts/preparar-mar.py), a leitura da grelha de profundidades e as cores do fundo. Sem módulos do servidor. */
import { buscar, descodificar, type GrelhaTexto } from "./relevo";

export type Parte = "continente" | "acores" | "madeira";
export interface FundoTexto extends GrelhaTexto { c: number; x0: number; y1: number; parte: string[] }
export interface ParteMar { km2: number; media: number; max: number; /** Percentagem do fundo com pelo menos 0, 100, 200… metros de profundidade. */ abaixo: number[] }
/** [nome, x, y, ordem, tipo, profundidade no ponto mais alto (montes) ou no sítio, parte] */
export type NomeMar = [string, number, number, number, string, number | null, Parte | null];
export interface DadosMar { partes: Record<Parte, ParteMar>; abaixo: number[]; zee: Record<Parte, string>; plataforma: string; portugal: string; outros: string; nomes: NomeMar[]; globo: string }

export const PARTES: { k: Parte; nome: string; em: string; /** Quilómetros quadrados de terra (Carta Administrativa Oficial de Portugal). */ terra: number; caixa: [number, number, number, number] }[] = [
  { k: "continente", nome: "Continente", em: "no continente", terra: 89102, caixa: [430, -560, 760, 790] },
  { k: "acores", nome: "Açores", em: "nos Açores", terra: 2322, caixa: [-1330, -780, 1340, 1060] },
  { k: "madeira", nome: "Madeira", em: "na Madeira", terra: 801, caixa: [-90, 50, 980, 850] },
];

/** A cor da água por profundidade: quanto mais fundo, mais escuro. */
const AGUA: [number, [number, number, number]][] = [[0, [222, 255, 240]], [150, [150, 240, 226]], [600, [82, 208, 222]], [1400, [40, 158, 226]], [2400, [33, 112, 222]], [3400, [32, 80, 194]], [4400, [28, 54, 152]], [5200, [20, 34, 108]], [6000, [10, 16, 66]]];
export function corFundo(p: number): [number, number, number] {
  for (let i = 1; i < AGUA.length; i++) if (p <= AGUA[i][0]) { const [a, c] = AGUA[i - 1], [b, d] = AGUA[i], t = Math.max(0, (p - a) / (b - a)); return [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, c[2] + (d[2] - c[2]) * t]; }
  return AGUA[AGUA.length - 1][1];
}
export const ESCALA_AGUA = `linear-gradient(90deg, ${AGUA.map(([p, c]) => `rgb(${c.join(",")}) ${((p / 6000) * 100).toFixed(1)}%`).join(", ")})`;

export interface Fundo { w: number; h: number; c: number; x0: number; y1: number; z: Int16Array; parte: string[]; url: string }
let pronto: Promise<Fundo> | null = null;
/** A grelha das profundidades e a imagem dela, com a luz de noroeste. */
export function pedirFundo(): Promise<Fundo> {
  pronto ??= buscar<FundoTexto>("/dados/mar/fundo.json").then((g) => {
    const z = descodificar(g), W = g.w, t = document.createElement("canvas"); t.width = W; t.height = g.h;
    const c = t.getContext("2d")!, im = c.createImageData(W, g.h), d = im.data;
    for (let j = 0; j < g.h; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, v = z[k]; if (v < 0) continue;
      const a = (x: number, y: number) => { const q = x < 0 || y < 0 || x >= W || y >= g.h ? -1 : z[y * W + x]; return q < 0 ? v : q; };
      const dx = (a(i + 1, j) - a(i - 1, j)) / (2 * g.c), dy = (a(i, j + 1) - a(i, j - 1)) / (2 * g.c), luz = 1 + Math.max(-0.5, Math.min(0.62, -(dx + dy) * 5)), q = corFundo(v);
      for (let n = 0; n < 3; n++) d[k * 4 + n] = luz <= 1 ? q[n] * luz : q[n] + (255 - q[n]) * (luz - 1) * 0.7;
      d[k * 4 + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    return { w: W, h: g.h, c: g.c / 1000, x0: g.x0, y1: g.y1, z, parte: g.parte, url: t.toDataURL("image/png") };
  }).catch((e) => { pronto = null; throw e; });
  return pronto;
}
/** A profundidade num ponto do mapa (quilómetros, y para baixo) e a que parte da ZEE pertence. */
export function profundidade(f: Fundo, x: number, y: number): { p: number; parte: Parte | null } | null {
  const i = Math.floor((x - f.x0) / f.c), j = Math.floor((y + f.y1) / f.c); if (i < 0 || j < 0 || i >= f.w || j >= f.h) return null;
  const p = f.z[j * f.w + i]; if (p < 0) return null;
  const q = f.parte[Math.floor(j / 6)]?.[Math.floor(i / 6)];
  return { p, parte: q === "c" ? "continente" : q === "a" ? "acores" : q === "m" ? "madeira" : null };
}

const R = 6371.0088, LA0 = (37 * Math.PI) / 180, LO0 = (-21 * Math.PI) / 180;
/** Da longitude e latitude para o mapa do mar (projeção equivalente de Lambert, em quilómetros, y para baixo). */
export function noMar(lon: number, lat: number): [number, number] {
  const la = (lat * Math.PI) / 180, dl = (lon * Math.PI) / 180 - LO0, k = Math.sqrt(2 / (1 + Math.sin(LA0) * Math.sin(la) + Math.cos(LA0) * Math.cos(la) * Math.cos(dl)));
  return [R * k * Math.cos(la) * Math.sin(dl), -R * k * (Math.cos(LA0) * Math.sin(la) - Math.sin(LA0) * Math.cos(la) * Math.cos(dl))];
}
const GLO = (-8 * Math.PI) / 180, GLA = (12 * Math.PI) / 180;
/** Da longitude e latitude para o globo visto de cima do Atlântico (raio 200, y para baixo). */
export function noGlobo(lon: number, lat: number): [number, number] {
  const la = (lat * Math.PI) / 180, dl = (lon * Math.PI) / 180 - GLO;
  const r = (v: number) => Math.round(v * 10) / 10;
  return [r(200 * Math.cos(la) * Math.sin(dl)), r(-200 * (Math.cos(GLA) * Math.sin(la) - Math.sin(GLA) * Math.cos(la) * Math.cos(dl)))];
}

/* --- A pesca --------------------------------------------------------------------------- */
export interface Especie { c: string; n: string; /** Toneladas por ano. */ t: number[]; /** Milhares de euros por ano. */ e: number[] }
export interface Porto { n: string; x: number; y: number; g: Parte; t: number[]; e: number[]; esp: [string, number, number][] }
export interface Zona { k: string; nome: string; lon: number; lat: number; t: number[] }
export interface Orca { d: string; x: number; y: number; i: 0 | 1 }

const n = (v: number, c = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: "always" }).replace(/\s/g, "\u00a0");
export const num = n;
export const toneladas = (v: number) => `${n(v)}\u00a0t`;
/** De milhares de euros para «43,6 milhões de €» ou «602 mil €». */
export const milhoes = (mil: number) => (mil >= 950 ? `${n(mil / 1000, mil < 99500 ? 1 : 0)}\u00a0milhões de\u00a0€` : `${n(mil)}\u00a0mil\u00a0€`);
export const precoKg = (v: number) => `${n(v, 2)}\u00a0€`;
