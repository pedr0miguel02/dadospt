"use client";

/**
 * A altura real da barra de cima (muda com a largura do ecrã e com o que cabe numa linha), em
 * --cabecalho-real: as barras fixas ao descer (filtros das eleições, índice das páginas) ficam
 * encostadas a ela, sem espaço pelo meio.
 */
import { useEffect } from "react";

export function AlturaCabecalho() {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".cabecalho");
    if (!el) return;
    const raiz = document.documentElement;
    const medir = () => raiz.style.setProperty("--cabecalho-real", `${Math.floor(el.getBoundingClientRect().height)}px`);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return null;
}
