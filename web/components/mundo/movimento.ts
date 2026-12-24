"use client";

/**
 * O movimento da página Portugal no mundo: listas que se reordenam a deslizar (cada linha vai da posição
 * antiga para a nova), números que contam até ao valor e peças que só se animam quando entram no ecrã.
 * Com "reduzir movimento" ligado, tudo muda de uma vez.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const CURVA = "cubic-bezier(0.22, 1, 0.36, 1)";
export const semMovimento = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * As linhas com data-flip="chave" dentro do contentor deslizam da posição antiga para a nova sempre que
 * `assinatura` muda; as que aparecem de novo entram a desvanecer, com um pequeno atraso entre elas.
 */
export function useFlip(contentor: React.RefObject<HTMLElement | null>, assinatura: string) {
  const antes = useRef<Map<string, number>>(new Map());
  const primeira = useRef(true);
  useLayoutEffect(() => {
    const el = contentor.current;
    if (!el) return;
    const linhas = [...el.querySelectorAll<HTMLElement>("[data-flip]")];
    const agora = new Map<string, number>();
    for (const l of linhas) agora.set(l.dataset.flip!, l.getBoundingClientRect().top);
    if (!primeira.current && !semMovimento()) {
      let novas = 0;
      for (const l of linhas) {
        const k = l.dataset.flip!;
        const de = antes.current.get(k);
        const para = agora.get(k)!;
        if (de === undefined) {
          l.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: Math.min(novas++, 12) * 28, easing: CURVA, fill: "backwards" });
        } else if (Math.abs(de - para) > 1) {
          l.animate([{ transform: `translateY(${de - para}px)` }, { transform: "none" }], { duration: 640, easing: CURVA });
        }
      }
    }
    primeira.current = false;
    antes.current = agora;
  }, [contentor, assinatura]);
}

/** Um número que conta desde zero até ao valor sempre que `chave` muda (e desliza quando só o valor muda). */
export function useContagem(alvo: number, chave: string, ativo = true, duracao = 900): number {
  const [valor, setValor] = useState(ativo ? alvo : 0);
  const atual = useRef(ativo ? alvo : 0);
  const chaveAntes = useRef<string | null>(null);
  useEffect(() => {
    if (!ativo) return;
    const nova = chaveAntes.current !== chave;
    chaveAntes.current = chave;
    const de = nova ? 0 : atual.current;
    if (de === alvo || semMovimento()) { atual.current = alvo; setValor(alvo); return; }
    let pedido = 0;
    const t0 = performance.now();
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / duracao);
      const v = de + (alvo - de) * (1 - Math.pow(1 - k, 4));
      atual.current = v;
      setValor(k < 1 ? v : alvo);
      if (k < 1) pedido = requestAnimationFrame(passo);
    };
    pedido = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(pedido);
  }, [alvo, chave, ativo, duracao]);
  return valor;
}

/** Passa a verdadeiro (de vez) quando o elemento entra no ecrã. */
/** O elemento já esteve a menos de ~um ecrã de distância? (Para só fazer as contas e desenhar perto do ecrã.) */
export function usePerto<T extends HTMLElement>(ref: React.RefObject<T | null>): boolean {
  const [perto, setPerto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || perto) return;
    if (!("IntersectionObserver" in window)) { setPerto(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setPerto(true); io.disconnect(); } }, { rootMargin: "700px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, perto]);
  return perto;
}

export function useVisivel<T extends HTMLElement>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || visivel) return;
    if (!("IntersectionObserver" in window)) { setVisivel(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setVisivel(true); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [visivel]);
  return [ref, visivel];
}
