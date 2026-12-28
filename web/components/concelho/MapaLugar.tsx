/**
 * O lugar no mapa, ampliado: os concelhos do distrito, da região ou do arquipélago, com o concelho da página em destaque. Aproxima-se
 * e arrasta-se; cada concelho leva à sua página. No continente, os concelhos à volta aparecem mais claros e, por baixo, um mapa pequeno
 * do país diz onde fica; nos Açores e na Madeira só aparece o arquipélago. Limites: CAOP (DGT), em lib/mapaConcelhos.ts.
 */
import { Localizador } from "@/components/Localizador";
import { compactar } from "@/lib/caminho";
import { FORMAS_CONCELHOS } from "@/lib/mapaConcelhos";
import { recorteDoCodigo } from "@/lib/mapaTerritorio";

import { MapaLugarVivo, type FormaLugar } from "./MapaLugarVivo";

const r1 = (v: number) => Math.round(v * 10) / 10;
type Caixa = [number, number, number, number];
const cacheCaixas = new Map<string, Caixa>();
function caixa(codigo: string, d: string): Caixa {
  let c = cacheCaixas.get(codigo);
  if (!c) {
    c = [Infinity, Infinity, -Infinity, -Infinity];
    for (const m of d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) {
      const x = Number(m[1]), y = Number(m[2]);
      c = [Math.min(c[0], x), Math.min(c[1], y), Math.max(c[2], x), Math.max(c[3], y)];
    }
    cacheCaixas.set(codigo, c);
  }
  return c;
}

export function MapaLugar({ nome, dentro, este, distrito, legenda }: {
  nome: string;
  /** Os concelhos do distrito, da região ou do arquipélago, com as páginas deles. */
  dentro: { codigo: string; nome: string; slug: string }[];
  /** O concelho da página, quando é a página de um concelho. */
  este?: string;
  /** Para o mapa pequeno do país: o distrito a destacar (null: os próprios concelhos). */
  distrito: string | null;
  legenda: string;
}) {
  const slugs = new Map(dentro.map((c) => [c.codigo, c.slug]));
  const ilhas = dentro.length > 0 && dentro.every((c) => recorteDoCodigo(c.codigo));
  const formas = FORMAS_CONCELHOS.map((f) => ({ ...f, caixa: caixa(f.codigo, f.d) }));
  const minhas = formas.filter((f) => slugs.has(f.codigo));
  if (!minhas.length) return null;
  let [x0, y0, x1, y1] = minhas.reduce<Caixa>((a, f) => [Math.min(a[0], f.caixa[0]), Math.min(a[1], f.caixa[1]), Math.max(a[2], f.caixa[2]), Math.max(a[3], f.caixa[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  const fx = (x1 - x0) * 0.06, fy = (y1 - y0) * 0.08;
  x0 -= fx; y0 -= fy; x1 += fx; y1 += fy;
  let w = x1 - x0, h = y1 - y0;
  if (w / h > 1.9) { const n = w / 1.9; y0 -= (n - h) / 2; h = n; }
  if (h / w > 1.25) { const n = h / 1.25; x0 -= (n - w) / 2; w = n; }
  // Os vizinhos que chegam à margem do quadro, e não só à área do desenho: sem eles via-se um retângulo dentro do cartão
  const mx = w * 0.2, my = h * 0.2;
  const desenho: FormaLugar[] = [
    ...(ilhas ? [] : formas.filter((g) => !slugs.has(g.codigo) && !recorteDoCodigo(g.codigo) && g.caixa[2] > x0 - mx && g.caixa[0] < x0 + w + mx && g.caixa[3] > y0 - my && g.caixa[1] < y0 + h + my)
      .map((g) => ({ codigo: g.codigo, nome: g.nome, d: compactar(g.d), fora: true }))),
    ...minhas.map((g) => ({ codigo: g.codigo, nome: g.nome, d: compactar(g.d), slug: slugs.get(g.codigo), este: g.codigo === este || undefined, c: [r1((g.caixa[0] + g.caixa[2]) / 2), r1((g.caixa[1] + g.caixa[3]) / 2), r1(Math.min(g.caixa[2] - g.caixa[0], g.caixa[3] - g.caixa[1]) / 2)] as [number, number, number] })),
  ];
  const eu = minhas.find((f) => f.codigo === este);
  const pequeno = !!eu && Math.max(eu.caixa[2] - eu.caixa[0], eu.caixa[3] - eu.caixa[1]) < w * 0.14;
  return (
    <figure className="mapa-distrito" data-partilha-fora="">
      <div className="mapa-distrito-quadro">
        <MapaLugarVivo formas={desenho} vista={[x0, y0, w, h].map(r1) as unknown as [number, number, number, number]} nome={nome} alfinete={pequeno} todos={!este} />
      </div>
      <figcaption>
        {!ilhas && <span className="mapa-distrito-pais"><Localizador distrito={distrito ?? ""} concelho={distrito ? undefined : minhas.map((m) => m.d).join("")} nome={nome} /></span>}
        <span>{legenda}</span>
      </figcaption>
    </figure>
  );
}
