"use client";

/** Meio século de pesca: o peso descarregado por ano e, década a década, os barcos e os pescadores. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { num, type Parte, PARTES, toneladas } from "@/lib/mar";
import { useLargura } from "@/lib/useLargura";

const CADA = 200;
export function Frota({ anos, total, barcos, anosBarcos, pescadores, aqua }: { anos: number[]; total: Record<Parte, number[]>; barcos: (number | null)[]; anosBarcos: number[]; pescadores: Record<number, number>; aqua: { anos: number[]; t: number[] } }) {
  const [ref, L] = useLargura<HTMLDivElement>(1200), [i, setI] = useState<number | null>(null), H = L < 700 ? 230 : 320, ult = anos.length - 1;
  const t = anos.map((_, k) => PARTES.reduce((s, p) => s + (total[p.k][k] ?? 0), 0)), max = Math.max(...t), X = (k: number) => (k / ult) * L, Y = (v: number) => H - 26 - (v / max) * (H - 66);
  // Três ondas somadas: o continente em baixo, os Açores e a Madeira por cima
  const soma = PARTES.map((_, q) => anos.map((_, k) => PARTES.slice(0, q + 1).reduce((s, p) => s + (total[p.k][k] ?? 0), 0)));
  const onda = (w: number[]) => w.map((v, k) => (k ? `C${X(k - 0.5).toFixed(1)} ${Y(w[k - 1]).toFixed(1)} ${X(k - 0.5).toFixed(1)} ${Y(v).toFixed(1)} ${X(k).toFixed(1)} ${Y(v).toFixed(1)}` : `M0 ${Y(v).toFixed(1)}`)).join("") + `L${L} ${H - 26}L0 ${H - 26}Z`;
  const m = i ?? t.indexOf(max), topo = t.indexOf(max), a0 = aqua.anos.length - 1;
  const decadas = [1975, 1985, 1995, 2005, 2015, anosBarcos[anosBarcos.length - 1]].map((a) => ({ a, b: barcos[anosBarcos.indexOf(a)] ?? null, p: pescadores[a] ?? pescadores[a - 1] ?? pescadores[a - 2] ?? null, pa: pescadores[a] ? a : pescadores[a - 1] ? a - 1 : a - 2 })).filter((d) => d.b);
  const escolhe = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(ult, Math.round(((e.clientX - r.left) / r.width) * ult)))); };
  return (
    <section className="oce-seccao" aria-labelledby="oce-frota">
      <TituloSeccao id="oce-frota" fonte="INE e Eurostat, estatísticas da pesca">Meio século de maré a vazar<Info sobre="estes números"><Ler>A altura da mancha é o peixe descarregado em cada ano. Por baixo, cada barquinho vale 200 barcos registados: compare o tamanho da fila de uma década para a outra.</Ler>Pescado fresco e refrigerado descarregado nos portos portugueses, barcos de pesca registados e pescadores matriculados, segundo o INE. Em cada década mostra-se um ano; quando não há valor dos pescadores nesse ano, usa-se o anterior mais próximo. O valor da aquicultura é o da produção em viveiros e tanques.</Info></TituloSeccao>
      <p className="oce-entrada" aria-live="polite">Em <b>{anos[m]}</b> descarregaram-se <b>{toneladas(t[m])}</b>{m === topo ? `, o máximo desde ${anos[0]}` : ` , menos ${num((1 - t[m] / max) * 100)} % do que em ${anos[topo]}`.replace(" ,", ",")}.</p>
      <div className="oce-ondas" ref={ref} onPointerMove={escolhe} onPointerDown={escolhe} onPointerLeave={() => setI(null)}>
        <svg width={L} height={H} role="img" aria-label={`Pescado descarregado de ${anos[0]} a ${anos[ult]}: ${toneladas(t[0])} no início, ${toneladas(max)} em ${anos[topo]} e ${toneladas(t[ult])} no fim`}>
          {[2, 1, 0].map((q) => <path key={q} d={onda(soma[q])} className={`oce-onda-${3 - q}`} />)}
          <g className="oce-bola" transform={`translate(${X(m)} ${Y(t[m])})`}><line y1="0" y2={H - 26 - Y(t[m])} /><path className="oce-casco" d="M-12 0h24l-6 9H-6z" /><path className="oce-vela" d="M1-3V-24L13-3z" /><path className="oce-vela2" d="M-2-3V-17L-9-3z" /></g>
          {anos.map((a, k) => (a % 10 === 0 ? <text key={a} x={Math.max(16, Math.min(L - 16, X(k)))} y={H - 6} textAnchor="middle">{a}</text> : null))}
        </svg>
      </div>
      <p className="oce-chave-ondas">{PARTES.map((p, q) => <span key={p.k} data-q={q}>{p.nome} <b>{toneladas(total[p.k][m] ?? 0)}</b></span>)}</p>
      <div className="oce-decadas"><h3>Os barcos e quem lá anda</h3>
        <ol>{decadas.map((d) => <li key={d.a}><b>{d.a}</b><div className="oce-barcos" role="img" aria-label={`${num(d.b!)} barcos`}>{Array.from({ length: Math.round(d.b! / CADA) }, (_, k) => <svg key={k} viewBox="0 0 24 22" style={{ "--i": k } as React.CSSProperties}><path d="M2 13h20l-4 7H6z" /><path d="M9 12V5h5v7M11.5 5V1" /></svg>)}</div><p><span><b>{num(d.b!)}</b> barcos</span>{d.p ? <span><b>{num(d.p)}</b> pescadores{d.pa !== d.a ? ` (${d.pa})` : ""}</span> : null}</p></li>)}</ol>
        <p className="oce-nota">Cada barco desenhado vale {CADA}.</p></div>
      <div className="oce-aqua"><p><b>{num((aqua.t[a0] / (aqua.t[a0] + (t[anos.indexOf(aqua.anos[a0])] ?? 0))) * 100)}</b> em cada 100 quilos de pescado produzido em Portugal já vêm de viveiros e tanques. Em {aqua.anos[0]} eram {num((aqua.t[0] / (aqua.t[0] + t[anos.indexOf(aqua.anos[0])])) * 100)}.</p>
        <div className="oce-aqua-barras">{aqua.t.map((v, k) => <i key={k} style={{ height: `${(v / Math.max(...aqua.t)) * 100}%` }} data-dica={`Aquicultura em ${aqua.anos[k]}\n${toneladas(v)}`} />)}<span>{aqua.anos[0]}</span><span>{aqua.anos[a0]}</span></div></div>
    </section>
  );
}
