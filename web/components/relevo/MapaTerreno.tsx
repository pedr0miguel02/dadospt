"use client";

/** O mapa do relevo do continente, pintado de uma grelha de 750 metros com a luz de noroeste. `acima` apaga o que fica abaixo dessa altitude. */
import { useEffect, useRef, useState } from "react";

import { buscar, corAltitude, descodificar, type GrelhaPais, iluminar } from "@/lib/relevo";

export interface Pais { g: GrelhaPais; z: Int16Array; luz: Float32Array }
let pronto: Promise<Pais> | null = null;
export function carregarPais(): Promise<Pais> {
  pronto ??= buscar<GrelhaPais>("/dados/relevo/pais.json").then((g) => {
    const z = descodificar(g), luz = new Float32Array(z.length), W = g.w;
    for (let j = 1; j < g.h - 1; j++) for (let i = 1; i < W - 1; i++) {
      const k = j * W + i, v = z[k]; if (v < 0) continue;
      const a = (n: number) => (z[n] < 0 ? v : z[n]), dx = (a(k + 1) - a(k - 1)) / (2 * g.c), dy = (a(k + W) - a(k - W)) / (2 * g.c);
      luz[k] = Math.max(-0.42, Math.min(0.34, (dx + dy) * 2.6));
    }
    return { g, z, luz };
  }).catch((e) => { pronto = null; throw e; });
  return pronto;
}
export function usePais(ref: React.RefObject<HTMLElement | null>): Pais | null {
  const [p, setP] = useState<Pais | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    let vivo = true;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); carregarPais().then((x) => vivo && setP(x)).catch(() => {}); } }, { rootMargin: "700px" });
    o.observe(ref.current); return () => { vivo = false; o.disconnect(); };
  }, [ref]);
  return p;
}
/** A caixa do desenho em quilómetros: x de X0 a X0+W, y (para baixo) a partir de -Y1. */
export const CAIXA = { x: -128, y: -278, w: 290.25, h: 580.5 };

export function MapaTerreno({ pais, acima = 0 }: { pais: Pais | null; acima?: number }) {
  const tela = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const t = tela.current, c = t?.getContext("2d");
    if (!t || !c || !pais) return;
    const pintar = () => {
      const { g, z, luz } = pais, im = c.createImageData(g.w, g.h), d = im.data, escuro = document.documentElement.dataset.theme === "dark" || (document.documentElement.dataset.theme !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      const apagado = escuro ? [38, 48, 64] : [226, 232, 241];
      for (let k = 0; k < z.length; k++) {
        if (z[k] < 0) continue;
        const l = 1 + luz[k], q = z[k] >= acima ? corAltitude(Math.max(1, z[k])) : apagado, f = z[k] >= acima ? l : 1 + luz[k] * 0.35;
        d[k * 4] = iluminar(q[0], f); d[k * 4 + 1] = iluminar(q[1], f); d[k * 4 + 2] = iluminar(q[2], f); d[k * 4 + 3] = 255;
      }
      c.putImageData(im, 0, 0);
    };
    pintar();
    const o = new MutationObserver(pintar); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => o.disconnect();
  }, [pais, acima]);
  return <canvas className="rl-terra" ref={tela} width={pais?.g.w ?? 387} height={pais?.g.h ?? 774} data-pronto={pais ? "" : undefined} aria-hidden="true" />;
}
