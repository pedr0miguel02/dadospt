"use client";

/** Quem dirigiu a ONU: um anel com um bocado por pessoa, do tamanho do tempo que lá esteve, e quem se escolhe ao centro. */
import { useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Cara } from "@/components/organizacoes/Cara";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoBandeira } from "@/lib/bandeirasImagem";
import type { Dirigente } from "@/lib/organizacoesTipos";

const R = 200, G = Math.PI / 180, ABRE = 300, INICIO = -150, um = (v: number) => Math.round(v * 10) / 10, xy = (a: number, r: number) => [um(Math.sin(a * G) * r), um(-Math.cos(a * G) * r)];
const arco = (a: number, b: number, r: number) => { const [x0, y0] = xy(a, r), [x1, y1] = xy(b, r); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };

export function Roda({ titulo, abre, info, lista, fim, sobre, fonte }: { titulo: string; abre: React.ReactNode; info: React.ReactNode; lista: Dirigente[]; /** Até que ano vai o anel, com casas decimais. */ fim: number; sobre: { nome: string; texto: React.ReactNode }[]; fonte: React.ReactNode }) {
  const atual = lista.length - 1, [k, setK] = useState(atual), svg = useRef<SVGSVGElement>(null), preso = useRef(false), d = lista[k], de0 = lista[0].de, total = fim - de0;
  const ang = (ano: number) => INICIO + ((ano - de0) / total) * ABRE, ate = (i: number) => lista[i + 1]?.de ?? fim;
  const pelo = (e: { clientX: number; clientY: number }) => { const r = svg.current!.getBoundingClientRect(); let a = Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) / G; a = Math.max(INICIO, Math.min(INICIO + ABRE - 0.01, a)); const ano = de0 + ((a - INICIO) / ABRE) * total, i = lista.findLastIndex((x) => x.de <= ano); if (i >= 0) setK(i); };
  return (
    <section className="ou-roda" aria-labelledby="secretario-geral">
      <div className="ou-roda-texto">
        <TituloSeccao id="secretario-geral">{titulo}<Info sobre="este cargo"><Ler>A roda são todos os secretários‑gerais desde 1946 e o comprimento de cada pedaço é o tempo que lá estiveram. Toque num para ver quem foi.</Ler>{info}</Info></TituloSeccao>
        <p className="ou-pessoa" aria-live="polite" key={d.nome}><b>{d.nome}</b><span>{d.terra}, {d.ate === null ? `desde ${d.de}` : `de ${d.de} a ${d.ate}`}</span></p>
        <p className="org-abre">{abre}</p>
        <dl>{sobre.map((s) => <div key={s.nome}><dt>{s.nome}</dt><dd>{s.texto}</dd></div>)}</dl>
        <p className="org-fonte">{fonte}</p>
      </div>
      <div className="ou-anel">
        <svg ref={svg} viewBox="-240 -240 480 480" role="slider" tabIndex={0} aria-label="Percorrer quem ocupou o cargo" aria-valuemin={1} aria-valuemax={lista.length} aria-valuenow={k + 1} aria-valuetext={`${d.nome}, ${d.terra}`}
          onPointerDown={(e) => { preso.current = true; e.currentTarget.setPointerCapture(e.pointerId); pelo(e); }} onPointerMove={(e) => { if (preso.current || e.pointerType === "mouse") pelo(e); }} onPointerUp={() => { preso.current = false; }} onPointerCancel={() => { preso.current = false; }}
          onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowDown: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(atual, k + s))); } }}>
          {lista.map((x, i) => { const a = ang(x.de) + 0.9, b = Math.max(a + 0.8, ang(ate(i)) - 0.9); return <path key={x.nome} d={arco(a, b, R)} className="ou-gomo" data-aqui={i === k ? "" : undefined} style={{ "--i": i } as React.CSSProperties} />; })}
          {lista.map((x, i) => { const [cx, cy] = xy((ang(x.de) + ang(ate(i))) / 2, R), l = i === k ? 40 : 30; return ang(ate(i)) - ang(x.de) > 9 || i === k ? <image key={x.nome} href={enderecoBandeira(x.pais, true)} x={cx - l / 2} y={cy - l / 2} width={l} height={l} className="ou-gomo-bandeira" /> : null; })}
          <text x={xy(INICIO, R)[0]} y={xy(INICIO, R)[1] + 34} textAnchor="middle">{de0}</text><text x={xy(INICIO + ABRE, R)[0]} y={xy(INICIO + ABRE, R)[1] + 34} textAnchor="middle">hoje</text>
        </svg>
        <div className="ou-anel-centro" key={d.nome}><Cara nome={d.nome} pais={d.pais} tamanho={190} atual={k === atual} /></div>
      </div>
    </section>
  );
}
