"use client";

/** Quem dirigiu a NATO: uma linha direita de 1952 até hoje, com uma bandeira onde cada um começou; quem se escolhe cresce por cima do seu tempo. */
import { useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Cara } from "@/components/organizacoes/Cara";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Dirigente } from "@/lib/organizacoesTipos";

export function Regua({ titulo, abre, lista, fim, sobre, fonte }: { titulo: string; abre: React.ReactNode; lista: Dirigente[]; /** Até que ano vai a linha, com casas decimais. */ fim: number; sobre: { nome: string; texto: React.ReactNode }[]; fonte: React.ReactNode }) {
  const atual = lista.length - 1, [k, setK] = useState(atual), linha = useRef<HTMLDivElement>(null), preso = useRef(false), d = lista[k], inicio = lista[0].de, total = fim - inicio;
  const x = (ano: number) => ((ano - inicio) / total) * 100, ate = (i: number) => lista[i + 1]?.de ?? fim, meio = (x(d.de) + x(ate(k))) / 2, anos = Math.max(1, Math.round((d.ate ?? fim) - d.de));
  const pelo = (cx: number) => { const r = linha.current!.getBoundingClientRect(), a = inicio + Math.max(0, Math.min(0.9999, (cx - r.left) / r.width)) * total, i = lista.findLastIndex((y) => y.de <= a); if (i >= 0) setK(i); };
  return (
    <section className="nt-quem" data-fundo="marinho" aria-labelledby="secretario-geral">
      <TituloSeccao id="secretario-geral" ler={<>Cada bandeira na linha do tempo é um secretário‑geral, no ano em que começou. Toque numa para ver os detalhes.</>}>{titulo}</TituloSeccao>
      <p className="org-abre">{abre}</p>
      <div className="nt-regua-palco" style={{ "--x": meio } as React.CSSProperties} data-direita={meio > 50 ? "" : undefined}>
        <div className="nt-retrato"><Cara nome={d.nome} pais={d.pais} tamanho={190} atual={k === atual} /></div>
        <p className="nt-nome" aria-live="polite" key={d.nome}><b>{d.nome}</b><span>{d.terra}, {d.ate === null ? `desde ${d.de}` : `de ${d.de} a ${d.ate}`}{k !== atual && `, ${anos} ${anos === 1 ? "ano" : "anos"}`}</span></p>
      </div>
      <div className="nt-regua-linha" ref={linha} role="slider" tabIndex={0} aria-label="Percorrer quem ocupou o cargo" aria-valuemin={1} aria-valuemax={lista.length} aria-valuenow={k + 1} aria-valuetext={`${d.nome}, ${d.terra}`}
        onPointerDown={(e) => { preso.current = true; e.currentTarget.setPointerCapture(e.pointerId); pelo(e.clientX); }} onPointerMove={(e) => { if (preso.current || e.pointerType === "mouse") pelo(e.clientX); }} onPointerUp={() => { preso.current = false; }} onPointerCancel={() => { preso.current = false; }} onPointerLeave={(e) => { if (e.pointerType === "mouse" && !preso.current) setK(atual); }}
        onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(atual, k + s))); } }}>
        <u style={{ left: `${x(d.de)}%`, width: `${x(ate(k)) - x(d.de)}%` }} />
        {lista.map((y, i) => <i key={y.nome} style={{ left: `${x(y.de)}%` }} data-aqui={i === k ? "" : undefined} data-curto={ate(i) - y.de < 2 && i !== atual ? "" : undefined}><BandeiraPais pais={y.pais} largura={26} redonda /></i>)}
        {[1960, 1970, 1980, 1990, 2000, 2010, 2020].map((a) => <small key={a} style={{ left: `${x(a)}%` }}>{a}</small>)}
      </div>
      <dl>{sobre.map((s) => <div key={s.nome}><dt>{s.nome}</dt><dd>{s.texto}</dd></div>)}</dl>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
