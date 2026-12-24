"use client";

/**
 * Barras empilhadas por ano (ex.: capital e juros pagos em cada ano de um crédito), com legenda e
 * o valor de cada barra ao passar o rato ou o dedo.
 */
import { useEffect, useRef, useState } from "react";

import { numero } from "@/lib/formato";

export interface SerieBarras { nome: string; cor: string }

function passoEixo(max: number, marcas: number): number {
  const bruto = max / Math.max(1, marcas);
  const base = 10 ** Math.floor(Math.log10(bruto || 1));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * base >= bruto) return m * base;
  return 10 * base;
}

export function GraficoBarras({ rotulos, series, valores, rotulo, extra }: {
  /** Rótulo de cada barra (ex.: «1.º ano»), da esquerda para a direita. */
  rotulos: string[];
  series: SerieBarras[];
  /** valores[i][s]: valor da série s na barra i. */
  valores: number[][];
  rotulo: string;
  /** Linha a mais na caixa da barra apontada (ex.: «Em dívida no fim: …»). */
  extra?: (i: number) => string;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(720);
  const [ativo, setAtivo] = useState<number | null>(null);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setLargura(Math.max(280, Math.round(el.getBoundingClientRect().width)));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const estreito = largura < 520;
  const A = estreito ? 220 : 260;
  const m = { cima: 16, baixo: 28, esq: estreito ? 52 : 64, dir: 12 };
  const n = rotulos.length;
  const totais = valores.map((v) => v.reduce((a, b) => a + b, 0));
  const passo = passoEixo(Math.max(...totais, 1), 4);
  const topo = Math.ceil(Math.max(...totais, 1) / passo) * passo;
  const Y = (v: number) => m.cima + (1 - v / topo) * (A - m.cima - m.baixo);
  const banda = (largura - m.esq - m.dir) / n;
  const larguraBarra = Math.max(2, Math.min(28, banda - (banda > 8 ? 2 : 1)));
  const X = (i: number) => m.esq + i * banda + (banda - larguraBarra) / 2;
  const marcas: number[] = [];
  for (let v = 0; v <= topo + passo / 1000; v += passo) marcas.push(v);
  const cadaRotulo = Math.ceil(n / (estreito ? 6 : 12));

  const apontar = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * largura;
    setAtivo(Math.max(0, Math.min(n - 1, Math.floor((x - m.esq) / banda))));
  };

  return (
    <div className="sim-grafico" ref={caixa}>
      <ul className="sim-legenda" aria-hidden="true">
        {series.map((s) => <li key={s.nome}><span style={{ background: s.cor }} />{s.nome}</li>)}
      </ul>
      <svg viewBox={`0 0 ${largura} ${A}`} width={largura} height={A} role="img" aria-label={rotulo}
        onPointerMove={apontar} onPointerDown={apontar} onPointerLeave={() => setAtivo(null)}>
        <g className="grelha" aria-hidden="true">
          {marcas.map((v) => <line key={v} x1={m.esq} x2={largura - m.dir} y1={Y(v)} y2={Y(v)} />)}
        </g>
        <g className="eixo" aria-hidden="true">
          {marcas.map((v) => <text key={v} x={m.esq - 8} y={Y(v) + 4} textAnchor="end">{numero(v, 0)}</text>)}
          {rotulos.map((r, i) => (i % cadaRotulo === 0 || i === n - 1) && (n - 1 - i >= cadaRotulo / 2 || i === n - 1)
            ? <text key={r} x={X(i) + larguraBarra / 2} y={A - 8} textAnchor="middle">{r}</text> : null)}
        </g>
        <g aria-hidden="true">
          {valores.map((v, i) => {
            let base = 0;
            return (
              <g key={i} opacity={ativo === null || ativo === i ? 1 : 0.45}>
                {v.map((x, s) => {
                  const y1 = Y(base + x);
                  const y0 = Y(base);
                  base += x;
                  return <rect key={s} x={X(i)} y={y1} width={larguraBarra} height={Math.max(0, y0 - y1 - (s < v.length - 1 && y0 - y1 > 3 ? 1 : 0))} fill={series[s].cor} rx={s === v.length - 1 ? Math.min(3, larguraBarra / 4) : 0} />;
                })}
              </g>
            );
          })}
        </g>
      </svg>
      {ativo !== null && (
        <div className="sim-dica" style={{ left: `${((X(ativo) + larguraBarra / 2) / largura) * 100}%`, top: Math.max(0, Y(totais[ativo]) + 18) }}>
          <strong>{rotulos[ativo]}</strong>
          {series.map((s, k) => <span key={s.nome} className="sim-dica-linha">{s.nome}: {numero(valores[ativo][k], 2)}{" "}€</span>)}
          {extra && <span className="sim-dica-linha">{extra(ativo)}</span>}
        </div>
      )}
    </div>
  );
}
