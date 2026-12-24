"use client";

/**
 * A evolução recente, no cartão do valor: a linha dos últimos períodos, que ocupa o espaço livre
 * do cartão (cresce quando o título ao lado é mais alto). Os números estão por cima, em texto.
 */
import { scaleLinear } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";

import { meio, periodoLongo } from "@/lib/periodos";
import type { Frequencia, Ponto } from "@/lib/tipos";

/** Quantos períodos a linha mostra, em cada frequência (também na imagem do valor). */
export const QUANTOS: Record<Frequencia, number> = { anual: 15, letivo: 15, semestral: 16, trimestral: 24, mensal: 60, semanal: 104, diaria: 365 };
const L = 600;
const A = 100;

export function LinhaDestaque({ pontos, freq }: { pontos: Ponto[]; freq: Frequencia }) {
  const pts = pontos.filter((p) => p[1] !== null).slice(-QUANTOS[freq]);
  if (pts.length < 3) return null;
  const xs = pts.map((p) => meio(p[0], freq));
  const vs = pts.map((p) => p[1] as number);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const x = scaleLinear().domain([xs[0], xs[xs.length - 1]]).range([4, L - 6]);
  const y = scaleLinear().domain(lo === hi ? [lo - 1, hi + 1] : [lo - (hi - lo) * 0.06, hi + (hi - lo) * 0.06]).range([A - 3, 4]);
  const d = line<Ponto>().digits(1).curve(curveMonotoneX).x((p) => x(meio(p[0], freq))).y((p) => y(p[1] as number))(pts) ?? "";
  const fundo = area<Ponto>().digits(1).curve(curveMonotoneX).x((p) => x(meio(p[0], freq))).y0(A).y1((p) => y(p[1] as number))(pts) ?? "";
  const ult = pts[pts.length - 1];
  return (
    <figure className="destaque-linha" aria-label={`Evolução de ${periodoLongo(pts[0][0], freq)} a ${periodoLongo(ult[0], freq)}`}>
      <div className="destaque-linha-grafico">
        <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={fundo} className="destaque-linha-area" />
          <path d={d} className="destaque-linha-traco" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="destaque-linha-ponto" style={{ left: `${(x(meio(ult[0], freq)) / L) * 100}%`, top: `${(y(ult[1] as number) / A) * 100}%` }} />
      </div>
      <figcaption>
        <span>{periodoLongo(pts[0][0], freq)}</span>
        <span>{periodoLongo(ult[0], freq)}</span>
      </figcaption>
    </figure>
  );
}
