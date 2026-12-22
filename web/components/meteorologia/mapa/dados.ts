/**
 * Os campos do mapa do tempo no navegador: lê os ficheiros de /fonte/tempo (a previsão aberta do ECMWF, ver pipeline/tempo_mapas.py),
 * descomprime-os e interpola-os no espaço e no tempo.
 */
export interface Indice {
  corrida: string;
  lido: string;
  horas: string[];
  grelha: { oeste: number; norte: number; passo: number; nx: number; ny: number };
  variaveis: Record<string, { min: number; max: number; raiz?: boolean }>;
}
export interface Desenho { portugal: number[][]; outros: number[][]; lugares: LugarMapa[] }
export type LugarMapa = [codigo: string, nome: string, lat: number, lon: number, principal: 0 | 1];
/** Um campo: um valor por hora, linha (norte para sul) e coluna (oeste para leste); NaN onde não há valor. */
export type Campo = Float32Array;

const guardados = new Map<string, Promise<Campo>>();
let indice: Promise<Indice> | null = null;
let desenho: Promise<Desenho> | null = null;

export function lerIndice(): Promise<Indice> {
  indice ??= fetch("/fonte/tempo/indice.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Indice>; });
  indice.catch(() => { indice = null; });
  return indice;
}

export function lerDesenho(): Promise<Desenho> {
  desenho ??= fetch("/mapas/meteo.json").then((r) => r.json()).then((d: { escala: number; portugal: number[][]; outros: number[][]; lugares: LugarMapa[] }) => {
    const abrir = (r: number[]) => {
      const out = new Array<number>(r.length);
      let x = 0, y = 0;
      for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; out[i] = x / d.escala; out[i + 1] = y / d.escala; }
      return out;
    };
    return { portugal: d.portugal.map(abrir), outros: d.outros.map(abrir), lugares: d.lugares };
  });
  return desenho;
}

async function bytes(nome: string, corrida: string): Promise<Uint8Array> {
  const r = await fetch(`/fonte/tempo/${nome}-${corrida.replace(/\D/g, "").slice(0, 10)}.bin`);
  if (!r.ok || !r.body) throw new Error(String(r.status));
  const b = new Uint8Array(await r.arrayBuffer());
  // Se a rede já entregou o ficheiro aberto, não começa pela marca do gzip
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b;
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

export function lerCampo(ix: Indice, nome: string): Promise<Campo> {
  const k = `${ix.corrida}|${nome}`;
  let p = guardados.get(k);
  if (!p) {
    p = bytes(nome, ix.corrida).then((b) => {
      const { nx, ny } = ix.grelha, v = ix.variaveis[nome];
      const out = new Float32Array(b.length);
      const lo = v.raiz ? Math.sqrt(v.min) : v.min, hi = v.raiz ? Math.sqrt(v.max) : v.max;
      for (let l = 0; l < b.length; l += nx) {
        let a = 0;
        for (let x = 0; x < nx; x++) {
          a = (a + b[l + x]) & 255;
          const f = lo + ((a - 1) / 254) * (hi - lo);
          out[l + x] = a === 0 ? NaN : v.raiz ? f * f : f;
        }
      }
      if (nome === "ondas" || nome === "ondas_dir") encher(out, nx, ny);
      return out;
    });
    guardados.set(k, p);
    p.catch(() => guardados.delete(k));
  }
  return p;
}

/** Estende os valores do mar por cima da terra (até a encher), para a interpolação junto à costa não falhar; a terra desenha-se por cima. */
function encher(v: Float32Array, nx: number, ny: number) {
  const n = nx * ny;
  for (let h = 0; h < v.length; h += n) {
    for (let volta = 0; volta < 40; volta++) {
      const novos: [number, number][] = [];
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const i = h + y * nx + x;
        if (!Number.isNaN(v[i])) continue;
        let s = 0, c = 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          const yy = y + a, xx = x + b;
          if (yy < 0 || xx < 0 || yy >= ny || xx >= nx) continue;
          const q = v[h + yy * nx + xx];
          if (!Number.isNaN(q)) { s += q; c++; }
        }
        if (c) novos.push([i, s / c]);
      }
      if (!novos.length) break;
      for (const [i, q] of novos) v[i] = q;
    }
  }
}

/** O campo na hora t (com casas decimais: entre duas horas do modelo). */
export function fatia(c: Campo, ix: Indice, t: number, destino?: Float32Array): Float32Array {
  const n = ix.grelha.nx * ix.grelha.ny, ult = ix.horas.length - 1;
  const a = Math.max(0, Math.min(ult, Math.floor(t))), b = Math.min(ult, a + 1), f = Math.max(0, Math.min(1, t - a));
  const out = destino ?? new Float32Array(n);
  const ia = a * n, ib = b * n;
  for (let i = 0; i < n; i++) out[i] = c[ia + i] * (1 - f) + c[ib + i] * f;
  return out;
}

/** O valor num ponto (interpolação bilinear); NaN fora da grelha. */
export function noPonto(f: Float32Array, ix: Indice, lat: number, lon: number): number {
  const g = ix.grelha, x = (lon - g.oeste) / g.passo, y = (g.norte - lat) / g.passo;
  if (x < 0 || y < 0 || x > g.nx - 1 || y > g.ny - 1) return NaN;
  const x0 = Math.min(g.nx - 2, Math.floor(x)), y0 = Math.min(g.ny - 2, Math.floor(y)), fx = x - x0, fy = y - y0, i = y0 * g.nx + x0;
  return (f[i] * (1 - fx) + f[i + 1] * fx) * (1 - fy) + (f[i + g.nx] * (1 - fx) + f[i + g.nx + 1] * fx) * fy;
}
