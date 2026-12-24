/** Linha pequena, desenhada no servidor. Os números estão sempre no texto ao lado. */
import { scaleLinear } from "d3-scale";
import { curveLinear, curveMonotoneX, line } from "d3-shape";

import { meio } from "@/lib/periodos";
import type { Ponto, SerieCliente } from "@/lib/tipos";

/**
 * Numa linha deste tamanho não se distinguem mais pontos do que um a cada dois píxeis: nas séries longas (as
 * diárias e semanais de dez anos), fica em cada intervalo o valor mais baixo e o mais alto, pela ordem em que
 * aparecem, e o primeiro e o último da série. O desenho é o mesmo e a página fica muito mais leve.
 */
function simplificar(pts: Ponto[], intervalos: number): Ponto[] {
  if (pts.length <= intervalos * 2) return pts;
  const fora: Ponto[] = [pts[0]];
  const passo = pts.length / intervalos;
  for (let k = 0; k < intervalos; k++) {
    const ini = Math.floor(k * passo);
    const fim = Math.min(pts.length, Math.floor((k + 1) * passo));
    if (fim <= ini) continue;
    let iMin = ini;
    let iMax = ini;
    for (let i = ini + 1; i < fim; i++) {
      if ((pts[i][1] as number) < (pts[iMin][1] as number)) iMin = i;
      if ((pts[i][1] as number) > (pts[iMax][1] as number)) iMax = i;
    }
    for (const i of iMin <= iMax ? [iMin, iMax] : [iMax, iMin]) if (pts[i] !== fora[fora.length - 1]) fora.push(pts[i]);
  }
  if (fora[fora.length - 1] !== pts[pts.length - 1]) fora.push(pts[pts.length - 1]);
  return fora;
}

export function Sparkline({ serie, largura = 132, altura = 36, classe = "", desenhar = false }: { serie: SerieCliente; largura?: number; altura?: number; classe?: string; desenhar?: boolean }) {
  const pts = simplificar(serie.pontos.filter((p) => p[1] !== null), Math.ceil(largura / 2));
  if (pts.length < 2) return null;
  const xs = pts.map((p) => meio(p[0], serie.freq));
  const vs = pts.map((p) => p[1] as number);
  const x = scaleLinear().domain([xs[0], xs[xs.length - 1]]).range([2, largura - 5]);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const y = scaleLinear().domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).range([altura - 4, 4]);
  // Uma casa decimal chega para um desenho deste tamanho (e encolhe as páginas com centenas de linhas)
  // Com um ponto a cada 4 píxeis ou menos, a curva e os segmentos retos dão o mesmo desenho, e os segmentos
  // ocupam um terço (duas coordenadas por ponto em vez de seis)
  const d = line<Ponto>().digits(1).curve(pts.length > largura / 4 ? curveLinear : curveMonotoneX).x((p) => x(meio(p[0], serie.freq))).y((p) => y(p[1] as number))(pts) ?? "";
  const zero = lo < 0 && hi > 0 ? y(0) : null;
  const ult = pts[pts.length - 1];
  return (
    <svg className={`sparkline ${classe}`} width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`} aria-hidden="true">
      {zero !== null && <line x1={0} x2={largura} y1={zero} y2={zero} className="sparkline-zero" />}
      <path d={d} className="sparkline-linha" pathLength={desenhar ? 1 : undefined} />
      <circle cx={Math.round(x(meio(ult[0], serie.freq)) * 10) / 10} cy={Math.round(y(ult[1] as number) * 10) / 10} r={3} className="sparkline-ponto" />
    </svg>
  );
}
