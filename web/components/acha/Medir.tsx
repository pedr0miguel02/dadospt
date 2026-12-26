"use client";

/** Responder com uma medida: a régua que desliza por baixo da agulha, a dos anos, e as cem figuras para pintar. */
import { useEffect, useId, useRef, useState } from "react";

import type { PAno, PGente, PRegua } from "@/lib/achaTipos";
import { numero } from "@/lib/formato";
import { useAnimado } from "@/lib/useAnimado";

import { com, limitar, pontuar, type Props } from "./comum";

/** A fita: desliza-se com o dedo, com impulso, ou com as setas; a agulha fica sempre ao meio. */
function Fita({ min, max, passo, valor, mudar, certo, casas, preso, rotulo, ano }: { min: number; max: number; passo: number; valor: number; mudar: (v: number) => void; certo: number | null; casas: number; preso: boolean; rotulo: string; ano?: boolean }) {
  const el = useRef<HTMLDivElement>(null), [L, setL] = useState(600), arrasto = useRef<{ x: number; v: number; t: number; vel: number } | null>(null), anda = useRef(0), solto = useRef(valor);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setL(e.contentRect.width)); if (el.current) ro.observe(el.current); return () => { ro.disconnect(); cancelAnimationFrame(anda.current); }; }, []);
  // Cem traços na régua inteira (nos anos, um por ano), com 11 px entre eles: vê-se que se está a percorrer uma escala
  const n = ano ? max - min : 100, passoTraco = (max - min) / n, px = ano ? 26 : L < 500 ? 10 : 13, u = px / passoTraco, meio = L / 2, centro = useAnimado(certo ?? valor, certo === null ? 0 : 900), v0 = certo === null ? valor : centro, x = (v: number) => meio + (v - v0) * u, por = (v: number) => limitar(Math.round(v / passo) * passo, min, max);
  const baixo = (e: React.PointerEvent) => { if (preso) return; cancelAnimationFrame(anda.current); e.currentTarget.setPointerCapture(e.pointerId); solto.current = valor; arrasto.current = { x: e.clientX, v: valor, t: e.timeStamp, vel: 0 }; };
  const mover = (e: React.PointerEvent) => { const a = arrasto.current; if (!a) return; const dt = Math.max(1, e.timeStamp - a.t), dx = e.clientX - a.x; a.vel = 0.7 * a.vel + 0.3 * (dx / dt); a.x = e.clientX; a.t = e.timeStamp; solto.current = limitar(solto.current - dx / u, min, max); mudar(por(solto.current)); };
  const cima = () => { const a = arrasto.current; arrasto.current = null; if (!a) return; let vel = a.vel, t = performance.now(); const passoA = (agora: number) => { const dt = agora - t; t = agora; vel *= Math.pow(0.995, dt); solto.current = limitar(solto.current - (vel * dt) / u, min, max); mudar(por(solto.current)); if (Math.abs(vel) > 0.02) anda.current = requestAnimationFrame(passoA); }; if (Math.abs(vel) > 0.05) anda.current = requestAnimationFrame(passoA); };
  const i0 = Math.max(0, Math.floor((v0 - meio / u - min) / passoTraco) - 1), i1 = Math.min(n, Math.ceil((v0 + meio / u - min) / passoTraco) + 1), cada = ano ? 5 : 10;
  return (
    <div className="aq-fita" ref={el} data-preso={preso ? "" : undefined} onPointerDown={baixo} onPointerMove={mover} onPointerUp={cima} onPointerCancel={cima}>
      <svg width={L} height={124} viewBox={`0 0 ${L} 124`} aria-hidden="true">
        {Array.from({ length: Math.max(0, i1 - i0 + 1) }, (_, k) => i0 + k).map((i) => { const v = min + i * passoTraco, X = x(v), g = ano ? v % 10 === 0 || v % 5 === 0 : i % 10 === 0; return <g key={i}><path d={`M${X} ${g ? 14 : 34}V${g ? 78 : i % (cada / 2) === 0 ? 66 : 60}`} strokeWidth={g ? 3.4 : 2} data-g={g ? "" : undefined} />{g && <text x={X} y={106} textAnchor="middle">{ano ? v : numero(v, Math.abs(max - min) < 10 ? Math.min(casas, 1) : 0)}</text>}</g>; })}
        {certo !== null && <g className="aq-palpite"><path d={`M${x(valor)} 4V84`} /><circle cx={x(valor)} cy={6} r={6} /></g>}
        <path className="aq-agulha" d={`M${meio} 6V88`} />
      </svg>
      <input type="range" min={min} max={max} step={passo} value={valor} disabled={preso} aria-label={rotulo} onChange={(e) => mudar(Number(e.target.value))} />
    </div>
  );
}

export function Regua({ p, r, dar }: Props<PRegua>) {
  const [v, setV] = useState(() => p.min + Math.round(((p.max - p.min) * 0.5) / p.passo) * p.passo), [tocou, setTocou] = useState(false), certo = useAnimado(r ? p.valor : v, r ? 900 : 0);
  return (
    <>
      <p className="aq-valor"><b>{numero(r ? certo : v, p.casas)}</b><span>{p.sufixo}</span></p>
      <Fita min={p.min} max={p.max} passo={p.passo} valor={v} mudar={(x) => { setV(x); setTocou(true); }} certo={r ? p.valor : null} casas={p.casas} preso={!!r} rotulo={p.pergunta} />
      {r ? <p className="aq-disse">Disse {com(v, p.casas, p.sufixo)}</p> : <button type="button" className="aq-botao" disabled={!tocou} onClick={() => dar({ pontos: pontuar(Math.abs(v - p.valor) / (p.max - p.min), 0.012, 0.32), disse: com(v, p.casas, p.sufixo), era: com(p.valor, p.casas, p.sufixo) })}>{tocou ? "É este" : "Deslize a régua"}</button>}
    </>
  );
}

export function Ano({ p, r, dar }: Props<PAno>) {
  const [v, setV] = useState(() => Math.round((p.min + p.max) / 2)), [tocou, setTocou] = useState(false), certo = useAnimado(r ? p.valor : v, r ? 900 : 0), erro = Math.abs(v - p.valor);
  return (
    <>
      <p className="aq-valor"><b>{Math.round(r ? certo : v)}</b></p>
      <Fita ano min={p.min} max={p.max} passo={1} valor={v} mudar={(x) => { setV(x); setTocou(true); }} certo={r ? p.valor : null} casas={0} preso={!!r} rotulo={p.pergunta} />
      {r ? <p className="aq-disse">{erro ? `Disse ${v}, a ${erro} ${erro === 1 ? "ano" : "anos"}` : `Disse ${v}`}</p> : <button type="button" className="aq-botao" disabled={!tocou} onClick={() => dar({ pontos: erro === 0 ? 100 : pontuar(erro / (p.max - p.min), 0, 0.4) - 5, disse: String(v), era: String(p.valor) })}>{tocou ? "Ano certo" : "Deslize a régua"}</button>}
    </>
  );
}

const FORMAS = { pessoa: "M50 8a17 17 0 1 0 .01 0zM16 92V78a34 34 0 0 1 68 0v14a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4z", bebe: "M50 10a26 26 0 1 0 .01 0zM30 66h40a16 16 0 0 1 16 16 12 12 0 0 1-12 12H26a12 12 0 0 1-12-12 16 16 0 0 1 16-16z", aliancas: "M36 24a26 26 0 1 0 .01 0zm0 13a13 13 0 1 1-.01 0zM66 24a26 26 0 1 0 .01 0zm0 13a13 13 0 1 1-.01 0z", carro: "M8 72V56a10 10 0 0 1 10-10h6l9-16a10 10 0 0 1 9-5h20a10 10 0 0 1 9 5l9 16h4a10 10 0 0 1 10 10v16a4 4 0 0 1-4 4h-7a11 11 0 0 1-22 0H39a11 11 0 0 1-22 0h-5a4 4 0 0 1-4-4z", casa: "M50 10 94 48H84v40a4 4 0 0 1-4 4H60V66H40v26H20a4 4 0 0 1-4-4V48H6z", ponto: "M50 10a40 40 0 1 0 .01 0z" } as Record<string, string>;
/** Cem figuras: passa-se o dedo para pintar tantas quantas se acha. */
export function Gente({ p, r, dar }: Props<PGente>) {
  const id = useId(), [v, setV] = useState(0), svg = useRef<SVGSVGElement>(null), pinta = useRef(false), k = useAnimado(r ? p.valor : v, r ? 900 : 0), forma = FORMAS[p.forma] ?? FORMAS.pessoa;
  const area = (n: number) => { const c = Math.floor(n / 10 + 1e-9), f = (n - c * 10) * 10; return `M0 0h100v${c * 10}h-100zM0 ${c * 10}h${f}v10h${-f}z`; };
  const ir = (e: React.PointerEvent) => { const b = svg.current!.getBoundingClientRect(), c = limitar(Math.ceil(((e.clientX - b.left) / b.width) * 10), 1, 10), l = limitar(Math.floor(((e.clientY - b.top) / b.height) * 10), 0, 9); setV(l * 10 + c); };
  return (
    <>
      <p className="aq-valor pequeno"><b>{numero(r ? k : v, r ? p.casas : 0)}</b><span>em cada 100</span></p>
      <div className="aq-gente">
        <svg ref={svg} viewBox="0 0 100 100" aria-hidden="true" data-preso={r ? "" : undefined} onPointerDown={(e) => { if (r) return; pinta.current = true; e.currentTarget.setPointerCapture(e.pointerId); ir(e); }} onPointerMove={(e) => { if (pinta.current && !r) ir(e); }} onPointerUp={() => { pinta.current = false; }} onPointerCancel={() => { pinta.current = false; }}>
          <defs>{[["n", "var(--n)"], ["c", "var(--c1)"]].map(([q, c]) => <pattern key={q} id={`${id}${q}`} width={10} height={10} patternUnits="userSpaceOnUse"><path d={forma} fillRule="evenodd" fill={c} transform="translate(.6 .6) scale(.088)" /></pattern>)}</defs>
          <rect width={100} height={100} fill={`url(#${id}n)`} /><path d={area(k)} fill="var(--f)" /><path d={area(k)} fill={`url(#${id}c)`} />
          {r && <path className="aq-contorno" d={(() => { const c = Math.floor(v / 10), f = (v % 10) * 10; return f ? `M0 ${(c + 1) * 10}H${f}V${c * 10}H100` : `M0 ${c * 10}H100`; })()} />}
        </svg>
        <input type="range" min={0} max={100} value={v} disabled={!!r} aria-label={p.pergunta} onChange={(e) => setV(Number(e.target.value))} />
      </div>
      {r ? <p className="aq-disse">Pintou {v}. A linha marca até onde foi.</p> : <button type="button" className="aq-botao" disabled={!v} onClick={() => dar({ pontos: pontuar(Math.abs(v - p.valor), 1.5, 34), disse: `${v} em cada 100`, era: numero(p.valor, p.casas) })}>{v ? "Resposta certa" : "Passe o dedo para pintar"}</button>}
    </>
  );
}
