"use client";

/** O texto de um retângulo só aparece quando cabe inteiro: sai primeiro a última parte (ou, com `fim`, tudo menos ela) e, se nem assim couber, sai tudo. */
import { useLayoutEffect, useRef, type ReactNode } from "react";

export function Cabe({ children, fim = false }: { children: ReactNode; fim?: boolean }) {
  const caixa = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = caixa.current; if (!el) return;
    const ver = () => {
      const partes = [...el.children] as HTMLElement[], cabe = () => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1;
      partes.forEach((p) => { p.style.display = ""; });
      if (fim && !cabe()) partes.slice(0, -1).forEach((p) => { p.style.display = "none"; });
      for (let i = partes.length - 1; i >= 0 && !cabe(); i--) partes[i].style.display = "none";
    };
    ver();
    const ro = new ResizeObserver(ver); ro.observe(el); return () => ro.disconnect();
  });
  return <span ref={caixa}>{children}</span>;
}
