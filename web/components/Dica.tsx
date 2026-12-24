"use client";

/**
 * O valor junto ao cursor, em todo o site. Qualquer marca de um gráfico ou de um mapa com `data-dica`, `title`, <title> ou
 * aria-label mostra um balão ao lado do rato, que o acompanha; no telemóvel, um toque mostra-o junto ao dedo. O texto
 * «Nome: valor» separa-se em duas linhas; com mais linhas (\n), cada uma fica na sua.
 *
 * Os componentes com balão próprio marcam-se com data-sem-dica.
 */
import { useEffect, useRef } from "react";

const INTERATIVO = "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [role='radio'], [role='checkbox'], [role='switch'], [role='option'], [role='slider'], [contenteditable]";
const FIM = "main, section, article, header, footer, nav, ol, ul, table, tbody, form, figure";

function textoDe(e: Element): string | null {
  const proprio = e.getAttribute("data-dica");
  if (proprio?.trim()) return proprio.trim();
  // O title passa para data-dica, para o navegador não mostrar também o dele
  const t = e.getAttribute("title");
  if (t?.trim() && !e.matches("abbr")) { e.setAttribute("data-dica", t.trim()); e.removeAttribute("title"); return t.trim(); }
  if (e instanceof SVGElement && e.tagName !== "svg") {
    const filho = [...e.children].find((c) => c.tagName.toLowerCase() === "title");
    if (filho?.textContent?.trim()) { const x = filho.textContent.trim(); e.setAttribute("data-dica", x); filho.remove(); return x; }
    const r = e.getAttribute("aria-label");
    if (r?.trim() && e.tagName !== "g") return r.trim();
    if (r?.trim() && e.tagName === "g" && !e.querySelector("[aria-label]")) return r.trim();
  }
  return null;
}

function dicaDe(alvo: Element | null): { el: Element; texto: string } | null {
  if (!alvo || alvo.closest("[data-sem-dica]")) return null;
  let e: Element | null = alvo;
  for (let n = 0; e && n < 6 && e !== document.body; n++, e = e.parentElement) {
    const t = textoDe(e);
    if (t) return { el: e, texto: t };
    if (e.tagName === "svg" || e.matches(FIM)) break;
  }
  return null;
}

/** Outro balão à vista no mesmo desenho: o componente já mostra o valor. */
function temOutro(el: Element): boolean {
  const casa = el.closest(".mapa-zoom, figure, .explorador, [data-grafico]") ?? el.closest("svg")?.parentElement;
  return !!casa && [...casa.querySelectorAll<HTMLElement>('[class*="dica"]')].some((d) => { const e = getComputedStyle(d); return d.offsetWidth > 0 && /absolute|fixed/.test(e.position) && e.visibility !== "hidden" && e.opacity !== "0"; });
}

export function Dica() {
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = caixa.current!;
    let atual: Element | null = null, porToque = false, relogio = 0, pedido = 0;
    let inicio: { x: number; y: number } | null = null;
    const fechar = () => {
      if (!atual) return;
      atual.removeAttribute("data-tocado");
      atual = null; porToque = false;
      delete c.dataset.visivel;
      window.clearTimeout(relogio);
    };
    const escrever = (t: string) => {
      const linhas = t.split("\n");
      const m = linhas.length === 1 ? /^(.{1,90}?):\s+(.+)$/.exec(t) : null;
      const partes = m ? [m[1], m[2]] : linhas;
      c.replaceChildren(...partes.map((x, i) => { const el = document.createElement(i === (m ? 1 : 0) ? "b" : "span"); el.textContent = x; return el; }));
    };
    const por = (x: number, y: number) => {
      const w = c.offsetWidth, h = c.offsetHeight, L = document.documentElement.clientWidth;
      const px = Math.min(Math.max(x - w / 2, 8), L - w - 8);
      const cima = y - h - 16;
      c.style.translate = `${Math.round(px)}px ${Math.round(cima < 8 ? y + 24 : cima)}px`;
    };
    const rato = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || pedido) return;
      const { clientX, clientY, target, buttons } = e;
      pedido = requestAnimationFrame(() => {
        pedido = 0;
        if (buttons) { if (!porToque) fechar(); return; }
        const d = dicaDe(target as Element);
        if (!d) { if (!porToque) fechar(); return; }
        if (d.el !== atual || c.dataset.texto !== d.texto) {
          if (temOutro(d.el)) { fechar(); return; }
          atual = d.el; porToque = false;
          c.dataset.texto = d.texto;
          escrever(d.texto);
        }
        por(clientX, clientY);
        c.dataset.visivel = "";
      });
    };
    const baixo = (e: PointerEvent) => { inicio = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY }; };
    const cima = (e: PointerEvent) => {
      const i = inicio;
      inicio = null;
      if (!i || Math.hypot(e.clientX - i.x, e.clientY - i.y) > 10) return;
      const alvo = e.target as Element;
      const naMarca = alvo instanceof SVGElement && alvo.tagName !== "svg" && !alvo.closest("a, button");
      const d = alvo.closest(INTERATIVO) && !naMarca ? null : dicaDe(alvo);
      if (!d || d.el === atual || temOutro(d.el)) { fechar(); return; }
      fechar();
      atual = d.el; porToque = true;
      d.el.setAttribute("data-tocado", "");
      c.dataset.texto = d.texto;
      escrever(d.texto);
      por(e.clientX, e.clientY);
      c.dataset.visivel = "";
      relogio = window.setTimeout(fechar, 4500);
    };
    const foco = (e: FocusEvent) => {
      const el = e.target as Element;
      if (!(el instanceof SVGElement) || !el.matches(":focus-visible")) return;
      const d = dicaDe(el);
      if (!d || temOutro(d.el)) return;
      const r = el.getBoundingClientRect();
      atual = d.el; porToque = true; c.dataset.texto = d.texto; escrever(d.texto); por(r.left + r.width / 2, r.top); c.dataset.visivel = "";
    };
    document.addEventListener("pointermove", rato, { passive: true });
    document.addEventListener("pointerdown", baixo, { passive: true });
    document.addEventListener("pointerup", cima, { passive: true });
    document.addEventListener("focusin", foco);
    document.addEventListener("focusout", fechar);
    document.addEventListener("mouseleave", fechar);
    window.addEventListener("scroll", fechar, { passive: true });
    window.addEventListener("resize", fechar);
    return () => {
      cancelAnimationFrame(pedido); window.clearTimeout(relogio);
      document.removeEventListener("pointermove", rato); document.removeEventListener("pointerdown", baixo); document.removeEventListener("pointerup", cima);
      document.removeEventListener("focusin", foco); document.removeEventListener("focusout", fechar); document.removeEventListener("mouseleave", fechar);
      window.removeEventListener("scroll", fechar); window.removeEventListener("resize", fechar);
    };
  }, []);
  return <div ref={caixa} className="dica-cursor" aria-hidden="true" />;
}
