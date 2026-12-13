"use client";

/**
 * No telemóvel não há rato para passar por cima de uma barra ou de um ponto, por isso o `title` (ou o <title> de um
 * desenho SVG) nunca aparece. Um toque num elemento com essa dica mostra-a num balão junto ao dedo; outro toque, um
 * deslize ou quatro segundos fecham-no. Com rato fica a dica normal do navegador.
 */
import { useEffect, useRef, useState } from "react";

const INTERATIVO = "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [role='radio'], [role='checkbox'], [role='switch'], [role='option'], [role='slider'], [contenteditable]";

function dicaDe(alvo: Element | null): { el: Element; texto: string } | null {
  if (!alvo || alvo.closest(INTERATIVO)) return null;
  let e: Element | null = alvo;
  for (let nivel = 0; e && nivel < 5 && e !== document.body; nivel++, e = e.parentElement) {
    const t = e.getAttribute("title") || e.getAttribute("data-dica");
    if (t && t.trim()) return { el: e, texto: t.trim() };
    if (e instanceof SVGElement) {
      const filho = Array.from(e.children).find((c) => c.tagName.toLowerCase() === "title");
      if (filho?.textContent?.trim()) return { el: e, texto: filho.textContent.trim() };
    }
    if (e.matches("main, section, article, header, footer, nav, svg")) break;
  }
  return null;
}

export function DicaToque() {
  const [dica, setDica] = useState<{ x: number; y: number; texto: string } | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const marcado = useRef<Element | null>(null);
  const relogio = useRef<number | null>(null);

  useEffect(() => {
    const fechar = () => {
      setDica(null);
      marcado.current?.removeAttribute("data-tocado");
      marcado.current = null;
      if (relogio.current) window.clearTimeout(relogio.current);
    };
    const baixo = (e: PointerEvent) => {
      inicio.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY };
    };
    const cima = (e: PointerEvent) => {
      const i = inicio.current;
      inicio.current = null;
      if (!i || Math.hypot(e.clientX - i.x, e.clientY - i.y) > 10) return;
      const d = dicaDe(e.target as Element);
      if (!d) { fechar(); return; }
      if (marcado.current === d.el) { fechar(); return; }
      marcado.current?.removeAttribute("data-tocado");
      d.el.setAttribute("data-tocado", "");
      marcado.current = d.el;
      setDica({ x: e.clientX, y: e.clientY, texto: d.texto });
      if (relogio.current) window.clearTimeout(relogio.current);
      relogio.current = window.setTimeout(fechar, 4000);
    };
    document.addEventListener("pointerdown", baixo, { passive: true });
    document.addEventListener("pointerup", cima, { passive: true });
    window.addEventListener("scroll", fechar, { passive: true });
    window.addEventListener("resize", fechar);
    return () => {
      document.removeEventListener("pointerdown", baixo);
      document.removeEventListener("pointerup", cima);
      window.removeEventListener("scroll", fechar);
      window.removeEventListener("resize", fechar);
      fechar();
    };
  }, []);

  // O balão não sai do ecrã: encosta-se à margem e, se não couber por cima do dedo, vai para baixo
  useEffect(() => {
    const el = caixa.current;
    if (!el || !dica) return;
    const r = el.getBoundingClientRect();
    const largura = document.documentElement.clientWidth;
    const meio = Math.min(Math.max(dica.x, r.width / 2 + 8), largura - r.width / 2 - 8);
    el.style.left = `${meio}px`;
    if (dica.y - r.height - 22 < 8) el.setAttribute("data-baixo", ""); else el.removeAttribute("data-baixo");
    el.style.visibility = "visible";
  }, [dica]);

  if (!dica) return null;
  return (
    <div ref={caixa} className="dica-toque" aria-hidden="true" style={{ left: dica.x, top: dica.y, visibility: "hidden" }}>
      {dica.texto}
    </div>
  );
}
