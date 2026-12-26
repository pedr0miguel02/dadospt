"use client";

/** De A a Z: cada letra enche-se com a parte dos bebés cujo nome começa por ela. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { escolher, num, pct } from "@/lib/nomes";

export interface Letra { l: string; f: number; m: number; nf: number; nm: number; topoF: [string, number][]; topoM: [string, number][] }
export function Alfabeto({ letras, ano }: { letras: Letra[]; ano: number }) {
  const [sel, setSel] = useState("M"), total = letras.reduce((s, l) => s + l.f + l.m, 0), maior = useMemo(() => Math.max(...letras.map((l) => l.f + l.m)), [letras]), e = letras.find((l) => l.l === sel)!, t = e.f + e.m;
  return (
    <section className="nom-alfabeto" aria-labelledby="nom-letras">
      <TituloSeccao id="nom-letras" fonte="Instituto dos Registos e do Notariado">Nomes por letra inicial, em {ano}<Info sobre="as letras"><Ler>Todos os bebés registados em {ano}, pela primeira letra do nome. A altura da cor em cada letra é proporcional ao número de bebés.</Ler></Info></TituloSeccao>
      <div className="nom-letras-corpo">
        <div className="nom-letras">{letras.map((l) => { const v = l.f + l.m; return <button key={l.l} type="button" aria-pressed={l.l === sel} onClick={() => setSel(l.l)} onPointerEnter={(ev) => { if (ev.pointerType === "mouse") setSel(l.l); }} aria-label={`${l.l}: ${num(v)} bebés`} style={{ "--v": `${((v / maior) * 100).toFixed(1)}%` } as React.CSSProperties}><span>{l.l}</span><span aria-hidden="true">{l.l}</span></button>; })}</div>
        <div className="nom-letra" aria-live="polite">
          <p className="nom-grande"><b>{e.l}</b><span>{num(t)} bebés, {pct((t / total) * 100, t / total < 0.01 ? 1 : 0)} de todos, com {num(e.nf + e.nm)} nomes diferentes</span></p>
          {(["F", "M"] as const).map((g) => { const l = g === "F" ? e.topoF : e.topoM, topo = Math.max(1, ...e.topoF.map((x) => x[1]), ...e.topoM.map((x) => x[1])); return <div key={g}><h3>{g === "F" ? "Raparigas" : "Rapazes"}</h3>{l.length ? <ol data-g={g}>{l.map(([n, v]) => <li key={n}><button type="button" onClick={() => escolher(n)}>{n}</button><i><em style={{ width: `${((v / topo) * 100).toFixed(1)}%` }} /></i><b>{num(v)}</b></li>)}</ol> : <p>Nenhum nome.</p>}</div>; })}
        </div>
      </div>
    </section>
  );
}
