"use client";

/**
 * Evolução ao longo das eleições: uma linha por força política (percentagem dos votos), com a
 * eleição escolhida marcada. Ao passar o rato ou tocar, o quadro mostra os valores dessa eleição.
 */
import { useLayoutEffect, useRef, useState } from "react";

import { numero } from "@/lib/formato";
import { Simbolos } from "./Pecas";

export interface SerieEvolucao {
  id: string;
  nome: string;
  cor: string;
  /** Um valor por eleição (null quando a força não concorreu). */
  valores: (number | null)[];
}

const MARGENS = { e: 34, d: 12, c: 14, b: 30 };

export function Evolucao({ rotulos, series, marcado, onMarcar, unidade = "%", titulo, casas = 1, compacto = false, realce }: {
  rotulos: string[];
  series: SerieEvolucao[];
  marcado: number;
  onMarcar?: (i: number) => void;
  unidade?: string;
  titulo: string;
  casas?: number;
  /** Pequeno, sem o quadro ao lado: o valor da eleição marcada aparece no gráfico. */
  compacto?: boolean;
  /** Uma série em destaque (as outras ficam esbatidas). */
  realce?: string | null;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  // O desenho tem a largura real do espaço (o texto fica sempre do mesmo tamanho)
  const [L, setL] = useState(720);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setL(Math.max(280, Math.round(el.clientWidth)));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // No pequeno, o último valor escreve-se à direita da linha, onde ela já não passa
  const M = { ...MARGENS, d: compacto ? 54 : MARGENS.d };
  const A = compacto ? 196 : L < 520 ? 220 : 280;
  const n = rotulos.length;
  const max = Math.max(compacto ? 1 : 10, ...series.flatMap((s) => s.valores.filter((v): v is number => v !== null)));
  const passoY = compacto ? ([0.5, 1, 2, 5, 10, 20, 25].find((p) => max / p <= 4) ?? 25) : 10;
  const topo = Math.ceil(max / passoY) * passoY;
  const x = (i: number) => M.e + (n === 1 ? 0 : ((L - M.e - M.d) * i) / (n - 1));
  const y = (v: number) => M.c + (A - M.c - M.b) * (1 - v / topo);
  const marcas = Array.from({ length: Math.round(topo / passoY) + 1 }, (_, k) => k * passoY)
    .filter((v) => compacto || topo <= 60 || v % 20 === 0);
  const i = hover ?? marcado;
  // Largura de cada rótulo do eixo (os que não cabem saltam-se)
  const larg = Math.max(44, Math.max(...rotulos.map((r) => r.length)) * 6.4 + 12);

  // Do marcado para fora e do último para o primeiro: fica cada rótulo que não toque nos que já ficaram
  const comRotulo = new Set<number>([marcado]);
  const espaco = (k: number): [number, number] => { const w = rotulos[k].length * 6.4 + 8; return k === n - 1 ? [x(k) - w, x(k)] : k === 0 ? [x(k), x(k) + w] : [x(k) - w / 2, x(k) + w / 2]; };
  const passo = Math.max(1, Math.ceil((n * larg) / (L - M.e)));
  for (let k = n - 1; k >= 0; k--) {
    if ((n - 1 - k) % passo) continue;
    const [a, b] = espaco(k);
    if ([...comRotulo].every((q) => { const [c, d] = espaco(q); return b + 6 <= c || d + 6 <= a; })) comRotulo.add(k);
  }

  const porPonteiro = (e: React.PointerEvent) => {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * L;
    const k = Math.round(((px - M.e) / (L - M.e - M.d)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, k)));
  };

  // Linhas suavizadas, sem inventar picos: curva monótona (Fritsch-Carlson) entre pontos seguidos,
  // que passa em todos os valores e nunca sobe acima nem desce abaixo dos dois pontos que liga
  const caminho = (vs: (number | null)[]) => {
    const partes: [number, number][][] = [];
    let atual: [number, number][] = [];
    vs.forEach((v, k) => {
      if (v === null) { if (atual.length) partes.push(atual); atual = []; return; }
      atual.push([x(k), y(v)]);
    });
    if (atual.length) partes.push(atual);
    return partes.map(curvaMonotona).join("");
  };

  const doPonto = series
    .map((s) => ({ s, v: s.valores[i] }))
    .filter((p): p is { s: SerieEvolucao; v: number } => p.v !== null)
    .sort((a, b) => b.v - a.v);

  return (
    <div className={`ele-evolucao${compacto ? " compacto" : ""}`}>
      <div ref={caixa} className="ele-evolucao-desenho">
      <svg
        ref={svg}
        viewBox={`0 0 ${L} ${A}`}
        role="img"
        aria-label={titulo}
        onPointerMove={porPonteiro}
        onPointerLeave={() => setHover(null)}
        onClick={() => { if (hover !== null && onMarcar) onMarcar(hover); }}
      >
        {marcas.map((v) => (
          <g key={v}>
            <line className="ele-grelha" x1={M.e} x2={L - M.d} y1={y(v)} y2={y(v)} />
            <text className="ele-eixo" x={M.e - 8} y={y(v) + 4} textAnchor="end">{numero(v, Number.isInteger(v) ? 0 : 1)}</text>
          </g>
        ))}
        {rotulos.map((r, k) => (
          comRotulo.has(k) && (
            <text key={r + k} className={`ele-eixo${k === marcado ? " forte" : ""}`} x={x(k)} y={A - 8} textAnchor={k === n - 1 ? "end" : k === 0 ? "start" : "middle"}>{r}</text>
          )
        ))}
        <line className="ele-cursor" x1={x(i)} x2={x(i)} y1={M.c - 6} y2={A - M.b} />
        {series.map((s) => (
          <path key={s.id} d={caminho(s.valores)} className="ele-linha" style={{ stroke: s.cor, opacity: realce && realce !== s.id ? 0.18 : 1 }} />
        ))}
        {series.map((s) => s.valores.map((v, k) => v !== null && (
          <circle
            key={`${s.id}-${k}`}
            cx={x(k)}
            cy={y(v)}
            r={k === i ? 4.5 : 2.5}
            className="ele-ponto"
            style={{ fill: s.cor, opacity: realce && realce !== s.id ? 0.18 : 1 }}
          />
        )))}
        {compacto && [...series].sort((a, b) => (b.valores[i] ?? -1) - (a.valores[i] ?? -1)).map((s, ordem, todas) => {
          const v = s.valores[i];
          // Duas linhas que se cruzam perto do fim: o número mais alto fica por cima e o mais baixo por baixo, sem se taparem
          const perto = todas.length === 2 && todas.every((q) => typeof q.valores[i] === "number") && Math.abs(y(todas[0].valores[i]!) - y(todas[1].valores[i]!)) < 46;
          // O número fica do lado da linha onde ela não passa
          const aoLado = s.valores[x(i) > L - 60 ? i - 1 : i + 1];
          const abaixo = perto ? ordem === 1 : v !== null && v !== undefined && aoLado !== null && aoLado !== undefined && aoLado > v && y(v) + 16 < A - M.b;
          return v !== null && v !== undefined && (
            <text key={`v-${s.id}`} className="ele-eixo forte halo" x={i === n - 1 ? x(i) + 10 : x(i) > L - 90 ? x(i) - 8 : x(i) + 7} y={i === n - 1 ? y(v) + (perto && Math.abs(y(todas[0].valores[i]!) - y(todas[1].valores[i]!)) < 15 ? (ordem ? 12 : -4) : 4) : abaixo ? y(v) + 16 : y(v) - 8} textAnchor={i !== n - 1 && x(i) > L - 90 ? "end" : "start"}>
              {numero(v, casas)}{unidade === "%" ? " %" : ""}
            </text>
          );
        })}
      </svg>
      </div>
      {!compacto && <div className="ele-evolucao-quadro" aria-live="polite">
        <p className="ele-evolucao-ano">{rotulos[i]}</p>
        <ul>
          {doPonto.map((p) => (
            <li key={p.s.id}>
              <span className="ele-cor" style={{ background: p.s.cor, opacity: realce && realce !== p.s.id ? 0.35 : 1 }} aria-hidden="true" />
              <span className="ele-evolucao-nome"><Simbolos ids={[p.s.id]} cores={[p.s.cor]} altura={14} soSimbolo />{p.s.nome}</span>
              <span className="ele-num">{numero(p.v, casas)}{unidade === "%" ? " %" : ` ${unidade}`}</span>
            </li>
          ))}
        </ul>
      </div>}
    </div>
  );
}


/** Caminho SVG suave por uma sequência de pontos (x crescente), sem ultrapassar os valores. */
function curvaMonotona(p: [number, number][]): string {
  const f = (n: number) => n.toFixed(1);
  if (p.length < 3) return p.map(([px, py], k) => `${k ? "L" : "M"}${f(px)},${f(py)}`).join("");
  const n = p.length;
  const dx = p.slice(1).map((q, k) => q[0] - p[k][0]);
  const m = p.slice(1).map((q, k) => (q[1] - p[k][1]) / dx[k]);
  const t: number[] = [m[0]];
  for (let k = 1; k < n - 1; k++) t.push(m[k - 1] * m[k] <= 0 ? 0 : (m[k - 1] + m[k]) / 2);
  t.push(m[n - 2]);
  for (let k = 0; k < n - 1; k++) {
    if (m[k] === 0) { t[k] = 0; t[k + 1] = 0; continue; }
    const a = t[k] / m[k], b = t[k + 1] / m[k], h = a * a + b * b;
    if (h > 9) { const r = 3 / Math.sqrt(h); t[k] = r * a * m[k]; t[k + 1] = r * b * m[k]; }
  }
  let d = `M${f(p[0][0])},${f(p[0][1])}`;
  for (let k = 0; k < n - 1; k++) {
    const h = dx[k] / 3;
    d += `C${f(p[k][0] + h)},${f(p[k][1] + t[k] * h)} ${f(p[k + 1][0] - h)},${f(p[k + 1][1] - t[k + 1] * h)} ${f(p[k + 1][0])},${f(p[k + 1][1])}`;
  }
  return d;
}
