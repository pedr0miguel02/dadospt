"use client";

/**
 * Uma ou várias linhas ao longo dos anos, com o valor de cada uma junto ao cursor. Desenha-se à largura do ecrã; a escala desliza
 * quando os dados mudam e o ano escolhido (se houver) fica marcado. Passar o rato, arrastar o dedo ou usar as setas percorre os anos.
 */
import { curveMonotoneX, line } from "d3-shape";
import { useId, useMemo, useRef, useState } from "react";

import { marcasEixo } from "@/lib/desenho";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import "./linhaAnos.css";

export interface LinhaDeAnos { nome: string; valores: (number | null)[]; cor: string; fina?: boolean }

export function LinhaAnos({ anos, linhas, formatar, rotulo, altura = 220, ano, aoEscolher, zero = true, area = true }: {
  anos: string[];
  linhas: LinhaDeAnos[];
  formatar: (v: number) => string;
  rotulo: string;
  altura?: number;
  /** Índice do ano escolhido na página, marcado no gráfico. */
  ano?: number;
  aoEscolher?: (k: number) => void;
  /** Começar o eixo no zero. */
  zero?: boolean;
  /** Sombra por baixo da primeira linha. */
  area?: boolean;
}) {
  const [ref, L] = useLargura<HTMLDivElement>(560);
  const [em, setEm] = useState<number | null>(null);
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const todos = linhas.flatMap((l) => l.valores.filter((v): v is number => v !== null));
  const { min, max, marcas } = useMemo(() => {
    const a = Math.min(...todos), b = Math.max(...todos);
    if (zero || a < 0) {
      const ms = marcasEixo(Math.max(b, 0) || 1);
      const passo = ms.length > 1 ? ms[1] - ms[0] : ms[0];
      const neg: number[] = [];
      for (let v = 0; a < 0 && v > a; ) { v -= passo; neg.push(v); }
      return { min: neg.at(-1) ?? 0, max: ms.at(-1)!, marcas: [...neg.reverse(), 0, ...ms.filter((m) => m > 0)] };
    }
    const folga = (b - a) * 0.12 || 1;
    const ms = [a, (a + b) / 2, b];
    return { min: a - folga, max: b + folga, marcas: ms };
  }, [todos.join(), zero]); // eslint-disable-line react-hooks/exhaustive-deps
  const [lo, hi] = useAnimadoLista(useMemo(() => [min, max], [min, max]));
  const nLinhas = linhas.length;
  const alvo = useMemo(() => linhas.flatMap((l) => l.valores.map((v) => v ?? Number.NaN)), [linhas]);
  const vivos = useAnimadoLista(useMemo(() => alvo.map((v) => (Number.isFinite(v) ? v : 0)), [alvo]));
  const n = anos.length;
  const M = { e: 8, d: 14, t: 14, b: 24 };
  const x = (k: number) => M.e + (n > 1 ? (k / (n - 1)) * (L - M.e - M.d) : 0);
  const y = (v: number) => M.t + (1 - (v - lo) / Math.max(hi - lo, 1e-9)) * (altura - M.t - M.b);
  const caminho = (li: number) => line<number>().defined((k) => Number.isFinite(alvo[li * n + k])).curve(curveMonotoneX).digits(1).x(x).y((k) => y(vivos[li * n + k]))(anos.map((_, k) => k)) ?? "";
  const ponto = em ?? ano ?? n - 1;
  const mudar = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    setEm(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - M.e) / (L - M.e - M.d)) * (n - 1)))));
  };
  const passo = Math.max(L < 420 ? 6 : L < 700 ? 5 : n > 40 ? 5 : 3, Math.ceil((n * 44) / L)); // nas séries compridas, só os anos que cabem
  const visiveis = linhas.map((l, i) => ({ l, i, v: l.valores[ponto] })).filter((q) => q.v !== null && q.v !== undefined);
  const primeira = caminho(0);
  // Os números do eixo ficam por cima da grelha, à esquerda; se uma linha lhes passar por trás, vão para baixo dela ou saem
  const yFinal = (v: number) => M.t + (1 - (v - min) / Math.max(max - min, 1e-9)) * (altura - M.t - M.b);
  const lugarDe = (m: number): number | null => {
    const larg = M.e + formatar(m).length * 6.4 + 3, tapa = (cima: number, baixo: number) => linhas.some((l) => {
      for (let k = 0; k < n - 1 && x(k) < larg; k++) {
        const a = l.valores[k], b = l.valores[k + 1];
        if (a === null || b === null) continue;
        const ya = yFinal(a), t = Math.min(1, (larg - x(k)) / Math.max(x(k + 1) - x(k), 1)), yb = ya + (yFinal(b) - ya) * t;
        if (Math.min(ya, yb) - 3 < baixo && Math.max(ya, yb) + 3 > cima) return true;
      }
      return false;
    });
    const g = yFinal(m);
    return !tapa(g - 13, g - 3) ? -4 : m !== min && !tapa(g + 4, g + 14) ? 13 : null;
  };
  const ultimoBom = nLinhas ? linhas[0].valores.findLastIndex((v) => v !== null) : -1;
  const primeiroBom = nLinhas ? linhas[0].valores.findIndex((v) => v !== null) : -1;
  return (
    <div className="lan" ref={ref} data-sem-dica>
      <svg
        ref={svg} data-denso width={L} height={altura} viewBox={`0 0 ${L} ${altura}`} role="slider" tabIndex={0} aria-label={`${rotulo}. Use as setas para percorrer os anos.`}
        aria-valuemin={Number(anos[0])} aria-valuemax={Number(anos[n - 1])} aria-valuenow={Number(anos[ponto])}
        aria-valuetext={`${anos[ponto]}: ${visiveis.map((q) => `${q.l.nome} ${formatar(q.v!)}`).join("; ")}`}
        onPointerMove={mudar} onPointerDown={mudar} onPointerLeave={() => setEm(null)} onClick={() => em !== null && aoEscolher?.(em)}
        onKeyDown={(e) => {
          const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!d) return;
          e.preventDefault();
          const k = Math.max(0, Math.min(n - 1, ponto + d));
          setEm(k); aoEscolher?.(k);
        }}
        onBlur={() => setEm(null)}
      >
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={linhas[0]?.cor} stopOpacity="0.22" /><stop offset="1" stopColor={linhas[0]?.cor} stopOpacity="0" /></linearGradient></defs>
        {marcas.map((m) => (
          <g key={m} className={m === 0 ? "lan-zero" : "lan-grelha"}>
            <line x1={M.e} x2={L - M.d} y1={y(m)} y2={y(m)} />
          </g>
        ))}
        {anos.map((a, k) => ((n - 1 - k) % passo === 0 && k !== ponto && Math.abs(x(k) - x(ponto)) > 34 ? <text key={a} className="lan-ano" x={x(k)} y={altura - 6} textAnchor={k === n - 1 ? "end" : k === 0 ? "start" : "middle"}>{a}</text> : null))}
        {area && primeira && ultimoBom > primeiroBom && <path d={`${primeira}L${x(ultimoBom)} ${y(Math.max(0, lo))}L${x(primeiroBom)} ${y(Math.max(0, lo))}Z`} fill={`url(#${id})`} />}
        {linhas.map((l, i) => <path key={l.nome} d={caminho(i)} className={`lan-linha${l.fina ? " fina" : ""}`} style={{ stroke: l.cor }} />)}
        {marcas.map((m) => { const d = lugarDe(m); return d === null ? null : <g key={m} className="lan-grelha"><text x={M.e} y={y(m) + d}>{formatar(m)}</text></g>; })}
        <g className="lan-cursor">
          <line x1={x(ponto)} x2={x(ponto)} y1={M.t} y2={altura - M.b} />
          {visiveis.map((q) => <circle key={q.l.nome} cx={x(ponto)} cy={y(vivos[q.i * n + ponto])} r={q.l.fina ? 3.4 : 5} style={{ fill: q.l.cor }} />)}
          <text className="lan-ano ativo" x={Math.max(16, Math.min(L - 18, x(ponto)))} y={altura - 6} textAnchor="middle">{anos[ponto]}</text>
        </g>
      </svg>
      {visiveis.length > 0 && (nLinhas === 1 || em !== null) && (
        <div className="lan-balao" style={x(ponto) > L * 0.55 ? { right: L - x(ponto) + 12 } : { left: x(ponto) + 12 }} aria-hidden="true">
          {[...visiveis].sort((a, b) => b.v! - a.v!).slice(0, 9).map((q) => (
            <span key={q.l.nome}>{nLinhas > 1 && <i style={{ background: q.l.cor }} />}{nLinhas > 1 && <small>{q.l.nome}</small>}<b>{formatar(q.v!)}</b></span>
          ))}
        </div>
      )}
      {nLinhas > 1 && <ul className="lan-legenda">{linhas.map((l, i) => { const v = l.valores[ponto]; return <li key={l.nome}><i style={{ background: l.cor }} aria-hidden="true" />{l.nome}{v !== null && v !== undefined && <b>{formatar(linhas[i].valores[ponto]!)}</b>}</li>; })}</ul>}
    </div>
  );
}
