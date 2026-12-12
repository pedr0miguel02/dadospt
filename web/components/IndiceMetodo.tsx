"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Índice da página de metodologia: numera os capítulos, marca o capítulo em que se
 * está (uma barra desliza até ele) e mostra quanto da página já foi lido. A
 * passagem entre capítulos faz-se com rolagem suave (CSS), exceto com "reduzir
 * movimento".
 */
export function IndiceMetodo({
  capitulos,
  contagem,
  titulo = "Nesta página",
}: {
  capitulos: { id: string; rotulo: string }[];
  /** Em vez do número do capítulo, mostra quantos itens tem cada um (FAQs). */
  contagem?: Record<string, number>;
  titulo?: string;
}) {
  const [atual, setAtual] = useState(capitulos[0]?.id);
  const [progresso, setProgresso] = useState(0);
  const lista = useRef<HTMLOListElement>(null);
  const [barra, setBarra] = useState<{ y: number; h: number } | null>(null);

  useEffect(() => {
    let pedido = 0;
    const medir = () => {
      pedido = 0;
      let escolhido = capitulos[0]?.id;
      for (const c of capitulos) {
        const el = document.getElementById(c.id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.32) escolhido = c.id;
      }
      const fim = document.documentElement.scrollHeight - window.innerHeight;
      if (window.scrollY >= fim - 4) escolhido = capitulos[capitulos.length - 1]?.id;
      setAtual(escolhido);
      const primeiro = document.getElementById(capitulos[0]?.id ?? "");
      const ultimo = document.getElementById(capitulos[capitulos.length - 1]?.id ?? "");
      if (primeiro && ultimo) {
        const ini = primeiro.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.32;
        const fimTexto = ultimo.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
        setProgresso(Math.min(1, Math.max(0, (window.scrollY - ini) / Math.max(1, fimTexto - ini))));
      }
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
  }, [capitulos]);

  // Posição da barra que marca o capítulo atual
  useEffect(() => {
    const a = lista.current?.querySelector<HTMLAnchorElement>(`a[href="#${atual}"]`);
    if (a) setBarra({ y: a.offsetTop, h: a.offsetHeight });
  }, [atual]);

  return (
    <nav className="metodo-indice" aria-label="Capítulos">
      <p className="metodo-indice-titulo">{titulo}</p>
      <div className="metodo-indice-trilho" style={{ "--progresso": progresso } as React.CSSProperties}>
        {barra && <span className="metodo-indice-barra" style={{ transform: `translateY(${barra.y}px)`, height: barra.h }} aria-hidden="true" />}
        <ol ref={lista}>
          {capitulos.map((c, i) => (
            <li key={c.id}>
              <a href={`#${c.id}`} aria-current={atual === c.id ? "location" : undefined}>
                {!contagem && <span className="metodo-indice-num">{i + 1}</span>}
                {c.rotulo}
                {contagem && <span className="metodo-indice-conta">{contagem[c.id] ?? 0}</span>}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
