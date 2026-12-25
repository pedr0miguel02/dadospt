"use client";

/** Um hino de cada vez: quem começa a tocar cala os outros. O tempo segue o relógio do som, e não o do ecrã. */
import { useCallback, useEffect, useRef, useState } from "react";

let aTocar: HTMLAudioElement | null = null;

export function useHino(ficheiro: string, aoAndar?: (segundos: number) => void) {
  const som = useRef<HTMLAudioElement | null>(null), quadro = useRef(0), anda = useRef(aoAndar), qual = useRef(ficheiro), [toca, setToca] = useState(false), [falhou, setFalhou] = useState(false);
  useEffect(() => { anda.current = aoAndar; });
  const segue = useCallback(() => { const a = som.current; if (!a) return; anda.current?.(a.currentTime); if (!a.paused) quadro.current = requestAnimationFrame(segue); }, []);
  const elemento = useCallback(() => {
    if (som.current) return som.current; const a = new Audio(); a.preload = "none"; som.current = a;
    a.addEventListener("playing", () => { setToca(true); cancelAnimationFrame(quadro.current); quadro.current = requestAnimationFrame(segue); });
    a.addEventListener("pause", () => { setToca(false); if (aTocar === a) aTocar = null; }); a.addEventListener("ended", () => { a.currentTime = 0; anda.current?.(0); setToca(false); }); a.addEventListener("error", () => { if (a.src) { setFalhou(true); setToca(false); } });
    return a;
  }, [segue]);
  const tocar = useCallback((f = qual.current, de?: number) => {
    const a = elemento(), nome = new URL(f, window.location.href).href; setFalhou(false); if (a.src !== nome) { a.src = f; qual.current = f; } if (de !== undefined) a.currentTime = de;
    if (aTocar && aTocar !== a) aTocar.pause(); aTocar = a; setToca(true); a.play().catch((e: unknown) => { setToca(false); if (!(e instanceof DOMException && e.name === "AbortError")) setFalhou(true); });
  }, [elemento]);
  const parar = useCallback(() => { som.current?.pause(); setToca(false); }, []);
  /** Outro hino: se já se ouvia um, passa logo a este. */
  const mudar = useCallback((f: string) => { qual.current = f; const a = som.current; if (a && !a.paused) { tocar(f, 0); return; } if (a?.src) { a.removeAttribute("src"); a.load(); } anda.current?.(0); }, [tocar]);
  const ir = useCallback((s: number) => { const a = som.current; if (a?.src && a.readyState > 0) { a.currentTime = s; anda.current?.(s); if (a.paused) tocar(); } else tocar(qual.current, s); }, [tocar]);
  useEffect(() => { const esconde = () => { if (document.hidden) som.current?.pause(); }; document.addEventListener("visibilitychange", esconde); return () => { document.removeEventListener("visibilitychange", esconde); cancelAnimationFrame(quadro.current); som.current?.pause(); som.current = null; }; }, []);
  return { toca, falhou, tocar, parar, mudar, ir };
}
