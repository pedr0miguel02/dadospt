"use client";

/** Fica verdadeiro quando o elemento aparece no ecrã pela primeira vez (para o gráfico se desenhar à frente de quem lê). */
import { useEffect, useRef, useState } from "react";

export function useVisto<T extends Element>(quanto = 0.25): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null), [visto, setVisto] = useState(false);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: quanto });
    io.observe(c); return () => io.disconnect();
  }, [quanto]);
  return [ref, visto];
}
