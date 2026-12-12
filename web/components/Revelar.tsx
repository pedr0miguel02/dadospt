"use client";

import { useEffect, useRef } from "react";

/**
 * Marca o bloco quando entra no ecrã pela primeira vez (data-visto), para as animações de
 * entrada feitas no CSS. O estado escondido só se aplica depois de o JavaScript arrancar
 * (data-pronto): sem JavaScript, ou com "reduzir movimento", vê-se logo o estado final.
 */
export function Revelar({
  como = "div",
  className,
  limiar = 0.2,
  children,
  ...resto
}: {
  como?: "div" | "section" | "ol" | "ul" | "figure";
  className?: string;
  limiar?: number;
  children: React.ReactNode;
} & React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.setAttribute("data-visto", "");
      return;
    }
    el.setAttribute("data-pronto", "");
    const io = new IntersectionObserver(
      (e) => {
        if (!e[0].isIntersecting) return;
        io.disconnect();
        requestAnimationFrame(() => el.setAttribute("data-visto", ""));
      },
      { threshold: limiar },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [limiar]);

  const Tag = como as React.ElementType;
  return (
    <Tag ref={ref} className={className} {...resto}>
      {children}
    </Tag>
  );
}
