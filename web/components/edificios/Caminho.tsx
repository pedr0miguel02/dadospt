"use client";

/** O caminho de uma lei europeia de edifício em edifício: a folha anda de paragem em paragem uma vez, quando a secção chega, e depois vai para onde se tocar. */
import { useCallback, useEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { edificio, type IdEdificio } from "@/lib/edificios";

export function Caminho({ votadas, aprovadas, portugal }: { votadas: number; aprovadas: number; /** O contorno do continente (lib/mapaEuropa.ts). */ portugal: string }) {
  const paragens: { id: IdEdificio | null; verbo: string; quem: string; texto: string }[] = [
    { id: "berlaymont", verbo: "Propõe", quem: "Comissão Europeia", texto: "Quase todas as leis europeias começam aqui. A Comissão escreve a proposta e envia‑a ao Parlamento e aos ministros." },
    { id: "weiss", verbo: "Vota", quem: "Parlamento Europeu", texto: `Os eurodeputados mudam o texto e votam‑no. Desde julho de 2024, uma lei foi a votos por inteiro ${votadas} vezes e passou em ${aprovadas}.` },
    { id: "europa", verbo: "Aprova", quem: "Conselho da União Europeia", texto: "Os ministros dos 27 têm de aprovar exatamente o mesmo texto. Enquanto não concordam, os dois lados negoceiam." },
    { id: null, verbo: "Aplica", quem: "Portugal", texto: "Um regulamento vale logo, tal como está. Uma diretiva dá um prazo para o país a passar a lei portuguesa." },
    { id: "tribunal", verbo: "Fiscaliza", quem: "Tribunal de Justiça", texto: "Se um país não cumpre, a Comissão pode levá‑lo a tribunal. A sentença é obrigatória e pode acabar em multa." },
  ];
  const [k, setK] = useState(0), lista = useRef<HTMLOListElement>(null), folha = useRef<HTMLSpanElement>(null), parou = useRef(false), k0 = useRef(0);
  const colocar = useCallback((n: number, salto: boolean) => {
    const l = lista.current, f = folha.current, p = l?.querySelectorAll<HTMLElement>(".edf-paragem i")[n]; if (!l || !f || !p) return;
    const a = l.getBoundingClientRect(), b = p.getBoundingClientRect(), x = b.left - a.left + b.width / 2, y = b.top - a.top + b.height / 2, de = f.dataset.x ? [Number(f.dataset.x), Number(f.dataset.y)] : [x, y], T = (x: number, y: number, r = 0) => `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${r}deg)`;
    f.dataset.x = String(x); f.dataset.y = String(y); f.style.transform = T(x, y); if (!salto || (de[0] === x && de[1] === y) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const deitado = Math.abs(x - de[0]) > Math.abs(y - de[1]); f.getAnimations().forEach((q) => q.cancel());
    f.animate([{ transform: T(de[0], de[1]) }, { transform: deitado ? T((de[0] + x) / 2, y - 46, x > de[0] ? 9 : -9) : T(x + 26, (de[1] + y) / 2, 9), offset: 0.5 }, { transform: T(x, y) }], { duration: 620, easing: "cubic-bezier(0.45, 0, 0.3, 1)" });
  }, []);
  const ir = (n: number) => { parou.current = true; k0.current = n; setK(n); };
  useEffect(() => { colocar(k, true); }, [k, colocar]);
  useEffect(() => {
    const l = lista.current; if (!l) return;
    const ro = new ResizeObserver(() => colocar(k0.current, false)); ro.observe(l); let relogio = 0;
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect(); if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; relogio = window.setInterval(() => { if (parou.current || k0.current >= 4) { clearInterval(relogio); return; } k0.current += 1; setK(k0.current); }, 1500); }, { threshold: 0.35 }); io.observe(l);
    return () => { ro.disconnect(); io.disconnect(); clearInterval(relogio); };
  }, [colocar]);
  return (
    <section className="edf-caminho" data-fundo="marinho" aria-labelledby="edf-lei">
      <TituloSeccao id="edf-lei" fonte="Tratado sobre o Funcionamento da União Europeia e Parlamento Europeu, dados abertos">O caminho de uma lei europeia<Info sobre="este caminho"><Ler>Lê‑se da esquerda para a direita, como um caminho: cada edifício é a instituição que trata desse passo. O papel anda de um para o outro.</Ler>É o processo legislativo ordinário, o mais usado (artigos 289.º e 294.º do Tratado sobre o Funcionamento da União Europeia). Há matérias com outras regras: nos impostos e em boa parte da política externa, os 27 têm de estar todos de acordo e o Parlamento tem um papel menor. O Parlamento pode votar uma lei em Estrasburgo ou em Bruxelas; o edifício desenhado é o da sua sede.</Info></TituloSeccao>
      <ol ref={lista}>
        {paragens.map((p, i) => { const e = p.id && edificio(p.id); return (
          <li key={p.verbo} data-aqui={i === k || undefined} data-feito={i <= k || undefined}>
            <button type="button" onClick={() => ir(i)} aria-label={`${p.verbo}: ${p.quem}`} aria-pressed={i === k}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="edf-desenho">{e ? <img src={`/maquetes/${e.id}-recorte.webp`} width={e.recorte[0]} height={e.recorte[1]} alt="" loading="lazy" /> : <svg viewBox="175 310 36.6 57.8" aria-hidden="true"><path d={portugal} /></svg>}</span>
              <span className="edf-paragem"><i /></span>
            </button>
            <div><h3>{p.verbo}</h3><p className="edf-quem">{p.quem}</p><p>{p.texto}</p></div>
          </li>); })}
        <span className="edf-folha" ref={folha} aria-hidden="true"><svg viewBox="0 0 34 42"><path d="M5 5h20l8 8v29H5z" fill="#06142f" opacity="0.5" /><path d="M3 2h20l8 8v30H3z" fill="#fff" /><path d="M23 2l8 8h-8z" fill="#c3d3f5" /><circle cx="17" cy="19" r="6.5" fill="#1557dd" /><circle cx="17" cy="19" r="3.6" fill="none" stroke="#ffc72e" strokeWidth="1.6" strokeDasharray="1.2 1.06" /><path d="M9 30h16M9 34.5h11" stroke="#7f93c4" strokeWidth="2" strokeLinecap="round" /></svg></span>
      </ol>
    </section>
  );
}
