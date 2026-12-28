"use client";

/**
 * Os últimos dias de um concelho: cada coluna é um dia, da mínima à máxima, com as cores da temperatura, e por baixo uma gota
 * do tamanho da chuva que caiu.
 */
import { useId, useState } from "react";

import { corTemp } from "@/lib/ceus";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";
import "./clima.css";

const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const data = (d: string) => new Date(`${d}T12:00:00Z`);
const g = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 }).replace("-", "−")}°`;

export function Meteograma({ dias, nome }: { dias: { data: string; min: number | null; max: number | null; mm: number | null }[]; nome: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [caixa, L] = useLargura<HTMLDivElement>(900);
  const [k, setK] = useState(dias.length - 1);
  const temps = dias.flatMap((d) => [d.min, d.max].filter((v): v is number => v !== null));
  const [t0, t1] = [Math.floor(Math.min(...temps) / 5) * 5, Math.ceil(Math.max(...temps) / 5) * 5];
  const [A, T, E] = [L < 560 ? 200 : 230, 12, 34];
  const y = (v: number) => T + ((t1 - v) / Math.max(t1 - t0, 1)) * (A - T);
  const passo = (L - E) / dias.length;
  const larg = Math.min(passo * 0.62, 22);
  const maxMm = Math.max(...dias.map((d) => d.mm ?? 0), 10);
  const rMax = Math.min(passo * 0.48, 19);
  const H = A + 26 + rMax * 2 + 26;
  const cy = A + 22 + rMax;
  const marcas = Array.from({ length: Math.round((t1 - t0) / 5) + 1 }, (_, i) => t0 + i * 5);
  const d = dias[k];
  const paragens = Array.from({ length: 13 }, (_, i) => t1 - ((t1 - t0) * i) / 12);
  const mover = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(dias.length - 1, Math.floor((e.clientX - r.left - E) / passo)))); };
  const cadaRotulo = Math.max(1, Math.ceil(64 / passo));
  return (
    <div className="mg" ref={caixa}>
      <p className="mc-quadro" aria-live="polite">
        <b>{DIA.format(data(d.data)).replace(/^./, (c) => c.toUpperCase())}</b>
        <span>{d.min !== null && d.max !== null ? `de ${g(d.min)} a ${g(d.max)}` : "sem temperatura"}{d.mm !== null && `, ${d.mm < 0.1 ? "sem chuva" : `${d.mm.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} mm de chuva`}`}</span>
      </p>
      <svg width={L} height={H} viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`Temperatura e chuva dos últimos ${dias.length} dias, ${nome}. Mínima ${g(Math.min(...temps))}, máxima ${g(Math.max(...temps))}.`} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setK(dias.length - 1)}>
        <defs><linearGradient id={`t${id}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y(t1)} y2={y(t0)}>{paragens.map((t, i) => <stop key={t} offset={`${(i / 12) * 100}%`} stopColor={corTemp(t)} />)}</linearGradient></defs>
        {marcas.map((m) => <g key={m}><line x1={E - 4} x2={L} y1={y(m)} y2={y(m)} className={m === 0 ? "mg-zero" : "mg-grelha"} /><text x={E - 8} y={y(m) + 4} textAnchor="end">{g(m)}</text></g>)}
        <rect x={E + k * passo} y={0} width={passo} height={H - 20} rx={6} className="mg-foco" />
        {dias.map((x, i) => {
          const cx = E + (i + 0.5) * passo;
          return (
            <g key={x.data}>
              {x.min !== null && x.max !== null && <rect x={cx - larg / 2} width={larg} y={y(x.max)} height={Math.max(y(x.min) - y(x.max), larg)} rx={larg / 2} fill={`url(#t${id})`} />}
              {x.mm !== null && x.mm >= 0.1 && <circle cx={cx} cy={cy} r={Math.max(Math.sqrt(x.mm / maxMm) * rMax, 1.5)} className="mg-chuva" />}
              {(dias.length - 1 - i) % cadaRotulo === 0 && <text x={Math.min(cx, L - 18)} y={H - 4} textAnchor="middle" className={i === k ? "mg-hoje" : undefined}>{`${Number(x.data.slice(8))}/${Number(x.data.slice(5, 7))}`}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
