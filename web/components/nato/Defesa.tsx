"use client";

/** Meio século de despesa em defesa: Portugal, os aliados da Europa e os Estados Unidos, em percentagem do PIB, com o valor de cada ano debaixo do dedo. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";

export type LinhaDefesa = [ano: number, portugal: number, aliados: number, eua: number];
const SERIES = [["Portugal", "var(--c1)"], ["Aliados da Europa", "var(--c3)"], ["Estados Unidos", "var(--c2)"]] as const, TOPO = 8;
const MOMENTOS: Record<number, string> = {
  1971: "Portugal combatia em Angola, na Guiné e em Moçambique e gastava, em proporção do PIB, mais do que os Estados Unidos.", 1974: "O ano do 25 de Abril, que levou ao fim da guerra colonial.", 1991: "O ano do fim da União Soviética.", 2002: "A NATO passa a usar uma definição mais estreita e a GNR deixa de contar.",
  2014: "Na cimeira de Gales, os aliados comprometem‑se a aproximar‑se dos 2 % do PIB em dez anos.", 2025: "Na cimeira da Haia, a meta sobe para 3,5 % até 2035, mais 1,5 % em áreas ligadas à segurança.",
};
const pct = (v: number, ano: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: ano < 2008 ? 1 : 2, maximumFractionDigits: ano < 2008 ? 1 : 2 });

export function Defesa({ linhas, estimados }: { linhas: LinhaDefesa[]; estimados: number[] }) {
  const [k, setK] = useState(0), [visto, setVisto] = useState(false), [w, setW] = useState(1100), caixa = useRef<HTMLDivElement>(null), l = linhas[k], ultimo = linhas[linhas.length - 1], h = w < 620 ? 330 : 430, m = { e: 6, d: 38, c: 14, b: 30 };
  useEffect(() => { const c = caixa.current; if (!c) return; const ro = new ResizeObserver(() => setW(c.clientWidth)), io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.3 }); ro.observe(c); io.observe(c); return () => { ro.disconnect(); io.disconnect(); }; }, []);
  const X = (i: number) => m.e + (i / (linhas.length - 1)) * (w - m.e - m.d), Y = (v: number) => m.c + (1 - v / TOPO) * (h - m.c - m.b);
  const riscos = useMemo(() => [1, 2, 3].map((s) => linhas.map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(x[s]).toFixed(1)}`).join("")), [linhas, w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  const pelo = (x: number) => { const r = caixa.current!.getBoundingClientRect(); setK(Math.max(0, Math.min(linhas.length - 1, Math.round(((x - r.left - m.e) / (r.width - m.e - m.d)) * (linhas.length - 1))))); };
  const passo = w < 620 ? 10 : 5, momento = MOMENTOS[l[0]] ?? null;
  return (
    <section className="nt-defesa" data-fundo="marinho" aria-labelledby="defesa">
      <TituloSeccao id="defesa">Portugal já foi quem mais gastava em defesa<Info sobre="estes números">É a despesa em defesa em percentagem do PIB, nos números publicados pela NATO, que podem diferir dos do Governo. De 1971 a 2013 vêm dos comunicados anuais da época. A definição mudou em 2004 (aplicada desde 2002) e deixou de contar forças como a GNR; o PIB também foi revisto várias vezes. Por isso, comparam‑se bem os países num mesmo ano, e com cuidado anos muito distantes. Desde 2014, a linha dos aliados junta a Europa e o Canadá.</Info></TituloSeccao>
      <p className="org-abre">Entre 1970 e 1974, nos últimos anos da guerra colonial, a defesa levou em média 6,9 % do PIB, mais do que em qualquer outro aliado. Em {ultimo[0]} são {pct(ultimo[1], ultimo[0])} %.</p>
      <div className="nt-leitura" aria-live="polite"><p className="nt-ano">{l[0]}{estimados.includes(l[0]) && <small>estimativa</small>}</p>{SERIES.map(([nome, cor], s) => <p key={nome} style={{ "--c": cor } as React.CSSProperties}><span><i />{nome}</span><b>{pct(l[s + 1], l[0])}<small> %</small></b></p>)}</div>
      <div className="nt-grafico" ref={caixa} role="slider" tabIndex={0} aria-label="Percorrer os anos" aria-valuemin={linhas[0][0]} aria-valuemax={linhas.at(-1)![0]} aria-valuenow={l[0]} aria-valuetext={`${l[0]}: Portugal ${pct(l[1], l[0])} %`}
        onPointerDown={(e) => { pelo(e.clientX); }} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) pelo(e.clientX); }} onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(linhas.length - 1, k + s))); } }}>
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" data-visto={visto ? "" : undefined}>
          {[0, 2, 4, 6].map((v) => <g key={v} className="nt-regua" data-zero={v === 0 ? "" : undefined}><line x1={0} x2={w - 32} y1={Y(v)} y2={Y(v)} />{v > 0 && <text x={w} y={Y(v) + 4.5} textAnchor="end">{v} %</text>}</g>)}
          {linhas.map((x, i) => (x[0] % passo === 0 && x[0] < 2025 ? <text key={x[0]} x={X(i)} y={h - 8} textAnchor="middle" className="nt-eixo">{x[0]}</text> : null))}
          {[2, 1, 0].map((s) => <path key={s} d={riscos[s]} pathLength={1} className="nt-risco" data-pt={s === 0 ? "" : undefined} style={{ stroke: SERIES[s][1], "--i": s } as React.CSSProperties} />)}
          <g className="nt-cursor" style={{ transform: `translateX(${X(k)}px)` }}><line y1={0} y2={h - m.b} />{[2, 1, 0].map((s) => <circle key={s} r={s === 0 ? 8 : 6} style={{ fill: SERIES[s][1], transform: `translateY(${Y(l[s + 1])}px)` }} />)}</g>
        </svg>
      </div>
      <p className="nt-momento" key={momento ?? "nada"}>{momento ? <><b>{l[0]}.</b> {momento}</> : <span data-sem-imagem="">Percorra a linha para ver cada ano.</span>}</p>
      <p className="org-fonte">Fonte: NATO, <a href="https://www.nato.int/en/what-we-do/introduction-to-nato/defence-expenditures-and-natos-5-commitment">Defence Expenditure of NATO Countries</a> e comunicados anuais desde 1971</p>
    </section>
  );
}
