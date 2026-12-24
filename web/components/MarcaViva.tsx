"use client";

import { useEffect, useRef } from "react";

import { Marca } from "./Marca";

/**
 * O símbolo do site com a animação do logótipo: a fronteira, depois a costa, depois as ilhas.
 * Usado no cabeçalho, ao lado do título da página inicial e na página Sobre.
 *
 * A animação só começa depois de a página acabar de carregar e de o navegador ficar livre: com
 * a página ainda a montar-se, o traço avançava aos saltos. Até lá o símbolo fica escondido no
 * início da animação (data-vivo marca o arranque, no CSS). Numa mudança de página dentro do
 * site, espera pelo fim da transição da mesma forma. Sem JavaScript, o noscript do layout
 * mostra-o já desenhado; com "reduzir movimento", não há animação.
 */
export function MarcaViva({
  tamanho = 40,
  classe = "",
  className = "",
  como = "span",
}: {
  tamanho?: number;
  /** classe do próprio símbolo (svg) */
  classe?: string;
  /** classe do invólucro */
  className?: string;
  como?: "span" | "div";
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Depois da abertura do site (Intro), o símbolo já foi desenhado ao centro do ecrã: aqui aparece
    // completo, sem se desenhar outra vez
    if (document.documentElement.hasAttribute("data-intro")) {
      el.setAttribute("data-imediato", "");
      el.setAttribute("data-vivo", "");
      return;
    }
    let ativo = true;
    let idle = 0;
    let temporizador = 0;
    const arrancar = () => {
      if (!ativo) return;
      // dois quadros: o estado inicial já está pintado quando a animação começa
      requestAnimationFrame(() => requestAnimationFrame(() => ativo && el.setAttribute("data-vivo", "")));
    };
    // O Safari não tem requestIdleCallback: aí espera um pouco depois do fim do carregamento.
    const temIdle = typeof window.requestIdleCallback === "function";
    const quandoLivre = () => {
      if (temIdle) idle = window.requestIdleCallback(arrancar, { timeout: 700 });
      else temporizador = setTimeout(arrancar, 150) as unknown as number;
    };
    if (document.readyState === "complete") quandoLivre();
    else window.addEventListener("load", quandoLivre, { once: true });
    return () => {
      ativo = false;
      window.removeEventListener("load", quandoLivre);
      if (idle && temIdle) window.cancelIdleCallback(idle);
      if (temporizador) clearTimeout(temporizador);
    };
  }, []);

  const Tag = como as React.ElementType;
  return (
    <Tag ref={ref} className={`marca-viva ${className}`.trim()}>
      <Marca tamanho={tamanho} classe={classe} anima />
    </Tag>
  );
}
