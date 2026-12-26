"use client";

/**
 * As medalhas penduradas balançam: cada uma é um pêndulo preso ao varão, empurrado pelo rato ou pelo dedo, pelo deslizar da página e pela
 * mudança de lugar (quando a vitrina se arruma de outra forma, a medalha desliza ao longo dos varões e a inércia inclina‑a). As contas só
 * correm enquanto alguma coisa se mexe. Quem pediu menos movimento no aparelho vê as medalhas quietas, no lugar certo.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

import type { Vitrina } from "@/lib/medalhasArrumacao";
import { naVistaLarga } from "@/lib/vistaLarga";

const G = 2700, ATRITO = 0.115, MOLA = 105, TRAVAO = 2 * Math.sqrt(MOLA) * 0.92, PASSO = 1 / 120;
interface Corpo { x: number; y: number; f: number; vx: number; vy: number; vf: number; a: number; w: number; b: number; wb: number; espera: number; empurra: number }

export function usePendulos(v: Vitrina, modo: string) {
  const quadro = useRef<HTMLDivElement>(null), botoes = useRef<(HTMLButtonElement | null)[]>([]), corpos = useRef<Corpo[]>([]), alvo = useRef(v), pedido = useRef(0), modoVisto = useRef(modo);
  const parado = () => naVistaLarga() || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const escrever = useCallback((i: number) => {
    const c = corpos.current[i], b = botoes.current[i]; if (!c || !b) return;
    b.style.transform = `translate3d(${(c.x - alvo.current.D / 2).toFixed(2)}px, ${c.y.toFixed(2)}px, 0) rotate(${c.a.toFixed(4)}rad)`;
    b.style.setProperty("--fita", `${c.f.toFixed(1)}px`); b.style.setProperty("--gira", `${c.b.toFixed(4)}rad`);
  }, []);

  const correr = useCallback(() => {
    if (pedido.current) return;
    let antes = performance.now(), sobra = 0;
    const quadroSeguinte = (t: number) => {
      sobra += Math.min(0.05, (t - antes) / 1000); antes = t;
      const p = alvo.current; let vivos = 0;
      while (sobra >= PASSO) {
        sobra -= PASSO;
        for (let i = 0; i < corpos.current.length; i++) {
          const c = corpos.current[i], l = p.lugares[i]; if (!l) continue;
          if (c.espera > 0) { c.espera -= PASSO; if (c.espera <= 0) { c.w += c.empurra; c.empurra = 0; } }
          const ax = MOLA * (l.x - c.x) - TRAVAO * c.vx, ay = MOLA * (l.y - c.y) - TRAVAO * c.vy, af = MOLA * (l.fita - c.f) - TRAVAO * c.vf;
          c.vx += ax * PASSO; c.x += c.vx * PASSO; c.vy += ay * PASSO; c.y += c.vy * PASSO; c.vf += af * PASSO; c.f += c.vf * PASSO;
          const L = c.f + p.D / 2, w0 = Math.sqrt(G / L);
          c.w += (-(G / L) * Math.sin(c.a) - 2 * ATRITO * w0 * c.w + (ax / L) * 0.55 * Math.cos(c.a)) * PASSO; c.a += c.w * PASSO;
          if (Math.abs(c.a) > 0.85) { c.a = Math.sign(c.a) * 0.85; c.w *= -0.3; }
          c.wb += (-260 * (c.b + c.w * 0.035) - 13 * c.wb) * PASSO; c.b += c.wb * PASSO;
        }
      }
      for (let i = 0; i < corpos.current.length; i++) {
        const c = corpos.current[i], l = p.lugares[i]; if (!l) continue;
        const quieto = c.espera <= 0 && Math.abs(c.w) < 0.02 && Math.abs(c.a) < 0.0025 && Math.abs(l.x - c.x) + Math.abs(l.y - c.y) + Math.abs(l.fita - c.f) < 0.15 && Math.abs(c.vx) + Math.abs(c.vy) < 1.5;
        if (quieto) { c.x = l.x; c.y = l.y; c.f = l.fita; c.vx = c.vy = c.vf = c.a = c.w = c.b = c.wb = 0; } else vivos++;
        escrever(i);
      }
      pedido.current = vivos ? requestAnimationFrame(quadroSeguinte) : 0;
    };
    pedido.current = requestAnimationFrame(quadroSeguinte);
  }, [escrever]);

  // Arrumação nova: as medalhas deslizam para o lugar. Largura nova: vão logo.
  useLayoutEffect(() => {
    alvo.current = v;
    const mudou = modoVisto.current !== modo; modoVisto.current = modo;
    if (!corpos.current.length || !mudou || parado()) { corpos.current = v.lugares.map((l) => ({ x: l.x, y: l.y, f: l.fita, vx: 0, vy: 0, vf: 0, a: 0, w: 0, b: 0, wb: 0, espera: 0, empurra: 0 })); corpos.current.forEach((_, i) => escrever(i)); return; }
    corpos.current.forEach((_, i) => escrever(i)); correr();
  }, [v, modo, escrever, correr]);

  // A entrada (um toque em todas, da esquerda para a direita), o rato ou o dedo e o deslizar da página
  useEffect(() => {
    const q = quadro.current; if (!q || parado()) return;
    let aVista = false, primeira = true, yAntes = window.scrollY, tAntes = performance.now(), ponto: { x: number; y: number; t: number } | null = null;
    const io = new IntersectionObserver(([e]) => {
      aVista = e.isIntersecting; yAntes = window.scrollY; tAntes = performance.now();
      if (aVista && primeira) { primeira = false; corpos.current.forEach((c, i) => { c.espera = 0.01 + (c.x / alvo.current.W) * 0.4; c.empurra = i % 2 ? 2.1 : 2.7; }); correr(); }
    }, { threshold: 0.12 });
    io.observe(q);
    const rolar = () => {
      const t = performance.now(), dv = ((window.scrollY - yAntes) / Math.max(8, t - tAntes)) * 1000; yAntes = window.scrollY; tAntes = t;
      if (!aVista || Math.abs(dv) < 120) return;
      const f = Math.min(1, Math.abs(dv) / 2600) * 0.34; corpos.current.forEach((c, i) => { if (Math.abs(c.w) < 1.7) c.w += (i * 7919) % 2 ? f : -f; }); correr();
    };
    const mexer = (e: PointerEvent) => {
      const r = q.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, t = performance.now(), a = ponto; ponto = { x, y, t };
      if (!a || t - a.t > 120) return;
      const vx = Math.max(-1500, Math.min(1500, ((x - a.x) / Math.max(4, t - a.t)) * 1000)); if (Math.abs(vx) < 60) return;
      let algum = false;
      corpos.current.forEach((c) => { const dy = y - c.y, L = c.f + alvo.current.D; if (dy < 0 || dy > L + 4) return; const eixo = c.x - Math.sin(c.a) * dy, alcance = dy > c.f ? alvo.current.D * 0.52 : 12, toca = Math.min(a.x, x) - alcance < eixo && Math.max(a.x, x) + alcance > eixo; if (!toca) return; c.w += (-(vx / L) * 0.55 * (dy / L) - c.w) * 0.3; algum = true; });
      if (algum) correr();
    };
    const sair = () => { ponto = null; };
    window.addEventListener("scroll", rolar, { passive: true }); q.addEventListener("pointermove", mexer); q.addEventListener("pointerleave", sair);
    return () => { io.disconnect(); window.removeEventListener("scroll", rolar); q.removeEventListener("pointermove", mexer); q.removeEventListener("pointerleave", sair); cancelAnimationFrame(pedido.current); pedido.current = 0; };
  }, [correr]);

  /** Um toque numa medalha. */
  const tocar = useCallback((i: number) => { const c = corpos.current[i]; if (!c || parado()) return; c.w += c.w >= 0 ? 2.6 : -2.6; correr(); }, [correr]);
  return { quadro, botoes, tocar };
}
