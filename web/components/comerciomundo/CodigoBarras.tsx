"use client";

/** Um código de barras que se lê a sério: cada barra é um produto e a largura é o que vale. O feixe do leitor segue o dedo ou o cursor. */
import { useEffect, useMemo, useRef, useState } from "react";

import { useLargura } from "@/lib/useLargura";

export interface Barra { id: string; nome: string; grupo: string; v: number }

export function CodigoBarras({ barras, grupos, escolhida, aoEscolher, alto = 260, dizer }: { barras: Barra[]; grupos: Record<string, string>; escolhida: string | null; aoEscolher: (id: string) => void; alto?: number; dizer: (b: Barra) => string }) {
  const [ref, W] = useLargura<HTMLDivElement>(700), [ler, setLer] = useState(false), arrasta = useRef(false);
  const pos = useMemo(() => {
    const total = barras.reduce((s, b) => s + b.v, 0) || 1, folga = W < 500 ? 1.1 : 2.4, entre = W < 500 ? 3 : 7, vistos = [...new Set(barras.map((b) => b.grupo))], util = W - folga * (barras.length - 1) - entre * (vistos.length - 1);
    let x = 0, g = ""; return barras.map((b, i) => { if (i) x += folga; if (i && b.grupo !== g) x += entre; const w = Math.max(0.5, (b.v / total) * util), q = { ...b, x, w, abre: b.grupo !== g }; g = b.grupo; x += w; return q; });
  }, [barras, W]);
  const falta = W - (pos.at(-1)!.x + pos.at(-1)!.w), estica = W / (W - falta || 1), eleita = pos.find((b) => b.id === escolhida), larg = new Map<string, [number, number]>();
  for (const b of pos) { const q = larg.get(b.grupo); larg.set(b.grupo, q ? [q[0], b.x + b.w] : [b.x, b.x + b.w]); }
  const em = (e: React.PointerEvent) => { const c = e.currentTarget.getBoundingClientRect(), x = (e.clientX - c.left) / estica; return pos.reduce((a, b) => (Math.abs(b.x + b.w / 2 - x) - b.w / 2 < Math.abs(a.x + a.w / 2 - x) - a.w / 2 ? b : a)); };
  // Um primeiro varrimento do feixe, quando o código aparece
  useEffect(() => { const c = ref.current; if (!c) return; const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setLer(true); io.disconnect(); } }, { threshold: 0.4 }); io.observe(c); return () => io.disconnect(); }, [ref]);
  const anda = (d: number) => { const i = pos.findIndex((b) => b.id === escolhida); aoEscolher(pos[(i + d + pos.length) % pos.length].id); };
  return (
    <div className="vc-codigo" ref={ref} data-ler={ler ? "" : undefined} style={{ "--alto": `${alto}px` } as React.CSSProperties} role="slider" tabIndex={0} aria-label="Produto" aria-valuemin={1} aria-valuemax={pos.length} aria-valuenow={Math.max(1, pos.findIndex((b) => b.id === escolhida) + 1)} aria-valuetext={eleita ? dizer(eleita) : undefined}
      onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); anda(d); } }}
      onPointerDown={(e) => { arrasta.current = true; aoEscolher(em(e).id); }} onPointerMove={(e) => { if (e.pointerType === "mouse" || arrasta.current) { const b = em(e); if (b.id !== escolhida) aoEscolher(b.id); } }} onPointerUp={() => { arrasta.current = false; }} onPointerCancel={() => { arrasta.current = false; }}>
      <div className="vc-barras" aria-hidden="true">{pos.map((b, i) => <i key={b.id} data-abre={b.abre ? "" : undefined} data-aqui={b.id === escolhida ? "" : undefined} style={{ transform: `translateX(${(b.x * estica).toFixed(2)}px) scaleX(${(b.w * estica).toFixed(3)})`, "--i": i } as React.CSSProperties} />)}</div>
      {eleita && <u className="vc-feixe" style={{ transform: `translateX(${((eleita.x + eleita.w / 2) * estica).toFixed(1)}px)` }} aria-hidden="true" />}
      <div className="vc-grupos" aria-hidden="true">{[...larg].map(([g, [a, b]]) => { const cabe = (b - a) * estica > grupos[g].length * 7.4 + 8; return <span key={g} data-aqui={eleita?.grupo === g ? "" : undefined} style={{ left: a * estica, width: (b - a) * estica }}>{cabe ? grupos[g] : ""}</span>; })}</div>
    </div>
  );
}
