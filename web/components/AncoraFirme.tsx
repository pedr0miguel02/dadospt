"use client";

/**
 * Quem abre uma ligação para uma secção (#votacoes, #lu-mapa) fica nela. O navegador salta para lá mal a página abre, mas os gráficos de cima só ganham
 * a altura certa a seguir e empurram a secção para baixo: durante os primeiros segundos, a cada mudança de altura, volta‑se a pôr a secção no lugar.
 * Pára assim que a pessoa mexe na página, e não faz nada quando se volta atrás ou se recarrega, porque aí o navegador repõe o sítio onde se estava.
 */
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const GESTOS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

export function AncoraFirme() {
  const caminho = usePathname(), primeira = useRef(true), voltou = useRef(false);
  useEffect(() => { const f = () => { voltou.current = true; }; window.addEventListener("popstate", f); return () => window.removeEventListener("popstate", f); }, []);
  useEffect(() => {
    const abriu = primeira.current, atras = voltou.current;
    primeira.current = false; voltou.current = false;
    let id = ""; try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { /* endereço mal escrito */ }
    const tipo = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    if (!id || atras || (abriu && tipo !== undefined && tipo !== "navigate")) return;
    const acertar = () => document.getElementById(id)?.scrollIntoView({ behavior: "instant", block: "start" });
    const olho = new ResizeObserver(acertar), parar = () => { olho.disconnect(); clearTimeout(fim); GESTOS.forEach((g) => window.removeEventListener(g, parar)); }, fim = setTimeout(() => parar(), 6000);
    GESTOS.forEach((g) => window.addEventListener(g, parar, { passive: true }));
    olho.observe(document.body);
    return parar;
  }, [caminho]);
  return null;
}
