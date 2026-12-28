"use client";

/** Portugueses em missões de paz, mês a mês desde 1992: um capacete por cada dez pessoas, juntos por país da missão, e por baixo a linha do tempo que os muda. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { PazDados } from "@/lib/onuDados";

const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), extenso = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("pt-PT", { month: "long", year: "numeric" });

export function Paz({ dados, mortes, fonte }: { dados: PazDados; mortes: number; fonte: React.ReactNode }) {
  const { meses, grupos } = dados, fim = meses.length - 1, totais = useMemo(() => meses.map((_, i) => grupos.reduce((s, g) => s + g.valores[i], 0)), [meses, grupos]), pico = totais.indexOf(Math.max(...totais));
  const [k, setK] = useState(fim), [w, setW] = useState(1100), [visto, setVisto] = useState(false), caixa = useRef<HTMLDivElement>(null), h = w < 900 ? 220 : 380, topo = 16, chao = h - 28, X = (i: number) => (i / fim) * w, Y = (v: number) => chao - (v / Math.max(...totais)) * (chao - topo);
  useEffect(() => { const c = caixa.current; if (!c) return; const ro = new ResizeObserver(() => setW(c.clientWidth)), io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.25 }); ro.observe(c); io.observe(c); return () => { ro.disconnect(); io.disconnect(); }; }, []);
  // Degraus por mês: o número de pessoas fica igual até à contagem seguinte
  const areas = useMemo(() => { const b = meses.map(() => 0); return grupos.map((g) => { const baixo = [...b]; g.valores.forEach((v, i) => { b[i] += v; }); const p = (a: number[], i: number) => `${X(i).toFixed(1)} ${Y(a[i]).toFixed(1)}`; return `M${meses.map((_, i) => p(b, i)).join("L")}L${meses.map((_, i) => p(baixo, fim - i)).join("L")}Z`; }); }, [grupos, meses, w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  const pelo = (x: number) => { const r = caixa.current!.getBoundingClientRect(); setK(Math.max(0, Math.min(fim, Math.round(((x - r.left) / r.width) * fim)))); }, agora = grupos.map((g) => ({ ...g, v: g.valores[k] })).filter((g) => g.v > 0).sort((a, b) => b.v - a.v);
  const ultimo = grupos.map((g) => ({ em: g.em, v: g.valores[fim] })).sort((a, b) => b.v - a.v)[0], forte = grupos.map((g) => ({ em: g.em, v: g.valores[pico] })).sort((a, b) => b.v - a.v)[0];
  return (
    <section className="ou-paz" aria-labelledby="paz">
      <TituloSeccao id="paz">Portugueses em missões de paz<Info sobre="estes números"><Ler>A altura da área é o número de portugueses em missão em cada mês e a cor indica a missão. Cada capacete representa dez pessoas no mês escolhido.</Ler>São os militares e polícias portugueses em missões de paz da ONU, contados pela organização no fim de cada mês. Não inclui as missões da NATO nem as da União Europeia, em que também participam portugueses.</Info></TituloSeccao>
      <p className="org-abre">Em {extenso(meses[fim])} eram {n(totais[fim])}, {ultimo.v / totais[fim] > 0.8 ? "quase todos" : "a maioria"} {ultimo.em}. Cada capacete representa dez pessoas. O máximo foi em {extenso(meses[pico])}: {n(totais[pico])}, sobretudo {forte.em}. Morreram {mortes} portugueses ao serviço destas missões.</p>
      <svg width="0" height="0" className="ou-molde" aria-hidden="true"><symbol id="capacete" viewBox="0 0 34 26"><path d="M17 1.5C8.2 1.5 3.4 7.6 3 15.2c0 .9.5 1.4 1.4 1.5 8.2.9 17 .9 25.2 0 .9-.1 1.4-.6 1.4-1.5C30.6 7.6 25.8 1.5 17 1.5z" fill="#4b92ea" /><path d="M8.2 12.6C9 7.700 12.200 4.600 16 4" fill="none" stroke="#cfe3ff" strokeWidth="2" strokeLinecap="round" /><path d="M1.600 18.300c0-1 .8-1.700 1.800-1.500 8.800 1.300 18.400 1.300 27.200 0 1-.2 1.800.5 1.800 1.500 0 .8-.5 1.400-1.300 1.600-9 1.800-19.200 1.800-28.200 0-.8-.2-1.300-.8-1.300-1.600z" fill="#1f63c4" /><path d="M7.800 21.300c2.500 3 5.600 4.300 9.200 4.300s6.700-1.300 9.200-4.300" fill="none" stroke="#0b2257" strokeWidth="1.500" strokeLinecap="round" /></symbol></svg>
      <div className="ou-paz-tempo">
      <div className="ou-area" ref={caixa} role="slider" tabIndex={0} aria-label="Percorrer os meses" aria-valuemin={0} aria-valuemax={fim} aria-valuenow={k} aria-valuetext={`${extenso(meses[k])}: ${n(totais[k])}`} data-visto={visto ? "" : undefined}
        onPointerDown={(e) => pelo(e.clientX)} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) pelo(e.clientX); }} onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(fim, k + s))); } }}>
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {[500, 1000].map((v) => <g key={v} className="ou-regua"><line x1={0} x2={w < 900 ? w : w * (v === 1000 ? 0.355 : 1)} y1={Y(v)} y2={Y(v)} /><text x={0} y={Y(v) - 6}>{n(v)}</text></g>)}
          <g className="ou-ondas">{grupos.map((g, i) => <path key={g.nome} d={areas[i]} style={{ fill: g.cor }} data-escura={g.cor === "#0b2257" ? "" : undefined} />)}</g><line x1={0} x2={w} y1={chao} y2={chao} className="ou-chao" />
          {meses.map((m, i) => (m.endsWith("-01") && +m.slice(0, 4) % (w < 620 ? 10 : 5) === 0 ? <text key={m} x={X(i)} y={h - 6} textAnchor="middle" className="ou-eixo">{m.slice(0, 4)}</text> : null))}
          <g style={{ transform: `translateX(${X(k)}px)` }} className="ou-cursor"><line y1={6} y2={chao} /><circle r={6.5} style={{ transform: `translateY(${Y(totais[k])}px)` }} /></g>
        </svg>
      </div>
      <div className="ou-paz-leitura" aria-live="polite"><p><b>{n(totais[k])}</b><span>{extenso(meses[k])}</span></p>
        <div className="ou-capacetes">{agora.map((g) => <div key={g.nome} className="ou-grupo"><p aria-hidden="true">{Array.from({ length: Math.max(1, Math.round(g.v / 10)) }, (_, i) => <svg key={i} viewBox="0 0 34 26" style={{ "--i": i } as React.CSSProperties}><use href="#capacete" /></svg>)}</p><h3><i style={{ "--c": g.cor } as React.CSSProperties} data-escura={g.cor === "#0b2257" ? "" : undefined} />{g.nome}<strong>{n(g.v)}</strong></h3></div>)}</div>
      </div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
