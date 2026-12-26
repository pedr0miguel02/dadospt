"use client";

/**
 * Um pedaço de terreno recortado pelo seu limite, em três dimensões: arrasta-se para rodar. As cores são as da altitude (lib/relevo.ts) e a
 * luz vem de noroeste, como nos mapas. As alturas crescem para se verem, mas nunca mais de doze vezes, para uma planície continuar plana.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { suave, useCena3D, type Projecao } from "@/lib/cena3d";
import { type Bloco, buscar, corAltitude, descodificar, rgb } from "@/lib/relevo";

import "@/components/graficos/cena3d.css";
import "./bloco.css";

const ALTO = 0.62;

export function BlocoTerreno({ id, rotulo, cume, altura, preguica = false }: { id: string; rotulo: string; cume?: string | null; altura?: string | null; /** Só se carrega quando está perto do ecrã. */ preguica?: boolean }) {
  const [b, setB] = useState<{ id: string; b: Bloco } | null>(null), [falhou, setFalhou] = useState(false), etiqueta = useRef<HTMLDivElement>(null), desde = useRef(0), fora = useRef<HTMLDivElement>(null);
  const [perto, setPerto] = useState(!preguica);
  useEffect(() => {
    if (perto || !fora.current) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setPerto(true); o.disconnect(); } }, { rootMargin: "600px" });
    o.observe(fora.current); return () => o.disconnect();
  }, [perto]);
  useEffect(() => {
    if (!perto) return;
    let vivo = true;
    buscar<Bloco>(`/dados/relevo/${id}.json`).then((x) => { if (vivo) { desde.current = performance.now(); setFalhou(false); setB({ id, b: x }); } }).catch(() => vivo && setFalhou(true));
    return () => { vivo = false; };
  }, [id, perto]);

  const t = useMemo(() => {
    if (!b) return null;
    const { b: g } = b, z = descodificar(g), maior = Math.max(g.w, g.h) - 1, lado = maior * g.c, dentro = (k: number) => !g.m || g.m[k] === "1";
    let min = Infinity, max = -Infinity, alto = 0, topo = -Infinity;
    for (let k = 0; k < z.length; k++) if (z[k] >= 0) { if (z[k] < min) min = z[k]; if (z[k] > max) max = z[k]; if (dentro(k) && z[k] > topo) { topo = z[k]; alto = k; } }
    const alcance = Math.max(1, max - min), k = Math.min(0.62, (12 * 2 * alcance) / (lado * ALTO));
    const X = (i: number) => (2 * i - (g.w - 1)) / maior, Y = (j: number) => (2 * j - (g.h - 1)) / maior, H = (v: number) => ((v - min) / alcance) * k;
    // A cor de cada quadrado, com a luz de noroeste
    const cores: (string | null)[] = new Array(g.w * g.h).fill(null), v = (i: number, j: number, se: number) => { const q = i < 0 || j < 0 || i >= g.w || j >= g.h ? -1 : z[j * g.w + i]; return q < 0 ? se : q; };
    for (let j = 0; j < g.h - 1; j++) for (let i = 0; i < g.w - 1; i++) {
      const a = j * g.w + i, q = [z[a], z[a + 1], z[a + g.w + 1], z[a + g.w]];
      if (q.some((x) => x < 0)) continue;
      // O declive mede-se um pouco à volta, para a luz não saltar de quadrado em quadrado
      const m = (q[0] + q[1] + q[2] + q[3]) / 4, mar = q.every((x) => x === 0), dx = (v(i + 2, j, q[1]) + v(i + 2, j + 1, q[2]) - v(i - 1, j, q[0]) - v(i - 1, j + 1, q[3])) / 6, dy = (v(i, j + 2, q[3]) + v(i + 1, j + 2, q[2]) - v(i, j - 1, q[0]) - v(i + 1, j - 1, q[1])) / 6;
      const luz = mar ? 1 : Math.max(0.7, Math.min(1.2, 1 + ((dx + dy) / alcance) * maior * k * 0.2));
      let c = mar ? corAltitude(0) : corAltitude(Math.max(1, m));
      if (!dentro(a)) { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; c = [c[0] * 0.25 + (l * 0.5 + 105) * 0.75, c[1] * 0.25 + (l * 0.5 + 112) * 0.75, c[2] * 0.25 + (l * 0.5 + 122) * 0.75]; }
      cores[a] = rgb(c, luz);
    }
    return { g, z, X, Y, H, cores, alto: [alto % g.w, Math.floor(alto / g.w)] as [number, number] };
  }, [b]);

  const desenhar = (c: CanvasRenderingContext2D, q: Projecao) => {
    if (!t) return;
    const { g, z, X, Y, H, cores } = t, W = g.w, sobe = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : suave((performance.now() - desde.current) / 1100), base = -0.05;
    const ii = Array.from({ length: W - 1 }, (_, i) => i), jj = Array.from({ length: g.h - 1 }, (_, j) => j), paraX = q.fundo(1, 0) - q.fundo(0, 0), paraY = q.fundo(0, 1) - q.fundo(0, 0);
    if (paraX < 0) ii.reverse(); if (paraY < 0) jj.reverse();
    const parede = q.css("--bt-parede"), paredeB = q.css("--bt-parede-2");
    c.lineJoin = "round"; c.lineWidth = 0.7;
    const quadro = (i: number, j: number) => {
      const a = j * W + i, cor = cores[a];
      if (!cor) return;
      const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => q.p(X(x), Y(y), H(z[y * W + x]) * sobe));
      c.fillStyle = c.strokeStyle = cor; c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let k = 1; k < 4; k++) c.lineTo(P[k][0], P[k][1]); c.closePath(); c.fill(); c.stroke();
      // As paredes do corte, só nos lados virados para quem vê
      const lados: [number, number, boolean, number, number, string][] = [[1, 2, paraX > 0, i + 1, j, parede], [3, 0, paraX < 0, i - 1, j, parede], [2, 3, paraY > 0, i, j + 1, paredeB], [0, 1, paraY < 0, i, j - 1, paredeB]];
      const cantos = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      for (const [m, n, visto, vi, vj, corP] of lados) {
        if (!visto || (vi >= 0 && vj >= 0 && vi < W - 1 && vj < g.h - 1 && cores[vj * W + vi])) continue;
        const A = q.p(X(cantos[m][0]), Y(cantos[m][1]), base), B = q.p(X(cantos[n][0]), Y(cantos[n][1]), base);
        c.fillStyle = c.strokeStyle = corP; c.beginPath(); c.moveTo(P[m][0], P[m][1]); c.lineTo(P[n][0], P[n][1]); c.lineTo(B[0], B[1]); c.lineTo(A[0], A[1]); c.closePath(); c.fill(); c.stroke();
      }
    };
    if (Math.abs(paraX) > Math.abs(paraY)) for (const i of ii) for (const j of jj) quadro(i, j); else for (const j of jj) for (const i of ii) quadro(i, j);
    // O ponto mais alto
    const el = etiqueta.current, [ai, aj] = t.alto, [x, y] = q.p(X(ai), Y(aj), H(z[aj * W + ai]) * sobe);
    if (el && altura) {
      c.strokeStyle = q.css("--tinta-cena"); c.lineWidth = 2.5; c.lineCap = "round"; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 34); c.stroke(); c.beginPath(); c.arc(x, y, 5, 0, 7); c.fillStyle = "#ffc72e"; c.fill(); c.stroke();
      const l = el.offsetWidth, ex = Math.max(4, Math.min(q.L - l - 4, x - l / 2)); el.style.transform = `translate(${ex}px, ${Math.max(2, y - 34 - el.offsetHeight)}px)`; el.style.opacity = sobe > 0.6 ? "1" : "0";
    } else if (el) el.style.opacity = "0";
  };
  const extremos = () => {
    if (!t) return [];
    const { g, z, X, Y, H } = t, r: [number, number, number][] = [];
    for (let j = 0; j < g.h; j += 3) for (let i = 0; i < g.w; i += 3) if (z[j * g.w + i] >= 0) r.push([X(i), Y(j), H(z[j * g.w + i])], [X(i), Y(j), -0.05]);
    return r;
  };
  const { caixa, tela, redesenhar } = useCena3D({ desenhar }, { roda: -0.42, inclina: 0.56, alto: ALTO, entrada: 1.2, margem: 10, extremos, justo: true });
  // Ao mudar de terreno, volta a crescer do chão
  const pinta = useRef(redesenhar); pinta.current = redesenhar;
  useEffect(() => { if (!t) return; let q = 0; const f = () => { pinta.current(); if (performance.now() - desde.current < 1200) q = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(q); }, [t]);
  return (
    <div className="bt" ref={fora}>
      <div className="c3d bt-cena" ref={caixa} role="img" aria-label={rotulo} data-carrega={(!b || b.id !== id) && !falhou ? "" : undefined}>
        <canvas ref={tela} aria-hidden="true" />
        <div className="c3d-etiqueta" ref={etiqueta} aria-hidden="true">{cume ?? "O ponto mais alto"}<b>{altura}</b></div>
        {falhou && <p className="bt-falhou">Não foi possível carregar o terreno. Tente novamente dentro de alguns minutos.</p>}
      </div>
    </div>
  );
}
