"use client";

/**
 * Abertura do site: na primeira visita de cada sessão à página inicial, o símbolo desenha-se ao
 * centro, sobre um fundo limpo, com o nome por baixo; depois o fundo desaparece e o símbolo voa
 * para o lugar do símbolo grande da página, que fica já desenhado (não se desenha duas vezes).
 *
 * Quem decide se a abertura aparece é o SCRIPT_INTRO, no <head>, antes de a página se pintar:
 * só na página inicial, só uma vez por sessão e nunca com "reduzir movimento". Põe
 * data-intro="a-correr" no <html>; sem esse atributo, o CSS esconde a abertura. Um clique salta-a.
 * Se o JavaScript nunca chegar a correr, o CSS tira a abertura sozinho ao fim de alguns segundos.
 */
import { useEffect, useRef } from "react";

import { Marca } from "./Marca";

export const SCRIPT_INTRO = `(function(){try{var d=document.documentElement,v=sessionStorage.getItem("intro");sessionStorage.setItem("intro","1");if(!v&&location.pathname==="/"&&!matchMedia("(prefers-reduced-motion: reduce)").matches){d.setAttribute("data-intro","a-correr")}}catch(e){}})()`;

const SAIDA = 1450;   // ms desde o início do carregamento até a abertura começar a sair
const VOO = 720;      // ms do voo do símbolo até ao lugar dele na página

export function Intro() {
  const raiz = useRef<HTMLDivElement>(null);
  const simbolo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (html.getAttribute("data-intro") !== "a-correr") return;
    const el = raiz.current, s = simbolo.current;
    if (!el || !s) return;
    let feito = false;
    const acabar = () => {
      if (feito) return;
      feito = true;
      html.removeAttribute("data-intro");
      window.dispatchEvent(new Event("intro-fim"));
    };
    const sair = (depressa = false) => {
      if (feito || el.hasAttribute("data-a-sair")) return;
      el.setAttribute("data-a-sair", "");
      // O símbolo voa para o lugar do símbolo grande da página, se estiver à vista no ecrã
      const destino = document.querySelector<SVGElement>(".abertura-simbolo .marca");
      const a = s.getBoundingClientRect();
      const b = destino?.getBoundingClientRect();
      const visivel = b && b.width > 0 && b.top >= 0 && b.bottom <= window.innerHeight && b.left >= 0 && b.right <= window.innerWidth;
      if (!depressa && b && visivel) {
        const dx = b.left + b.width / 2 - (a.left + a.width / 2);
        const dy = b.top + b.height / 2 - (a.top + a.height / 2);
        const k = b.width / a.width;
        const voo = s.animate(
          [{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }],
          { duration: VOO, easing: "cubic-bezier(0.65, 0, 0.25, 1)", fill: "forwards" },
        );
        voo.onfinish = acabar;
      } else {
        // Sem o símbolo grande à vista (telemóvel, página a meio): a abertura toda desaparece
        el.setAttribute("data-a-sair", "desvanece");
        window.setTimeout(acabar, depressa ? 260 : 520);
      }
    };
    const t = window.setTimeout(() => sair(), Math.max(0, SAIDA - performance.now()));
    const saltar = () => sair(true);
    el.addEventListener("click", saltar);
    window.addEventListener("keydown", saltar);
    return () => {
      window.clearTimeout(t);
      el.removeEventListener("click", saltar);
      window.removeEventListener("keydown", saltar);
    };
  }, []);

  return (
    <div ref={raiz} className="intro" aria-hidden="true">
      <div className="intro-fundo" />
      <div className="intro-centro">
        <div ref={simbolo} className="intro-simbolo">
          <Marca tamanho={132} classe="intro-marca" anima />
        </div>
        <div className="intro-nome">Lusómetro</div>
        <div className="intro-sub">Um país em dados</div>
      </div>
    </div>
  );
}
