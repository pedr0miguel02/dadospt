/**
 * O concelho no seu distrito (ou região autónoma), ampliado: os concelhos do distrito com as fronteiras, o
 * concelho em destaque com um alfinete e o nome, os concelhos à volta mais claros e, por baixo, o distrito no
 * mapa do país (fora do mapa, para não tapar nenhum concelho). Cada concelho do distrito leva à sua página. Limites: CAOP (DGT), em lib/mapaConcelhos.ts.
 */
import { Localizador } from "@/components/Localizador";
import { compactar } from "@/lib/caminho";
import { FORMAS_CONCELHOS } from "@/lib/mapaConcelhos";

/** Arredonda a duas casas (as coordenadas do mapa têm uma; mais não se vê). */
const r2 = (v: number) => Math.round(v * 100) / 100;

type Caixa = [number, number, number, number];

/** A altura máxima do mapa (a mesma de .mapa-distrito-quadro > svg): num distrito alto, o mapa estreita em vez de mostrar o que fica fora. */
const ALTURA_MAXIMA = 480;

function caixa(d: string): Caixa {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const m of d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

export function MapaDistrito({ codigo, nome, distrito, nomeDistrito, doDistrito }: {
  codigo: string;
  nome: string;
  distrito: string;
  nomeDistrito: string;
  /** Os concelhos do mesmo distrito (com o próprio), para as ligações. */
  doDistrito: { codigo: string; nome: string; slug: string }[];
}) {
  const slugs = new Map(doDistrito.map((c) => [c.codigo, c.slug]));
  const formas = FORMAS_CONCELHOS.map((f) => ({ ...f, caixa: caixa(f.d) }));
  const dentro = formas.filter((f) => slugs.has(f.codigo));
  const eu = formas.find((f) => f.codigo === codigo);
  if (!eu || dentro.length === 0) return null;
  let [x0, y0, x1, y1] = dentro.reduce<Caixa>((a, f) => [Math.min(a[0], f.caixa[0]), Math.min(a[1], f.caixa[1]), Math.max(a[2], f.caixa[2]), Math.max(a[3], f.caixa[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  // Folga e proporção: o quadro segue a forma do distrito (sem faixas vazias em cima e em baixo), até 2,4 de largo por 1 de alto
  const fx = (x1 - x0) * 0.05;
  const fy = (y1 - y0) * 0.08;
  x0 -= fx; y0 -= fy; x1 += fx; y1 += fy;
  let w = x1 - x0;
  let h = y1 - y0;
  if (w / h > 2.4) { const nh = w / 2.4; y0 -= (nh - h) / 2; h = nh; }
  if (h / w > 1.4) { const nw = h / 1.4; x0 -= (nw - w) / 2; w = nw; }
  const fora = formas.filter((g) => !slugs.has(g.codigo) && g.caixa[2] > x0 && g.caixa[0] < x0 + w && g.caixa[3] > y0 && g.caixa[1] < y0 + h);
  const [ex0, ey0, ex1, ey1] = eu.caixa;
  const cx = (ex0 + ex1) / 2;
  const cy = (ey0 + ey1) / 2;
  const u = w / 100; // 1 % da largura, para os tamanhos não dependerem da escala do distrito
  const pequeno = Math.max(ex1 - ex0, ey1 - ey0) < w * 0.16;
  const rotuloY = cy - (pequeno ? 4.2 * u : 0);
  const ancora = cx < x0 + w * 0.22 ? "start" : cx > x0 + w * 0.78 ? "end" : "middle";
  return (
    <figure className="mapa-distrito">
      <div className="mapa-distrito-quadro">
        <svg viewBox={[x0, y0, w, h].map(r2).join(" ")} style={{ maxWidth: `${Math.round((ALTURA_MAXIMA * w) / h)}px` }} role="group" aria-label={`${nome} no mapa ${nomeDistrito.startsWith("Região") ? "da" : "do distrito de"} ${nomeDistrito}`}>
          {fora.map((g) => <path key={g.codigo} className="md-fora" d={compactar(g.d)} fillRule="evenodd" />)}
          {dentro.map((g) => g.codigo === codigo ? null : (
            <a key={g.codigo} href={`/concelhos/${slugs.get(g.codigo)}`} className="md-ligacao" aria-label={g.nome}>
              <title>{g.nome}</title>
              <path className="md-concelho" d={compactar(g.d)} fillRule="evenodd" />
            </a>
          ))}
          <path className="md-este" d={compactar(eu.d)} fillRule="evenodd" />
          {pequeno && (
            <g className="md-alfinete" transform={`translate(${r2(cx)} ${r2(cy)})`}>
              <circle className="md-alfinete-halo" r={r2(2.6 * u)} />
              <circle className="md-alfinete-ponto" r={r2(1.1 * u)} strokeWidth={r2(0.45 * u)} />
            </g>
          )}
          <text className="md-nome" x={r2(cx)} y={r2(rotuloY)} textAnchor={ancora} fontSize={r2(4.4 * u)} strokeWidth={r2(1.1 * u)} dy={pequeno ? 0 : "0.35em"}>{nome}</text>
        </svg>
      </div>
      <figcaption>
        <span className="mapa-distrito-pais"><Localizador distrito={distrito} nome={nomeDistrito} /></span>
        <span>{nomeDistrito.startsWith("Região") ? nomeDistrito : `Distrito de ${nomeDistrito}`}: {doDistrito.length} concelhos. Escolha outro no mapa.</span>
      </figcaption>
    </figure>
  );
}
