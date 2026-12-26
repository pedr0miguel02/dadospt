"use client";

/** Seis embalagens que se enchem até à parte que é reciclada, com a marca da meta europeia. */
import { useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosLixo, EMBALAGENS, num, pct } from "@/lib/lixo";

/** As formas, em 100 × 150: o que se vê é o recorte. */
const FORMAS: Record<string, string> = {
  W150101: "M8 44h84v98H8zM8 44l12-26h60l12 26z", W150107: "M40 6h20v34q18 10 18 34v62q0 8-8 8H30q-8 0-8-8V74q0-24 18-34z", W15010402: "M14 24q0-10 36-10t36 10v108q0 10-36 10t-36-10z", W15010401: "M24 22l7-10h38l7 10v108l-7 12H31l-7-12z",
  W150102: "M42 4h16v14q22 8 22 28v14q-6 4 0 10v62q0 10-10 10H30q-10 0-10-10V70q6-6 0-10V46q0-20 22-28z", W150103: "M6 42h88v16H6zM6 66h88v16H6zM6 90h88v16H6zM12 106h14v18H12zM43 106h14v18H43zM74 106h14v18H74zM2 124h96v14H2z",
};
export function Embalagens({ d }: { d: DadosLixo["embalagens"] }) {
  const [k, setK] = useState(d.anos.length - 1), t = d.pt.W1501[k], ue = d.ue.W1501[k], a = d.anos[k];
  return (
    <section className="lix-embalagens" aria-labelledby="lix-reciclar">
      <TituloSeccao id="lix-reciclar" fonte="Eurostat">Reciclagem por tipo de embalagem<Info sobre="estas embalagens"><Ler>A altura da cor em cada embalagem é a percentagem reciclada. O tracejado é a meta: se a cor não o atinge, a meta não está cumprida.</Ler>É a percentagem dos resíduos de embalagens de cada ano que foi reciclada, segundo o Eurostat. A linha é a meta que a União Europeia fixou para o fim de 2025. A partir de 2020 é considerado apenas o material que entra efetivamente na reciclagem, sem as perdas da triagem, o que explica a descida dos valores.</Info></TituloSeccao>
      <p className="lix-entrada" aria-live="polite">Em {a}, Portugal reciclou <b>{t === null ? "–" : pct(t, 1)}</b> das embalagens{ue == null ? "" : <>; na União Europeia foram <b>{pct(ue, 1)}</b></>}. A meta para 2025 era 65&nbsp;%.</p>
      <Correr anos={d.anos} k={k} setK={setK} ms={600} />
      <ul className="lix-garrafas">{EMBALAGENS.map((e) => { const v = d.pt[e.k][k], u = d.ue[e.k][k], y = (p: number) => 146 - (Math.min(100, p) / 100) * 138; return (
        <li key={e.k} data-dica={`${e.n}, ${a}\nPortugal: ${v == null ? "sem dados" : pct(v, 1)}\nUnião Europeia: ${u == null ? "sem dados" : pct(u, 1)}\nMeta para 2025: ${e.meta} %`}>
          <svg viewBox="-4 0 118 150" aria-hidden="true"><clipPath id={`lix-${e.k}`}><path d={FORMAS[e.k]} /></clipPath><path d={FORMAS[e.k]} className="lix-vazio" /><g clipPath={`url(#lix-${e.k})`}><rect x={-4} width={110} height={160} className={v !== null && v >= e.meta ? "lix-cheio" : "lix-cheio falta"} style={{ transform: `translateY(${y(v ?? 0).toFixed(1)}px)` }} /></g><path d={`M-4 ${y(e.meta).toFixed(1)}H106`} className="lix-meta" /></svg>
          <strong>{v == null ? "–" : pct(v)}</strong><b>{e.n}</b><span>Meta {num(e.meta)}&nbsp;%{u == null ? "" : `, UE ${num(u)} %`}</span>
        </li>); })}</ul>
    </section>
  );
}
