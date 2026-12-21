"use client";

/**
 * Um número que muda de valor desliza do antigo para o novo (meio segundo, a abrandar no fim),
 * em vez de saltar. Com "reduzir movimento" ligado, muda de uma vez.
 */
import { useEffect, useRef, useState } from "react";

export function useAnimado(alvo: number, duracao = 520): number {
  const [valor, setValor] = useState(alvo);
  const atual = useRef(alvo);
  useEffect(() => {
    const de = atual.current;
    if (de === alvo || !Number.isFinite(de) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      atual.current = alvo;
      setValor(alvo);
      return;
    }
    let pedido = 0;
    const t0 = performance.now();
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / duracao);
      const v = de + (alvo - de) * (1 - Math.pow(1 - k, 3));
      atual.current = v;
      setValor(v);
      if (k < 1) pedido = requestAnimationFrame(passo);
    };
    pedido = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(pedido);
  }, [alvo, duracao]);
  return valor;
}

/** O mesmo para uma lista de números do mesmo tamanho (as formas de um gráfico deslizam para a nova posição). */
export function useAnimadoLista(alvo: number[], duracao = 480): number[] {
  const [valores, setValores] = useState(alvo);
  const atual = useRef(alvo);
  useEffect(() => {
    const de = atual.current;
    if (de === alvo) return;
    if (de.length !== alvo.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      atual.current = alvo;
      setValores(alvo);
      return;
    }
    let pedido = 0;
    const t0 = performance.now();
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / duracao);
      const q = 1 - Math.pow(1 - k, 3);
      const v = k < 1 ? alvo.map((a, i) => de[i] + (a - de[i]) * q) : alvo;
      atual.current = v;
      setValores(v);
      if (k < 1) pedido = requestAnimationFrame(passo);
    };
    pedido = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(pedido);
  }, [alvo, duracao]);
  return valores.length === alvo.length ? valores : alvo;
}
