"use client";

/** Cada votação é um quadrado, no dia em que se votou: para cima as aprovadas, para baixo as rejeitadas. */
import { useState } from "react";

import { useLargura } from "@/lib/useLargura";

const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const MES = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", month: "short", year: "2-digit" });
const data = (d: string) => new Date(`${d}T12:00:00Z`);

export function DiasPlenario({ dias }: { dias: { data: string; a: number; r: number }[] }) {
  const [caixa, L] = useLargura<HTMLDivElement>(1100);
  const [k, setK] = useState(dias.length - 1);
  const cols = L > 700 ? 3 : 2;
  const passo = L / dias.length;
  const q = Math.min((passo - 2) / cols, 7);
  const linhas = (n: number) => Math.ceil(n / cols);
  const [ma, mr] = [Math.max(...dias.map((d) => linhas(d.a))), Math.max(...dias.map((d) => linhas(d.r)))];
  // Num ecrã estreito os quadrados ficavam do tamanho de um grão: passam a barras
  const barras = q < 2.6, u = 170 / Math.max(1, Math.max(...dias.map((d) => d.a)) + Math.max(...dias.map((d) => d.r)));
  const y0 = (barras ? Math.max(...dias.map((d) => d.a)) * u : ma * q) + 6, H = y0 + (barras ? Math.max(...dias.map((d) => d.r)) * u : mr * q) + 26;
  const d = dias[k];
  const mover = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(dias.length - 1, Math.floor((e.clientX - r.left) / passo)))); };
  const meses = dias.map((x, i) => (i === 0 || x.data.slice(0, 7) !== dias[i - 1].data.slice(0, 7) ? i : -1)).filter((i) => i >= 0);
  const comRotulo = new Set(meses.reduce<number[]>((v, i) => (v.length && (i - v[v.length - 1]) * passo < 46 ? v : [...v, i]), []));
  return (
    <div className="dp2" ref={caixa}>
      <p className="mc-quadro" aria-live="polite"><b>{DIA.format(data(d.data)).replace(/^./, (c) => c.toUpperCase())}</b><span>{d.a} {d.a === 1 ? "aprovada" : "aprovadas"} e {d.r} {d.r === 1 ? "rejeitada" : "rejeitadas"}</span></p>
      <svg width={L} height={H} viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`Votações em cada um dos ${dias.length} dias de votação da legislatura`} onPointerMove={mover} onPointerDown={mover}>
        <rect x={k * passo} width={passo} y={0} height={H - 18} rx={4} className="mg-foco" />
        {dias.map((x, i) => (
          barras ? (
          <g key={x.data}>
            <rect className="dp2-a" x={i * passo + 0.5} width={Math.max(1.5, passo - 1)} y={y0 - 2 - x.a * u} height={x.a * u} rx={1} />
            <rect className="dp2-r" x={i * passo + 0.5} width={Math.max(1.5, passo - 1)} y={y0 + 2} height={x.r * u} rx={1} />
          </g>
          ) : (
          <g key={x.data}>
            <path className="dp2-a" d={Array.from({ length: x.a }, (_, j) => `M${(i * passo + (passo - cols * q) / 2 + (j % cols) * q).toFixed(1)} ${(y0 - 3 - (Math.floor(j / cols) + 1) * q).toFixed(1)}h${(q - 1).toFixed(1)}v${(q - 1).toFixed(1)}h-${(q - 1).toFixed(1)}z`).join("")} />
            <path className="dp2-r" d={Array.from({ length: x.r }, (_, j) => `M${(i * passo + (passo - cols * q) / 2 + (j % cols) * q).toFixed(1)} ${(y0 + 3 + Math.floor(j / cols) * q).toFixed(1)}h${(q - 1).toFixed(1)}v${(q - 1).toFixed(1)}h-${(q - 1).toFixed(1)}z`).join("")} />
          </g>
          )
        ))}
        {meses.map((i) => comRotulo.has(i) && i * passo < L - 30 && <text key={i} x={Math.min(i * passo + 2, L - 34)} y={H - 4}>{MES.format(data(dias[i].data)).replace(/\.| de /g, " ").replace(/\s+/g, " ").trim()}</text>)}
      </svg>
      <p className="mc-legenda"><i className="dp2-ca" /><span>Aprovada</span><i className="dp2-cr" /><span>Rejeitada</span></p>
    </div>
  );
}
