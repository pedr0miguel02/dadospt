"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

type Tema = "claro" | "escuro";

function temaAtual(): Tema {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "escuro" : "claro";
}

/**
 * Modo claro ou escuro (só estes dois). Na primeira visita segue o sistema;
 * depois fica a escolha do leitor, guardada só neste browser.
 * A troca abre-se em círculo a partir do botão; sem suporte, as cores mudam
 * suavemente; com "movimento reduzido", muda logo.
 */
export function TrocaTema() {
  const [tema, setTema] = useState<Tema>("claro");
  useEffect(() => setTema(temaAtual()), []);

  function aplicar(t: Tema) {
    document.documentElement.setAttribute("data-theme", t === "escuro" ? "dark" : "light");
    try { localStorage.setItem("tema", t); } catch {}
    flushSync(() => setTema(t));
  }

  function alternar(e: React.MouseEvent<HTMLButtonElement>) {
    const novo: Tema = temaAtual() === "escuro" ? "claro" : "escuro";
    const html = document.documentElement;
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduzido) return aplicar(novo);

    if (!document.startViewTransition) {
      html.classList.add("tema-suave");
      aplicar(novo);
      window.setTimeout(() => html.classList.remove("tema-suave"), 600);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    html.classList.add("tema-a-mudar");
    const t = document.startViewTransition(() => aplicar(novo));
    t.ready.then(() => {
      html.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        { duration: 720, easing: "cubic-bezier(0.65, 0, 0.25, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    }).catch(() => {});
    t.finished.finally(() => html.classList.remove("tema-a-mudar"));
  }

  const destino = tema === "escuro" ? "claro" : "escuro";
  return (
    <button
      type="button"
      className="troca-tema"
      data-tema={tema}
      onClick={alternar}
      aria-label={`Mudar para o modo ${destino}`}
      title={`Mudar para o modo ${destino}`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <mask id="lua-mascara">
          <rect width="24" height="24" fill="white" />
          <circle className="lua-sombra" cx="16.5" cy="7.5" r="7.5" fill="black" />
        </mask>
        <g mask="url(#lua-mascara)">
          <circle className="sol-nucleo" cx="12" cy="12" r="5" fill="currentColor" />
        </g>
        <g className="sol-raios" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7" />
        </g>
      </svg>
    </button>
  );
}

/** Corre antes de pintar a página: a escolha guardada ou, na primeira visita, a do sistema. */
export const SCRIPT_TEMA = `(function(){var t=null;try{t=localStorage.getItem("tema")}catch(e){}if(t!=="claro"&&t!=="escuro"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"escuro":"claro"}document.documentElement.setAttribute("data-theme",t==="escuro"?"dark":"light")})()`;
