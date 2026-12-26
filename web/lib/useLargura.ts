"use client";

/** A largura de um elemento, medida no navegador e atualizada quando muda (para desenhar os gráficos à medida do ecrã). */
import { useEffect, useRef, useState } from "react";

export function useLargura<T extends HTMLElement>(inicial: number, minimo = 240): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [l, setL] = useState(inicial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setL(Math.max(Math.round(el.clientWidth), minimo));
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, [minimo]);
  return [ref, l];
}
