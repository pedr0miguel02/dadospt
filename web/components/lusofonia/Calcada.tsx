"use client";

/**
 * Calçada portuguesa «mar largo» que se mexe: pedra a pedra, cada uma passa de branca a preta quando a onda lhe chega. Os nove países boiam
 * em cima, de oeste para leste. Tocar num faz uma ondulação à volta; enquanto um hino toca, o mar cresce com a música.
 */
import { useEffect, useRef } from "react";

import { enderecoBandeira } from "@/lib/bandeirasImagem";
import { LUSOS, ORDEM, type Luso } from "@/lib/lusofoniaTipos";
import { useLargura } from "@/lib/useLargura";

/** Onde fica cada país, em fração da largura e da altura: à largura toda ou, no telemóvel, em três filas. */
const LARGO: Record<Luso, [number, number]> = { BR: [0.08, 0.6], CV: [0.2, 0.3], GW: [0.31, 0.68], PT: [0.42, 0.28], ST: [0.53, 0.68], GQ: [0.64, 0.3], AO: [0.745, 0.7], MZ: [0.85, 0.34], TL: [0.945, 0.68] };
const ESTREITO: Record<Luso, [number, number]> = { BR: [0.18, 0.5], CV: [0.2, 0.16], GW: [0.24, 0.83], PT: [0.52, 0.13], ST: [0.5, 0.46], GQ: [0.53, 0.8], AO: [0.82, 0.2], MZ: [0.82, 0.53], TL: [0.83, 0.86] };

/** O centro de um medalhão, sem o nome sair do ecrã quando a calçada é estreita. */
const dentro = (f: number, W: number) => (W < 760 ? f * W : Math.max(68, Math.min(W - 72, f * W)));

export function Calcada({ escolhido, aoEscolher, sopro }: { escolhido: Luso; aoEscolher: (c: Luso) => void; sopro: React.RefObject<number> }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1366), tela = useRef<HTMLCanvasElement>(null), botoes = useRef<Partial<Record<Luso, HTMLButtonElement | null>>>({}), toque = useRef<{ x: number; y: number; t: number } | null>(null), estreito = W < 760, H = estreito ? 520 : 440, lugares = estreito ? ESTREITO : LARGO;
  useEffect(() => {
    const c = tela.current; if (!c) return; const g = c.getContext("2d", { alpha: false })!, d = Math.min(2, window.devicePixelRatio || 1), lado = estreito ? 10.5 : 13, P = estreito ? 118 : 148, L = estreito ? 250 : 390, quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    c.width = Math.round(W * d); c.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = "#aca79c"; g.fillRect(0, 0, W, H);
    // Um acaso sempre igual: as pedras não mudam de sítio de uma visita para a outra
    let s = 7; const acaso = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const cols = Math.ceil(W / lado) + 1, filas = Math.ceil(H / lado) + 1, canto: [number, number][][] = Array.from({ length: filas + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => [i * lado - lado / 2 + (acaso() - 0.5) * lado * 0.34, j * lado - lado / 2 + (acaso() - 0.5) * lado * 0.34] as [number, number]));
    const pedras = Array.from({ length: filas * cols }, (_, k) => { const i = k % cols, j = Math.floor(k / cols), q = [canto[j][i], canto[j][i + 1], canto[j + 1][i + 1], canto[j + 1][i]], x = (q[0][0] + q[2][0]) / 2, y = (q[0][1] + q[2][1]) / 2, m = 0.9; return { x, y, q: q.map(([a, b]) => [x + (a - x) * m, y + (b - y) * m]), claro: acaso(), escuro: acaso(), b: -1, antes: -1 }; });
    const onda = (x: number, t: number, a: number) => Math.sin((x / L) * 2 * Math.PI + t) * P * a;
    let quadro = 0, visivel = false, t = 0, ultimo = 0, forca = 0;
    const desenhar = (agora: number) => {
      quadro = visivel && !quieto ? requestAnimationFrame(desenhar) : 0; const dt = ultimo ? Math.min(0.06, (agora - ultimo) / 1000) : 0; if (ultimo && agora - ultimo < 30 && !quieto) return; ultimo = agora;
      forca += ((sopro.current ?? 0) - forca) * Math.min(1, dt * 3); t += dt * (0.42 + forca * 0.9); const a = 0.4 + forca * 0.16, q = toque.current, raio = q ? (agora - q.t) * 0.42 : 0; if (q && raio > W * 0.9) toque.current = null;
      for (const p of pedras) {
        const f = (p.y + onda(p.x, t, a)) / P; let preta = f - Math.floor(f) < 0.5;
        if (q) { const r = Math.hypot(p.x - q.x, p.y - q.y); if (r < raio && r > raio - 46) preta = !preta; }
        const alvo = preta ? 1 : 0; p.b = p.b < 0 || quieto ? alvo : p.b + (alvo - p.b) * Math.min(1, dt * 11); const b = Math.round(p.b * 12);
        if (b === p.antes) continue; p.antes = b; // só se pintam as pedras que mudaram
        const k = b / 12, v = Math.round((232 + p.claro * 20) * (1 - k) + (26 + p.escuro * 24) * k); g.fillStyle = `rgb(${v},${v - Math.round(3 * (1 - k))},${v - Math.round(9 * (1 - k)) + Math.round(4 * k)})`;
        g.beginPath(); p.q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill();
      }
      ORDEM.forEach((iso) => { const el = botoes.current[iso]; if (!el) return; const [fx, fy] = lugares[iso], x = dentro(fx, W); el.style.transform = `translate(${x.toFixed(1)}px, ${(fy * H - onda(x, t, a) * 0.2).toFixed(1)}px) translate(-50%, -50%) rotate(${(-Math.cos((x / L) * 2 * Math.PI + t) * (4 + forca * 9)).toFixed(2)}deg)`; });
    };
    const io = new IntersectionObserver(([x]) => { visivel = x.isIntersecting; if (visivel && !quadro) { ultimo = 0; quadro = requestAnimationFrame(desenhar); } }); io.observe(c);
    return () => { cancelAnimationFrame(quadro); io.disconnect(); };
  }, [W, H, estreito, lugares, sopro]);
  return (
    <div className="lu-calcada" ref={caixa} style={{ height: H }} role="radiogroup" aria-label="País">
      <canvas ref={tela} aria-hidden="true" style={{ width: W, height: H }} />
      {ORDEM.map((iso) => <button key={iso} ref={(el) => { botoes.current[iso] = el; }} type="button" role="radio" aria-checked={iso === escolhido} style={{ transform: `translate(${dentro(lugares[iso][0], W).toFixed(1)}px, ${(lugares[iso][1] * H).toFixed(1)}px) translate(-50%, -50%)` }}
        onClick={() => { toque.current = { x: dentro(lugares[iso][0], W), y: lugares[iso][1] * H, t: performance.now() }; aoEscolher(iso); }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={enderecoBandeira(iso, true)} alt="" width={84} height={84} /><span>{LUSOS[iso].nome}</span></button>)}
    </div>
  );
}
