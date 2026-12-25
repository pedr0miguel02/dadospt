"use client";

/**
 * O mundo visto do Polo Norte, num disco que roda: arrasta-se com o dedo ou com o rato e segue com o balanço. Aproximado, arrasta-se como
 * qualquer mapa do site (MapaZoom). Quem o usa diz como se pinta cada país.
 */
import { memo, useCallback, useEffect, useRef } from "react";

import { MapaZoom } from "@/components/MapaZoom";
import type { MapaMundoONU } from "@/lib/onuVotosTipos";

export interface Tinta { cor?: string; estado?: string; dica: string }
const RAIOS = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return `M500 500L${(500 + Math.sin(a) * 496).toFixed(1)} ${(500 - Math.cos(a) * 496).toFixed(1)}`; }).join(""), CIRCULOS = [30, 60, 90, 120].map((g) => (g / 150) * 496);

export const MundoPolar = memo(function MundoPolar({ mapa, pintar, escolhido, onEscolher, rotulo, inicio = 0, gira = false }: { mapa: MapaMundoONU; pintar: (iso: string) => Tinta; escolhido?: string | null; onEscolher?: (iso: string) => void; rotulo: string; inicio?: number; gira?: boolean }) {
  const caixa = useRef<HTMLDivElement>(null), roda = useRef<SVGGElement>(null), g = useRef(inicio), quadro = useRef(0), gesto = useRef<{ id: number; a: number; t: number; v: number; andou: number } | null>(null);
  const por = useCallback((x: number) => { g.current = x; roda.current?.setAttribute("transform", `rotate(${x.toFixed(2)} 500 500)`); }, []);
  // Ao aparecer, o disco dá um quarto de volta e para
  useEffect(() => {
    const c = caixa.current; if (!c || !gira || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([x]) => { if (!x.isIntersecting) return; io.disconnect(); const t0 = performance.now(), anda = (t: number) => { const p = Math.min(1, (t - t0) / 1900), e = 1 - (1 - p) ** 4; por(inicio - 85 * (1 - e)); if (p < 1 && !gesto.current) quadro.current = requestAnimationFrame(anda); }; quadro.current = requestAnimationFrame(anda); }, { threshold: 0.2 });
    io.observe(c); return () => { io.disconnect(); cancelAnimationFrame(quadro.current); };
  }, [gira, inicio, por]);
  const angulo = (e: { clientX: number; clientY: number }) => { const r = caixa.current!.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI; };
  const inteiro = () => { const v = caixa.current?.querySelector("svg.mapa-zoom, svg")?.getAttribute("viewBox")?.split(" ").map(Number); return !v || v[2] > 990; };
  const larga = () => { const p = gesto.current; gesto.current = null; if (!p || Math.abs(p.v) < 0.02 || performance.now() - p.t > 90) return; let v = Math.max(-1.1, Math.min(1.1, p.v)), antes = performance.now(); const anda = (t: number) => { const dt = Math.min(40, t - antes); antes = t; por(g.current + v * dt); v *= 0.9965 ** dt; if (Math.abs(v) > 0.004 && !gesto.current) quadro.current = requestAnimationFrame(anda); }; quadro.current = requestAnimationFrame(anda); };
  return (
    <div className="mp" ref={caixa}
      onPointerDown={(e) => { if (!e.isPrimary || !inteiro() || (e.target as Element).closest("button")) { gesto.current = null; return; } cancelAnimationFrame(quadro.current); gesto.current = { id: e.pointerId, a: angulo(e), t: performance.now(), v: 0, andou: 0 }; }}
      onPointerMove={(e) => { const p = gesto.current; if (!p || p.id !== e.pointerId) return; if (e.pointerType === "mouse" && !e.buttons) { larga(); return; } const a = angulo(e); let d = a - p.a; if (d > 180) d -= 360; if (d < -180) d += 360; const t = performance.now(); p.andou += Math.abs(d); if (p.andou < 1.2) { p.a = a; return; } if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId); p.v = p.v * 0.6 + (d / Math.max(1, t - p.t)) * 0.4; p.a = a; p.t = t; por(g.current + d); }}
      onPointerUp={larga} onPointerCancel={() => { gesto.current = null; }}>
      <MapaZoom vista="0 0 1000 1000" max={9} role="img" aria-label={rotulo}>
        <circle cx={500} cy={500} r={498} className="mp-mar" />
        <g ref={roda} transform={`rotate(${inicio} 500 500)`}>
          <path d={RAIOS} className="mp-grelha" />{CIRCULOS.map((r) => <circle key={r} cx={500} cy={500} r={r} className="mp-grelha" />)}
          {mapa.formas.map(([c, d]) => { const t = pintar(c); return <path key={c} d={d} className="mp-pais" data-estado={t.estado} data-aqui={escolhido === c ? "" : undefined} style={t.cor ? { fill: t.cor } : undefined} data-dica={t.dica} onClick={onEscolher && (() => onEscolher(c))} />; })}
          {mapa.pontos.map(([c, x, y]) => { const t = pintar(c); return <circle key={c} cx={x} cy={y} r={5} className="mp-pais mp-ponto" data-estado={t.estado} data-aqui={escolhido === c ? "" : undefined} style={t.cor ? { fill: t.cor } : undefined} data-dica={t.dica} onClick={onEscolher && (() => onEscolher(c))} />; })}
        </g>
      </MapaZoom>
    </div>
  );
});
