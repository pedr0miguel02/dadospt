"use client";

/** Os capacetes azuis portugueses, mês a mês desde 1992, empilhados por país da missão. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { PazDados } from "@/lib/onuDados";

const n = (v: number) => v.toLocaleString("pt-PT"), extenso = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("pt-PT", { month: "long", year: "numeric" });

export function Paz({ dados, mortes, fonte }: { dados: PazDados; mortes: number; fonte: React.ReactNode }) {
  const { meses, grupos } = dados, fim = meses.length - 1, totais = useMemo(() => meses.map((_, i) => grupos.reduce((s, g) => s + g.valores[i], 0)), [meses, grupos]), pico = totais.indexOf(Math.max(...totais));
  const [k, setK] = useState(fim), [w, setW] = useState(1100), [visto, setVisto] = useState(false), caixa = useRef<HTMLDivElement>(null), h = w < 620 ? 300 : 400, topo = 26, chao = h - 28, X = (i: number) => (i / fim) * w, Y = (v: number) => chao - (v / Math.max(...totais)) * (chao - topo);
  useEffect(() => { const c = caixa.current; if (!c) return; const ro = new ResizeObserver(() => setW(c.clientWidth)), io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.25 }); ro.observe(c); io.observe(c); return () => { ro.disconnect(); io.disconnect(); }; }, []);
  // Degraus por mês: o número de pessoas fica igual até à contagem seguinte
  const areas = useMemo(() => { const b = meses.map(() => 0); return grupos.map((g) => { const baixo = [...b]; g.valores.forEach((v, i) => { b[i] += v; }); const p = (a: number[], i: number) => `${X(i).toFixed(1)} ${Y(a[i]).toFixed(1)}`; return `M${meses.map((_, i) => p(b, i)).join("L")}L${meses.map((_, i) => p(baixo, fim - i)).join("L")}Z`; }); }, [grupos, meses, w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  const pelo = (x: number) => { const r = caixa.current!.getBoundingClientRect(); setK(Math.max(0, Math.min(fim, Math.round(((x - r.left) / r.width) * fim)))); }, agora = grupos.map((g) => ({ ...g, v: g.valores[k] })).filter((g) => g.v > 0).sort((a, b) => b.v - a.v);
  const ultimo = grupos.map((g) => ({ em: g.em, v: g.valores[fim] })).sort((a, b) => b.v - a.v)[0], forte = grupos.map((g) => ({ em: g.em, v: g.valores[pico] })).sort((a, b) => b.v - a.v)[0];
  return (
    <section className="ou-paz" aria-labelledby="paz">
      <TituloSeccao id="paz">Os capacetes azuis portugueses<Info sobre="estes números">São os militares e polícias portugueses em missões de paz da ONU, contados pela organização no fim de cada mês. Não entram as missões da NATO nem as da União Europeia, onde também há portugueses.</Info></TituloSeccao>
      <p className="org-abre">Em {extenso(meses[fim])} eram {n(totais[fim])}, {ultimo.v / totais[fim] > 0.8 ? "quase todos" : "a maioria"} {ultimo.em}. O máximo foi em {extenso(meses[pico])}: {n(totais[pico])}, sobretudo {forte.em}. Morreram {mortes} portugueses ao serviço destas missões.</p>
      <div className="ou-paz-leitura" aria-live="polite"><p><b>{n(totais[k])}</b><span>{extenso(meses[k])}</span></p><ul>{agora.map((g) => <li key={g.nome}><i style={{ "--c": g.cor } as React.CSSProperties} data-escura={g.cor === "#0b2257" ? "" : undefined} />{g.nome}<strong>{n(g.v)}</strong></li>)}</ul></div>
      <div className="ou-area" ref={caixa} role="slider" tabIndex={0} aria-label="Percorrer os meses" aria-valuemin={0} aria-valuemax={fim} aria-valuenow={k} aria-valuetext={`${extenso(meses[k])}: ${n(totais[k])}`} data-visto={visto ? "" : undefined}
        onPointerDown={(e) => pelo(e.clientX)} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) pelo(e.clientX); }} onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(fim, k + s))); } }}>
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {[500, 1000].map((v) => <g key={v} className="ou-regua"><line x1={0} x2={w} y1={Y(v)} y2={Y(v)} /><text x={0} y={Y(v) - 6}>{n(v)}</text></g>)}
          <g className="ou-ondas">{grupos.map((g, i) => <path key={g.nome} d={areas[i]} style={{ fill: g.cor }} data-escura={g.cor === "#0b2257" ? "" : undefined} />)}</g><line x1={0} x2={w} y1={chao} y2={chao} className="ou-chao" />
          {meses.map((m, i) => (m.endsWith("-01") && +m.slice(0, 4) % (w < 620 ? 10 : 5) === 0 ? <text key={m} x={X(i)} y={h - 6} textAnchor="middle" className="ou-eixo">{m.slice(0, 4)}</text> : null))}
          <g style={{ transform: `translateX(${X(k)}px)` }} className="ou-cursor"><line y1={6} y2={chao} /><circle r={6.5} style={{ transform: `translateY(${Y(totais[k])}px)` }} /></g>
        </svg>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
