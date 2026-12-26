"use client";

/**
 * A dívida e o limite da lei: um manómetro com a parte do limite que está usada e, ao lado, a linha da dívida e a do limite,
 * ano a ano. O que fica acima do limite pinta-se de outra cor.
 */
import { curveMonotoneX, line } from "d3-shape";
import { useRef, useState } from "react";

import { indicePonteiro } from "@/components/GraficosPeriodo";
import { euros, percentagem } from "@/lib/euros";

import "./graficos.css";

export interface AnoDivida { ano: number; total: number; relevante: number; limite: number }

export function DividaLimite({ anos }: { anos: AnoDivida[] }) {
  const [k, setK] = useState(anos.length - 1);
  const area = useRef<HTMLDivElement>(null);
  const d = anos[k];
  const usado = d.limite > 0 ? (d.relevante / d.limite) * 100 : 0;
  // O manómetro vai de 0 a 200 % do limite: a meio está o limite
  const fim = Math.min(usado, 200) / 200;
  const [cx, cy, r] = [110, 108, 88];
  const ponto = (f: number, raio = r) => { const a = Math.PI * (1 - f); return [cx + raio * Math.cos(a), cy - raio * Math.sin(a)]; };
  const arco = (de: number, ate: number) => { const [x0, y0] = ponto(de); const [x1, y1] = ponto(ate); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };
  const [ax, ay] = ponto(fim, r - 24);
  const [H, L] = [200, 1000];
  const max = Math.max(...anos.flatMap((a) => [a.total, a.limite])) * 1.06;
  const n = anos.length;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * L : L / 2);
  const y = (v: number) => H - (v / max) * H;
  const linha = (f: (a: AnoDivida) => number) => line<AnoDivida>().digits(1).curve(curveMonotoneX).x((_, i) => x(i)).y((a) => y(f(a)))(anos) ?? "";
  const mudar = (e: React.PointerEvent) => { const i = indicePonteiro(e, area.current, n); if (i !== null) setK(i); };
  return (
    <div className="dl">
      <div className="dl-medidor">
        <svg viewBox="0 -12 220 146" role="img" aria-label={`Em ${d.ano}, a dívida correspondia a ${percentagem(usado)} do limite legal`}>
          <path d={arco(0, 0.5)} className="dl-arco" /><path d={arco(0.5, 1)} className="dl-arco dl-acima" />
          {fim > 0.004 && <path d={arco(0, Math.min(fim, 0.5))} className="dl-usado" />}
          {fim > 0.5 && <path d={arco(0.5, fim)} className="dl-passou" />}
          <line x1={ponto(0.5, r - 16)[0]} y1={ponto(0.5, r - 16)[1]} x2={ponto(0.5, r + 12)[0]} y2={ponto(0.5, r + 12)[1]} className="dl-marca" />
          <line x1={cx} y1={cy} x2={ax} y2={ay} className="dl-ponteiro" /><circle cx={cx} cy={cy} r={6} className="dl-eixo" />
          <text x={cx} y={-1} textAnchor="middle">limite</text><text x={cx - r} y={128} textAnchor="middle">0</text><text x={cx + r} y={128} textAnchor="middle">2 ×</text>
        </svg>
        <p aria-live="polite"><b>{percentagem(usado)}</b><span>do limite legal, no fim de {d.ano}</span></p>
      </div>
      <div className="dl-linhas">
        <p className="mc-quadro"><b>Fim de {d.ano}</b><span>Dívida total {euros(d.total)}. Dívida que conta para o limite {euros(d.relevante)}. Limite {euros(d.limite)}.</span></p>
        <div
          ref={area}
          className="dl-area"
          role="slider"
          tabIndex={0}
          aria-label="Dívida total e limite da lei no fim de cada ano. Use as setas para mudar de ano."
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={k}
          aria-valuetext={`${d.ano}: dívida total ${euros(d.total)}, limite ${euros(d.limite)}`}
          onPointerMove={mudar}
          onPointerDown={mudar}
          onKeyDown={(e) => { const p = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (p) { e.preventDefault(); setK((i) => Math.max(0, Math.min(n - 1, i + p))); } }}
        >
          <svg viewBox={`0 0 ${L} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <path d={`${linha((a) => a.total)}L${L} ${H}L0 ${H}z`} className="dl-fundo" />
            <path d={linha((a) => a.total)} className="dl-divida" vectorEffect="non-scaling-stroke" />
            <path d={linha((a) => a.limite)} className="dl-limite" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="ge-cursor" style={{ left: `${(n > 1 ? k / (n - 1) : 0.5) * 100}%` }} />
          <span className="dl-etiqueta" style={{ top: `${(y(anos[n - 1].limite) / H) * 100}%` }}>Limite</span>
          <span className="dl-etiqueta dl-et-divida" style={{ top: `${(y(anos[n - 1].total) / H) * 100}%` }} data-perto={Math.abs(y(anos[n - 1].limite) - y(anos[n - 1].total)) < 22 || undefined}>Dívida total</span>
        </div>
        <p className="gp-eixo-pontas" aria-hidden="true"><span>{anos[0].ano}</span><span>{anos[n - 1].ano}</span></p>
      </div>
    </div>
  );
}
