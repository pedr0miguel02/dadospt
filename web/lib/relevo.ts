/** O relevo: os tipos de data/relevo/*.json, a leitura das grelhas em texto (scripts/terreno.py) e as cores por altitude. Sem módulos do servidor. */

/** Uma grelha em texto: por linha, a primeira coluna, ponto e vírgula, e uma letra por célula com a diferença para a anterior, em múltiplos de `q` metros. */
export interface GrelhaTexto { w: number; h: number; q: number; l: string[] }
/** Um pedaço de terreno. `c`: o lado de cada célula em metros; `m`: nas áreas pequenas, quais as células de dentro. */
export interface Bloco extends GrelhaTexto { c: number; min: number; max: number; m?: string }
/** [nome, altitude, x, y], em metros e em quilómetros (PT-TM06). */
export type CumeMapa = [string, number, number, number];
export interface GrelhaPais extends GrelhaTexto { c: number; x0: number; y1: number; cumes: CumeMapa[] }
/** [altitude, nome, x, y, de onde vem: 0 a cota da DGT, 1 o modelo, 2 o Turismo de Portugal] */
export type Cume = [number, string | null, number, number, 0 | 1 | 2];
export interface Serra { nome: string; cume: string | null; h: number; x: number; y: number; p: number[] }
export interface Ilha { id: string; nome: string; cume: string | null; h: number; modelo: boolean; km2: number; p: number[]; d: string; caixa: [number, number, number, number] }
export interface DadosRelevo {
  /** Um corte de oeste para leste a cada 5 km: [y em km, primeira coluna, dezenas de metros por quilómetro ou -1 fora do país]. */
  linhas: [number, number, number[]][];
  /** Percentagem do continente acima de 0, 10, 20… metros. */
  hipso: number[];
  media: number;
  /** [código, cume, altitude mínima, média, percentagem acima de 700 m] */
  concelhos: [string, Cume, number, number, number][];
  serras: Serra[]; ilhas: Ilha[]; contorno: string; area: number;
}

/** As altitudes em metros, linha a linha; -1 fora do limite. */
export function descodificar(g: GrelhaTexto): Int16Array {
  const z = new Int16Array(g.w * g.h).fill(-1);
  g.l.forEach((s, y) => {
    if (!s) return;
    const p = s.indexOf(";");
    let x = Number(s.slice(0, p)), v = 0;
    for (let i = p + 1; i < s.length; i++, x++) {
      const k = s.charCodeAt(i);
      if (k === 126) continue;
      if (k === 125) { v += (s.charCodeAt(i + 1) - 35) * 70 + s.charCodeAt(i + 2) - 35 - 2500; i += 2; } else v += k < 92 ? k - 79 : k - 80;
      z[y * g.w + x] = v * g.q;
    }
  });
  return z;
}

/** A cor da terra por altitude, sempre a mesma em todo o site: do verde das planícies ao branco dos cumes. */
const TERRA: [number, [number, number, number]][] = [[0, [18, 122, 92]], [100, [62, 158, 106]], [250, [135, 189, 116]], [450, [214, 211, 128]], [700, [240, 194, 104]], [1000, [221, 142, 82]], [1400, [176, 98, 74]], [1750, [214, 190, 180]], [2000, [255, 255, 255]]];
export const MAR: [number, number, number] = [84, 148, 240];
export function corAltitude(h: number): [number, number, number] {
  if (h <= 0) return MAR;
  for (let i = 1; i < TERRA.length; i++) if (h <= TERRA[i][0]) { const [a, c] = TERRA[i - 1], [b, d] = TERRA[i], t = (h - a) / (b - a); return [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, c[2] + (d[2] - c[2]) * t]; }
  return TERRA[TERRA.length - 1][1];
}
/** Com `luz` abaixo de 1 escurece; acima, puxa para o branco, para a cor não ficar berrante. */
export const iluminar = (v: number, luz: number) => (luz <= 1 ? v * luz : v + (255 - v) * (luz - 1) * 1.1);
export const rgb = (c: [number, number, number], luz = 1) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(iluminar(v, luz))))).join(",")})`;
/** A escala de cores em CSS, para as legendas (de 0 a 2000 metros). */
export const ESCALA_TERRA = `linear-gradient(90deg, ${TERRA.map(([h, c]) => `${rgb(c)} ${h / 20}%`).join(", ")})`;

export const metros = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 }).replace(/\s/g, "\u00a0")}\u00a0m`;
/** «Torre, 1 993 m» ou, quando vem do modelo, «cerca de 530 m». */
export const alturaDoCume = (c: Cume) => (c[4] === 1 ? `cerca de ${metros(c[0])}` : metros(c[0]));

const guardadas = new Map<string, Promise<unknown>>();
export function buscar<T>(url: string): Promise<T> {
  if (!guardadas.has(url)) guardadas.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).catch((e) => { guardadas.delete(url); throw e; }));
  return guardadas.get(url) as Promise<T>;
}
