/** As imagens do mapa: lê a grelha de classes de cada edição (o tom é a classe x 16; 240 é «igual à edição de referência») e pinta-a com as cores da página. */
import { CLASSES } from "@/lib/ocupacaoSolo";

export interface Grelha { l: number; a: number; v: Uint8Array }
const RGB = CLASSES.map((c) => [1, 3, 5].map((i) => parseInt(c.cor.slice(i, i + 2), 16)));

async function ler(url: string): Promise<Grelha> {
  const im = new Image(); im.src = url; await im.decode();
  const t = document.createElement("canvas"); t.width = im.naturalWidth; t.height = im.naturalHeight;
  const x = t.getContext("2d", { willReadFrequently: true })!; x.drawImage(im, 0, 0);
  const p = x.getImageData(0, 0, t.width, t.height).data, v = new Uint8Array(t.width * t.height);
  for (let i = 0; i < v.length; i++) v[i] = (p[i * 4] + 8) >> 4;
  return { l: t.width, a: t.height, v };
}
const completar = (g: Uint8Array, ref: Uint8Array) => { for (let i = 0; i < g.length; i++) if (g[i] === 15) g[i] = ref[i]; return g; };

/** O continente numa edição (quadrados de 240 m). */
const pais = new Map<string, Promise<Grelha>>();
export function lerPais(serie: string, ano: string, ref: string): Promise<Grelha> {
  const k = `${serie}-${ano}`; let p = pais.get(k);
  if (!p) { p = ano === ref ? ler(`/solo/${k}.png`) : Promise.all([ler(`/solo/${k}.png`), lerPais(serie, ref, ref)]).then(([g, r]) => ({ ...g, v: completar(g.v, r.v) })); pais.set(k, p); p.catch(() => pais.delete(k)); }
  return p;
}
/** Um concelho em todas as edições de uma série (quadrados de 60 m, umas por baixo das outras no ficheiro). */
const concelho = new Map<string, Promise<Grelha[]>>();
export function lerConcelho(cod: string, serie: string, n: number): Promise<Grelha[]> {
  const k = `${cod}-${serie}`; let p = concelho.get(k);
  if (!p) { p = ler(`/solo/c/${k}.png`).then((g) => { const a = g.a / n, r = g.v.subarray((n - 1) * a * g.l); return Array.from({ length: n }, (_, i) => ({ l: g.l, a, v: completar(g.v.slice(i * a * g.l, (i + 1) * a * g.l), r) })); }); concelho.set(k, p); p.catch(() => concelho.delete(k)); }
  return p;
}
/** O endereço de uma imagem pintada: com uma classe em destaque, ou só com o que mudou desde outra edição, o resto fica a cinzento. */
export function pintar(g: Grelha, classe: number | null, antes: Grelha | null): Promise<string> {
  const t = document.createElement("canvas"); t.width = g.l; t.height = g.a;
  const x = t.getContext("2d")!, im = x.createImageData(g.l, g.a), p = new Uint32Array(im.data.buffer), cor = RGB.map(([r, v, b]) => ((255 << 24) | (b << 16) | (v << 8) | r) >>> 0), apagado = ((58 << 24) | (165 << 16) | (150 << 8) | 135) >>> 0;
  for (let i = 0; i < p.length; i++) { const c = g.v[i]; if (!c) continue; p[i] = (classe && c !== classe) || (antes && antes.v[i] === c) ? apagado : cor[c - 1]; }
  x.putImageData(im, 0, 0);
  return new Promise((ok, erro) => t.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : erro(new Error("imagem")))));
}
