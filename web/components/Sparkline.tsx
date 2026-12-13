/** Linha pequena, desenhada no servidor. Os números estão sempre no texto ao lado. */
import { scaleLinear } from "d3-scale";
import { curveMonotoneX, line } from "d3-shape";

import { meio } from "@/lib/periodos";
import type { Ponto, SerieCliente } from "@/lib/tipos";

export function Sparkline({ serie, largura = 132, altura = 36, classe = "", desenhar = false }: { serie: SerieCliente; largura?: number; altura?: number; classe?: string; desenhar?: boolean }) {
  const pts = serie.pontos.filter((p) => p[1] !== null);
  if (pts.length < 2) return null;
  const xs = pts.map((p) => meio(p[0], serie.freq));
  const vs = pts.map((p) => p[1] as number);
  const x = scaleLinear().domain([xs[0], xs[xs.length - 1]]).range([2, largura - 5]);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const y = scaleLinear().domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).range([altura - 4, 4]);
  // Uma casa decimal chega para um desenho deste tamanho (e encolhe as páginas com centenas de linhas)
  const d = line<Ponto>().digits(1).curve(curveMonotoneX).x((p) => x(meio(p[0], serie.freq))).y((p) => y(p[1] as number))(pts) ?? "";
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
