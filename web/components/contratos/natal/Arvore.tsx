"use client";

/** A árvore: cada enfeite é um contrato, com a área proporcional ao valor e a forma do tipo de despesa. */
import { useMemo } from "react";

import type { ContratoNatal } from "@/lib/natalTipos";
import { useLargura } from "@/lib/useLargura";

import { Forma } from "./Enfeite";

/** Cada andar: topo, base, meia largura em cima e em baixo, em partes da altura e da largura. */
const ANDARES = [[0.075, 0.33, 0, 0.2], [0.25, 0.54, 0.09, 0.31], [0.44, 0.74, 0.17, 0.41], [0.63, 0.91, 0.26, 0.5]] as const;
const meia = (y: number) => Math.max(0, ...ANDARES.map(([t, b, u, w]) => (y >= t && y <= b ? u + (w - u) * ((y - t) / (b - t)) : 0)));
/** Pontos bem espalhados (sequência de Kronecker), sempre os mesmos. */
const CANDIDATOS = Array.from({ length: 1500 }, (_, i) => [(0.5 + i * 0.7548776662466927) % 1, 0.1 + ((0.5 + i * 0.5698402909980532) % 1) * 0.8] as const).filter(([x, y]) => Math.abs(x - 0.5) < meia(y));

export interface Posto { i: number; x: number; y: number; r: number }
/** Pendura do maior para o mais pequeno, cada um no primeiro ponto livre; se não couberem todos, encolhe-os a todos por igual. */
export function pendurar(valores: number[], L: number, A: number): Posto[] {
  const max = Math.max(...valores, 1), maior = L * (valores.length < 6 ? 0.1 : 0.125);
  for (let s = 1; ; s *= 0.92) {
    const fora: Posto[] = [];
    let cabe = true;
    for (const [i, v] of valores.entries()) {
      const r = Math.max(4.2, maior * s * Math.sqrt(v / max));
      const p = CANDIDATOS.find(([x, y]) => (meia(y) - Math.abs(x - 0.5)) * L > r * 0.72 && fora.every((o) => (o.x - x * L) ** 2 + (o.y - y * A) ** 2 > (o.r + r + 1.6) ** 2));
      if (!p) { cabe = false; if (s > 0.3) break; continue; }
      fora.push({ i, x: p[0] * L, y: p[1] * A, r });
    }
    if (cabe || s <= 0.3) return fora;
  }
}
const andar = ([t, b, u, w]: (typeof ANDARES)[number], L: number, A: number) => {
  const c = L / 2, m = u + (w - u) * 0.44, y = t + (b - t) * 0.55;
  return `M${c - u * L} ${t * A}Q${c - m * L} ${y * A} ${c - w * L} ${b * A}Q${c} ${(b + 0.055) * A} ${c + w * L} ${b * A}Q${c + m * L} ${y * A} ${c + u * L} ${t * A}Z`;
};

export function Arvore({ espera, contratos, cat, eleito, aoEscolher, dica, rotulo }: { espera: boolean; contratos: ContratoNatal[]; cat: number | null; eleito: string | null; aoEscolher: (id: string) => void; dica: (c: ContratoNatal) => string; rotulo: string }) {
  const [caixa, W] = useLargura<HTMLDivElement>(430), L = Math.min(W, 470), A = Math.round(L * 1.06), dx = (W - L) / 2;
  const postos = useMemo(() => pendurar(contratos.map((c) => c[4]), L, A), [contratos, L, A]);
  const luzinhas = useMemo(() => ANDARES.flatMap(([, b, , w], a) => Array.from({ length: 5 + a * 3 }, (_, i) => { const t = (i + 0.5) / (5 + a * 3), x = 0.5 - w + 2 * w * t; return [x * L, (b + 0.0275 * 4 * t * (1 - t)) * A, (i * 7 + a * 3) % 5] as const; })), [L, A]);
  return (
    <div ref={caixa} className="nat-arvore">
      <svg data-denso width={W} height={A} viewBox={`${-dx} 0 ${W} ${A}`} role="group" aria-label={rotulo}>
        <ellipse className="nat-neve" cx={L / 2} cy={A * 0.975} rx={L * 0.46} ry={A * 0.022} />
        <rect className="nat-tronco" x={L * 0.462} y={A * 0.9} width={L * 0.076} height={A * 0.075} rx={3} />
        {[...ANDARES].reverse().map((a, i) => <path key={i} className={`nat-andar nat-andar-${i}`} d={andar(a, L, A)} />)}
        {luzinhas.map(([x, y, k], i) => <circle key={i} className="nat-luzinha" cx={x} cy={y} r={1.9} style={{ animationDelay: `${k * 0.55}s` }} />)}
        <path className={contratos.length ? "nat-estrela" : "nat-estrela apagada"} d="M0-1.06.28-.36 1.02-.33.45.14.64.86 0 .45-.64.86-.45.14-1.02-.33-.28-.36Z" transform={`translate(${L / 2} ${A * 0.052}) scale(${L * 0.045})`} />
        {postos.map((p, i) => {
          const c = contratos[p.i], fora = cat !== null && c[3] !== cat;
          return (
            <g key={`${c[0]}-${c[2]}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.r.toFixed(2)})`} className={`nat-enfeite${fora ? " fora" : ""}${c[0] === eleito ? " eleito" : ""}`} onClick={() => aoEscolher(c[0])} data-dica={dica(c)}>
              <g style={{ animationDelay: `${Math.min(i * 14, 700)}ms` }}><circle r={1.12} fill="transparent" /><Forma c={c[3]} />{c[0] === eleito && <circle className="nat-aro" r={1.22} />}</g>
            </g>
          );
        })}
        {!contratos.length && !espera && <text className="nat-vazia" x={L / 2} y={A * 0.8} textAnchor="middle"><tspan x={L / 2}>Sem contratos de Natal</tspan><tspan x={L / 2} dy="1.35em">no Portal BASE</tspan></text>}
      </svg>
    </div>
  );
}
