"use client";

/** O céu à meia-noite: cada contrato é um fogo, com a área proporcional ao valor, por cima de uma cidade à beira da água. */
import { useEffect, useMemo, useState } from "react";

import type { ContratoNatal } from "@/lib/natalTipos";
import { useLargura } from "@/lib/useLargura";

import { Fogo } from "./Fogos";

const PONTOS = Array.from({ length: 1600 }, (_, i) => [(0.5 + i * 0.7548776662466927) % 1, (0.5 + i * 0.5698402909980532) % 1] as const), arred = (v: number) => Math.round(v * 10) / 10;
export interface Lugar { i: number; x: number; y: number; r: number }
/** Do maior para o mais pequeno, cada um no primeiro ponto livre do céu, fora dos retângulos do texto (`livres`); se não couberem todos, encolhem por igual. */
export function espalhar(valores: number[], W: number, H: number, topo: number, livres: [number, number, number, number][] = []): Lugar[] {
  const max = Math.max(...valores, 1), maior = Math.min(W * 0.2, (H - topo) * 0.46);
  for (let s = 1; ; s *= 0.93) {
    const fora: Lugar[] = []; let cabe = true;
    for (const [i, v] of valores.entries()) {
      const r = Math.max(5, maior * s * Math.sqrt(v / max));
      const p = PONTOS.find(([x, y]) => { const px = x * W, py = topo + y * (H - topo); return px > r * 0.94 && px < W - r * 0.94 && py > topo + r * 0.9 && py < H - r * 0.72 && livres.every(([a, b, c, d]) => px + r * 0.8 < a || px - r * 0.8 > c || py + r * 0.8 < b || py - r * 0.8 > d) && fora.every((o) => (o.x - px) ** 2 + (o.y - py) ** 2 > (o.r + r) ** 2 * 0.86); });
      if (!p) { cabe = false; if (s > 0.28) break; continue; }
      fora.push({ i, x: arred(p[0] * W), y: arred(topo + p[1] * (H - topo)), r: arred(r) });
    }
    if (cabe || s <= 0.28) return fora;
  }
}
/** A cidade: prédios de alturas sempre iguais e uma ponte à direita. */
function cidade(W: number, hz: number): { predios: string; ponte: string; janelas: [number, number][] } {
  let x = 0, d = `M0 ${hz}`; const janelas: [number, number][] = [], fim = W * 0.62;
  for (let i = 0; x < fim; i++) { const l = 13 + ((i * 37) % 19), a = 9 + ((i * 53) % 34) * (0.55 + 0.45 * Math.sin(i * 0.5) ** 2); d += `V${arred(hz - a)}h${l / 2}${i % 5 === 0 ? "v-6h3v6" : ""}H${arred(x + l)}`; for (let j = 0; j < 3; j++) if ((i * 7 + j * 5) % 4 < 2 && a > 15) janelas.push([arred(x + 3 + ((i * 11 + j * 6) % Math.max(1, l - 6))), arred(hz - a + 5 + j * 5)]); x += l; }
  const a = W * 0.71, b = W * 0.89, t = Math.min(46, W * 0.07), cabo = (p: number, q: number, fundo: number) => `M${arred(p)} ${arred(hz - t)}Q${arred((p + q) / 2)} ${arred(hz - fundo)} ${arred(q)} ${arred(hz - t)}`;
  return { predios: `${d}V${hz}Z`, janelas, ponte: `M${arred(fim - 6)} ${hz - 11}H${W}M${arred(a)} ${hz}V${arred(hz - t)}M${arred(b)} ${hz}V${arred(hz - t)}${cabo(a, b, 4)}M${arred(fim - 6)} ${hz - 11}Q${arred((fim + a) / 2)} ${hz - 14} ${arred(a)} ${arred(hz - t)}M${W} ${hz - 14}Q${arred((W + b) / 2)} ${hz - 18} ${arred(b)} ${arred(hz - t)}` };
}
const publico = (W: number, H: number) => Array.from({ length: Math.ceil(W / 15) + 1 }, (_, i) => { const x = i * 15 + ((i * 7) % 6), y = H - 9 - ((i * 5) % 8), r = 4.6 + ((i * 3) % 3) * 0.5; return `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0M${x - 9} ${H + 2}q1-${H + 2 - y - 5} 9-${H + 2 - y - 5}t9 ${H + 2 - y - 5}`; }).join("");

export function Ceu({ chave, dia, espera, contratos, tipo, eleito, aoEscolher, dica, rotulo, vazio }: { chave: string; dia: string; espera: boolean; contratos: ContratoNatal[]; tipo: number | null; eleito: string | null; aoEscolher: (id: string) => void; dica: (c: ContratoNatal) => string; rotulo: string; vazio: string }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1120), pe = W < 620, H = pe ? 470 : 500, hz = Math.round(H * 0.79), [falta, setFalta] = useState(0), [vez, setVez] = useState(0);
  // A contagem decrescente: três segundos, e o fogo começa
  useEffect(() => { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setFalta(0); return; } setFalta(3); const l = [1, 2, 3].map((s) => setTimeout(() => setFalta(3 - s), s * 330)); return () => l.forEach(clearTimeout); }, [chave, vez]);
  const lugares = useMemo(() => espalhar(contratos.map((c) => c[4]), W, hz - 34, pe ? 92 : 14, pe ? [] : [[0, 0, 400, 92], [W - 210, 0, W, 72]]), [contratos, W, hz, pe]), fundo = useMemo(() => cidade(W, hz), [W, hz]), gente = useMemo(() => publico(W, H), [W, H]);
  const fogos = lugares.map((p, n) => {
    const c = contratos[p.i], fora = tipo !== null && c[3] !== tipo, atraso = 1000 + ((n * 7) % Math.max(1, lugares.length)) * Math.min(70, 2600 / Math.max(1, lugares.length));
    return (
      <g key={c[0]} className={`psg-fogo${fora ? " fora" : ""}${c[0] === eleito ? " eleito" : ""}`} transform={`translate(${p.x} ${p.y})`} onClick={() => aoEscolher(c[0])} data-dica={dica(c)} style={{ "--d": `${Math.round(atraso)}ms` } as React.CSSProperties}>
        <path className="rasto" d={`M0 ${hz - p.y}V0`} pathLength={1} /><circle r={Math.max(p.r, 11)} fill="transparent" />
        <g className="abre"><g className="treme" style={{ animationDelay: `${(n % 9) * 0.4}s` }} ><g transform={`scale(${p.r})`}><Fogo c={c[3]} r={p.r} /></g></g></g>
        {c[0] === eleito && <circle className="aro" r={p.r + 3} />}
      </g>
    );
  });
  return (
    <div ref={caixa} className="psg-ceu">
      <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={rotulo}>
        <defs><linearGradient id="psg-agua" x2="0" y2="1"><stop offset="0" stopColor="#16305c" /><stop offset="1" stopColor="#0a1530" /></linearGradient><clipPath id="psg-corte"><rect y={hz} width={W} height={H - hz} /></clipPath></defs>
        {Array.from({ length: 46 }, (_, i) => <circle key={i} className="estrela" cx={arred(PONTOS[i + 40][0] * W)} cy={arred(PONTOS[i + 40][1] * hz * 0.9)} r={0.6 + (i % 3) * 0.3} />)}
        <rect y={hz} width={W} height={H - hz} fill="url(#psg-agua)" />
        <g clipPath="url(#psg-corte)" className="reflexo" aria-hidden="true"><g key={`r${chave}${vez}`} transform={`translate(0 ${arred(hz * 1.3)}) scale(1 -0.3)`}>{lugares.slice(0, 26).map((p, n) => <g key={n} transform={`translate(${p.x} ${p.y}) scale(${p.r})`} className="abre" style={{ "--d": `${Math.round(1000 + ((n * 7) % Math.max(1, lugares.length)) * Math.min(70, 2600 / Math.max(1, lugares.length)))}ms` } as React.CSSProperties}><Fogo c={contratos[p.i][3]} r={p.r} /></g>)}</g></g>
        <g key={`f${chave}${vez}`}>{fogos}</g>
        <path className="predios" d={fundo.predios} /><path className="ponte" d={fundo.ponte} />{fundo.janelas.map(([x, y], i) => <rect key={i} className="janela" x={x} y={y} width={1.8} height={2.2} />)}
        <path className="publico" d={gente} />
        {!contratos.length && !espera && <text className="vazio" x={W / 2} y={hz * 0.55} textAnchor="middle">{vazio}</text>}
      </svg>
      <p className="psg-relogio" aria-hidden="true"><span>31 de dezembro de {dia}</span><b>{falta ? `23:59:5${10 - falta}` : "00:00:00"}</b></p>
      <button type="button" className="psg-outra" data-sem-imagem onClick={() => setVez(vez + 1)}>Lançar outra vez</button>
    </div>
  );
}
