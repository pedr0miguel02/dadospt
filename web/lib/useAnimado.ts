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
      const k = duracao ? Math.min(1, (t - t0) / duracao) : 1;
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
export function useAnimadoLista(alvo: number[], duracao = 480, suave = false): number[] {
  const [valores, setValores] = useState(alvo);
  const atual = useRef(alvo);
  // Só recomeça quando os números mudam mesmo: a lista pode ser outra a cada desenho, com os mesmos valores
  const chave = alvo.join();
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
      const k = duracao ? Math.min(1, (t - t0) / duracao) : 1;
      // Suave: começa devagar e acaba devagar (as mudanças longas); senão, arranca logo e abranda no fim
      const q = suave ? (k < 0.5 ? 4 * k ** 3 : 1 - Math.pow(-2 * k + 2, 3) / 2) : 1 - Math.pow(1 - k, 3);
      const v = k < 1 ? alvo.map((a, i) => de[i] + (a - de[i]) * q) : alvo;
      atual.current = v;
      setValores(v);
      if (k < 1) pedido = requestAnimationFrame(passo);
    };
    pedido = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(pedido);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, duracao, suave]);
  return valores.length === alvo.length ? valores : alvo;
}
