"use client";

import { useEffect, useRef, useState } from "react";

const GESTOS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
/** Os gráficos por onde se passa podem mudar de altura a caminho da secção: quando a página pára, põe-se a secção no lugar, e outra vez se a altura ainda mudar. */
function firmar(id: string) {
  const acertar = () => document.getElementById(id)?.scrollIntoView({ behavior: "instant", block: "start" });
  const olho = new ResizeObserver(acertar), chegou = () => { window.removeEventListener("scrollend", chegou); clearTimeout(espera); olho.observe(document.body); fim = setTimeout(parar, 1500); };
  let fim: ReturnType<typeof setTimeout> | undefined;
  const espera = setTimeout(chegou, 1600), parar = () => { olho.disconnect(); clearTimeout(espera); clearTimeout(fim); window.removeEventListener("scrollend", chegou); GESTOS.forEach((g) => window.removeEventListener(g, parar)); };
  window.addEventListener("scrollend", chegou);
  GESTOS.forEach((g) => window.addEventListener(g, parar, { passive: true }));
}

/**
 * Índice da página do indicador, fixo no topo ao descer: mostra em que secção se
 * está (a última cujo título já passou o topo do ecrã) e leva a qualquer outra.
 * Quando o título da página sai do ecrã, o nome do indicador aparece no início da
 * barra, para se saber sempre o que se está a ver (e leva de volta ao topo).
 */
export function NavLocal({ seccoes, titulo }: { seccoes: { id: string; rotulo: string }[]; titulo?: string }) {
  const [atual, setAtual] = useState(seccoes[0]?.id);
  const [comTitulo, setComTitulo] = useState(false);

  useEffect(() => {
    const h1 = document.querySelector(".indicador-cabeca h1, .concelho-titulo h1");
    if (!titulo || !h1) return;
    // A margem de cima desconta o cabeçalho fixo: o título conta como fora do ecrã quando fica por baixo dele.
    const obs = new IntersectionObserver(
      ([e]) => setComTitulo(!e.isIntersecting && e.boundingClientRect.top < 120),
      { rootMargin: "-120px 0px 0px 0px" },
    );
    obs.observe(h1);
    return () => obs.disconnect();
  }, [titulo]);

  useEffect(() => {
    let pedido = 0;
    const medir = () => {
      pedido = 0;
      const limite = 180;
      let escolhida = seccoes[0]?.id;
      for (const s of seccoes) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= limite) escolhida = s.id;
      }
      // No fundo da página, a última secção conta como atual mesmo que seja curta
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) escolhida = seccoes[seccoes.length - 1]?.id;
      setAtual(escolhida);
    };
    const aoRolar = () => { if (!pedido) pedido = requestAnimationFrame(medir); };
    medir();
    window.addEventListener("scroll", aoRolar, { passive: true });
    window.addEventListener("resize", aoRolar);
    return () => {
      window.removeEventListener("scroll", aoRolar);
      window.removeEventListener("resize", aoRolar);
      if (pedido) cancelAnimationFrame(pedido);
    };
  }, [seccoes]);

  // Com muitas secções, a lista anda para o lado para a secção atual ficar à vista (sem mexer na página)
  const lista = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const ul = lista.current, a = ul?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!ul || !a || ul.scrollWidth <= ul.clientWidth) return;
    const c = ul.getBoundingClientRect(), b = a.getBoundingClientRect();
    ul.scrollTo({ left: ul.scrollLeft + b.left - c.left - (c.width - b.width) / 2, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [atual]);

  if (seccoes.length < 2) return null;
  return (
    <nav className="nav-local" aria-label="Nesta página" data-titulo={comTitulo || undefined}>
      {titulo && (
        <button
          type="button"
          className="nav-local-titulo"
          inert={!comTitulo}
          title="Voltar ao início da página"
          onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
        >
          {titulo}
        </button>
      )}
      <ul ref={lista}>
        {seccoes.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`} onClick={() => firmar(s.id)} aria-current={atual === s.id ? "location" : undefined}>{s.rotulo}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
