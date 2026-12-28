"use client";

/**
 * A cordilheira dos preços: uma linha de montanhas por ano, com o que custaram os ajustes diretos escolhidos pelo valor, de
 * mil em mil euros. O pico encostado à direita é o limite da lei: 75 mil euros até 2017, 20 mil de 2018 a setembro de 2026 e
 * outra vez 75 mil desde outubro de 2026. Cada linha mostra percentagens dos contratos desse ano, para se compararem.
 */
import { useMemo, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { percentagem } from "@/lib/euros";
import type { Tipo } from "@/lib/lupaTipos";

export interface Serra { rotulo: string; bens: number[]; obras: number[]; limite: Record<Tipo, number>; nota?: string }
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const PASSO: Record<Tipo, number> = { bens: 1000, obras: 2000 };

export function Cordilheira({ serras }: { serras: Serra[] }) {
  const [tipo, setTipo] = useState<Tipo>("bens");
  const [foco, setFoco] = useState<{ i: number; k: number } | null>(null);
  const [L, X0, X1, PASSO_Y, ALTO] = [1000, 78, 980, 46, 112];
  const passo = PASSO[tipo];
  const linhas = useMemo(() => serras.map((s) => { const v = s[tipo]; const t = v.reduce((a, b) => a + b, 0); return { s, v, t, p: v.map((x) => (t ? (x / t) * 100 : 0)) }; }), [serras, tipo]);
  const bins = 80;
  const max = Math.max(...linhas.flatMap((l) => l.p), 1);
  const x = (k: number) => X0 + (k / bins) * (X1 - X0);
  const y = (i: number) => ALTO + i * PASSO_Y;
  const H = y(linhas.length - 1) + 30;
  const h = (p: number) => (p / max) * (ALTO - 14);
  const caminho = (i: number, fechar: boolean) => {
    const b = y(i);
    const pts = linhas[i].p.map((p, k) => `L${Math.round(x(k) * 10) / 10} ${Math.round((b - h(p)) * 10) / 10}H${Math.round(x(k + 1) * 10) / 10}`).join("");
    return `M${X0} ${b}${pts}L${X1} ${b}${fechar ? "z" : ""}`;
  };
  const f = foco ? { l: linhas[foco.i], k: foco.k } : null;
  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const [px, py] = [((e.clientX - r.left) / r.width) * L, ((e.clientY - r.top) / r.height) * H];
    const k = Math.floor(((px - X0) / (X1 - X0)) * bins);
    const i = Math.max(0, Math.min(linhas.length - 1, Math.ceil((py - ALTO) / PASSO_Y - 0.15)));
    setFoco(k >= 0 && k < bins ? { i, k } : null);
  };
  const marcas = tipo === "bens" ? [0, 20, 40, 60, 75] : [0, 30, 60, 90, 120, 150];
  return (
    <div className="cd">
      <div className="cd-topo">
        <Seletor legenda="Contratos" valor={tipo} opcoes={[{ valor: "bens", rotulo: "Bens e serviços" }, { valor: "obras", rotulo: "Obras" }]} onMudar={(v) => { setTipo(v as Tipo); setFoco(null); }} />
        <p className="mc-quadro" aria-live="polite">
          {f ? <><b>{f.l.s.rotulo}</b><span>{n(f.l.v[f.k])} contratos entre {n(f.k * passo)} € e {n((f.k + 1) * passo)} €, {percentagem(f.l.p[f.k])} dos {n(f.l.t)}</span></>
            : <span>Cada linha é um ano. A altura indica o número de contratos com esse preço. A linha vermelha é o limite legal.</span>}
        </p>
      </div>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`Preços dos ajustes diretos por ano. ${linhas.map((l) => `${l.s.rotulo}: ${percentagem(l.p[Math.min(l.s.limite[tipo] / passo - 1, bins - 1)])} no degrau antes do limite de ${n(l.s.limite[tipo])} euros`).join("; ")}.`} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setFoco(null)}>
        {marcas.map((m) => <line key={m} x1={x((m * 1000) / passo)} x2={x((m * 1000) / passo)} y1={20} y2={y(linhas.length - 1)} className="cd-marca" />)}
        {linhas.map((l, i) => {
          return (
            <g key={l.s.rotulo + (l.s.nota ?? "")} className={`cd-serra${f && foco!.i === i ? " ativa" : ""}`}>
              <path d={caminho(i, true)} className="cd-corpo" />
              <path d={caminho(i, false)} className="cd-crista" />
              {f && foco!.i === i && <rect x={x(foco!.k)} width={(X1 - X0) / bins} y={y(i) - h(l.p[foco!.k])} height={h(l.p[foco!.k])} className="cd-foco" />}
              <text x={X0 - 10} y={y(i) - 2} textAnchor="end" className="cd-ano">{l.s.rotulo}</text>
              {l.s.nota && <text x={X0 - 10} y={y(i) + 11} textAnchor="end" className="cd-nota">{l.s.nota}</text>}
            </g>
          );
        })}
        {linhas.map((l, i) => { const lim = x(l.s.limite[tipo] / passo); return <line key={l.s.rotulo + (l.s.nota ?? "")} x1={lim} x2={lim} y1={y(i) - PASSO_Y + 6} y2={y(i)} className="cd-limite" />; })}
        {marcas.map((m) => <text key={m} x={x((m * 1000) / passo)} y={H - 6} textAnchor="middle" className="cd-eixo">{m === 0 ? "0 €" : `${m} mil €`}</text>)}
      </svg>
    </div>
  );
}
