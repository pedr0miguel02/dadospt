"use client";

/** Quem dirigiu uma organização desde o início: uma fita com um bocado por pessoa, do tamanho do tempo que lá esteve, que se percorre com o dedo. */
import { useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Dirigente } from "@/lib/organizacoesTipos";

export interface Sobre { nome: string; texto: React.ReactNode }

/** `fim` é o ano até onde vai a fita (com uma casa decimal, para o cargo atual ter o tamanho certo). */
export function Dirigentes({ id, titulo, abre, lista, fim, sobre, info, fonte }: { id: string; titulo: string; abre: React.ReactNode; lista: Dirigente[]; fim: number; sobre?: Sobre[]; info?: React.ReactNode; fonte: React.ReactNode }) {
  const atual = lista.length - 1, [k, setK] = useState(atual), fita = useRef<HTMLDivElement>(null), preso = useRef(false), d = lista[k], inicio = lista[0].de, total = fim - inicio;
  const anos = Math.max(1, Math.round((d.ate ?? fim) - d.de)), larg = (x: Dirigente, i: number) => (((lista[i + 1]?.de ?? fim) - x.de) / total) * 100;
  const pelo = (x: number) => { const r = fita.current?.getBoundingClientRect(); if (!r) return; const a = inicio + Math.max(0, Math.min(0.9999, (x - r.left) / r.width)) * total; const i = lista.findLastIndex((y) => y.de <= a); if (i >= 0) setK(i); };
  return (
    <section className="org-quem" aria-labelledby={id}>
      <TituloSeccao id={id}>{titulo}{info && <Info sobre="este cargo">{info}</Info>}</TituloSeccao>
      <p className="org-abre">{abre}</p>
      <div className="org-pessoa" key={d.nome} aria-live="polite"><BandeiraPais pais={d.pais} largura={76} redonda /><p><b>{d.nome}</b><span>{d.terra}, {d.ate === null ? `desde ${d.de}` : d.ate === d.de ? `em ${d.de}` : `de ${d.de} a ${d.ate}`}{k !== atual && " "}{k !== atual && <i>{anos} {anos === 1 ? "ano" : "anos"}</i>}</span></p></div>
      <div className="org-fita" ref={fita} role="slider" tabIndex={0} aria-label="Percorrer quem ocupou o cargo" aria-valuemin={1} aria-valuemax={lista.length} aria-valuenow={k + 1} aria-valuetext={`${d.nome}, ${d.terra}`}
        onPointerDown={(e) => { preso.current = true; e.currentTarget.setPointerCapture(e.pointerId); pelo(e.clientX); }} onPointerMove={(e) => { if (preso.current || e.pointerType === "mouse") pelo(e.clientX); }} onPointerUp={() => { preso.current = false; }} onPointerCancel={() => { preso.current = false; }}
        onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(atual, k + s))); } }}>
        {lista.map((x, i) => <i key={x.nome} style={{ width: `${larg(x, i)}%`, "--i": i } as React.CSSProperties} data-aqui={i === k ? "" : undefined}><BandeiraPais pais={x.pais} largura={22} redonda /></i>)}
      </div>
      <p className="org-pontas"><span>{inicio}</span><span>hoje</span></p>
      {sobre && <dl className="org-factos">{sobre.map((s) => <div key={s.nome}><dt>{s.nome}</dt><dd>{s.texto}</dd></div>)}</dl>}
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
