"use client";

/** Passageiros por mês: uma luz por mês desde 2004, tanto maior quanto mais gente voou. O verão, o Natal e a pandemia veem‑se de longe. */
import { useState } from "react";

import { TituloSeccao } from "@/components/TituloSeccao";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";
import { MESES } from "@/lib/voosTipos";

const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" });

export function Pista({ meses, porMes, fonte }: { meses: string[]; porMes: number[]; fonte: React.ReactNode }) {
  const [k, setK] = useState(() => porMes.indexOf(Math.max(...porMes))), [ref, W] = useLargura<HTMLDivElement>(1160), [caixa, visto] = useVisto<HTMLDivElement>(0.2), a0 = +meses[0].slice(0, 4), a1 = +meses.at(-1)!.slice(0, 4), nAnos = a1 - a0 + 1, largo = W >= 720, m = Math.max(...porMes);
  // Deitada nos ecrãs largos (os anos ao comprido); de pé no telemóvel
  const margem = largo ? 92 : 44, topo = 30, passoA = largo ? (W - margem - 12) / nAnos : 27, passoM = largo ? 34 : (W - margem - 8) / 12, H = largo ? topo + passoM * 12 + 10 : topo + passoA * nAnos + 8, rmax = Math.min(largo ? 15.5 : 12.4, Math.min(passoA, passoM) * 0.47);
  const onde = (i: number) => { const a = +meses[i].slice(0, 4) - a0, q = +meses[i].slice(5) - 1; return largo ? [margem + (a + 0.5) * passoA, topo + (q + 0.5) * passoM] : [margem + (q + 0.5) * passoM, topo + (a + 0.5) * passoA]; };
  const perto = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let melhor = k, d = 1e9; meses.forEach((_, i) => { const [cx, cy] = onde(i), q = Math.hypot(cx - x, cy - y); if (q < d) { d = q; melhor = i; } }); if (d < 40) setK(melhor); };
  const nome = (i: number) => `${MESES[+meses[i].slice(5) - 1]} de ${meses[i].slice(0, 4)}`, antes = k >= 12 ? porMes[k - 12] : null;
  return (
    <section className="vo-pista" data-fundo="marinho" aria-labelledby="vo-pista">
      <TituloSeccao id="vo-pista" ler={<>Cada luz é um mês: as colunas são os anos e as linhas os meses. Quanto maior e mais forte a luz, mais passageiros passaram pelos aeroportos. A redução em 2020 e 2021 corresponde à pandemia.</>}>Passageiros por mês</TituloSeccao>
      <p className="vo-abre">Cada luz é um mês, com uma área proporcional ao número de passageiros nos aeroportos portugueses.</p>
      <p className="vo-mes" aria-live="polite"><b>{n0(porMes[k])}</b> passageiros em {nome(k)}{antes ? <>, {porMes[k] >= antes ? "mais" : "menos"} {Math.abs(Math.round((porMes[k] / antes - 1) * 100)).toLocaleString("pt-PT", { useGrouping: "always" })}&nbsp;% do que um ano antes</> : null}</p>
      <div ref={caixa} data-visto={visto ? "" : undefined}><div ref={ref}>
        <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="slider" tabIndex={0} aria-label="Mês" aria-valuemin={0} aria-valuemax={meses.length - 1} aria-valuenow={k} aria-valuetext={`${nome(k)}: ${n0(porMes[k])} passageiros`} onPointerMove={perto} onPointerDown={perto}
          onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -12, ArrowDown: 12 }[e.key]; if (d) { e.preventDefault(); setK((x) => Math.max(0, Math.min(meses.length - 1, x + d))); } }}>
          {MESES.map((x, q) => (largo ? <text key={x} x={0} y={topo + (q + 0.5) * passoM + 5}>{x}</text> : <text key={x} x={margem + (q + 0.5) * passoM} y={16} textAnchor="middle">{x[0].toUpperCase()}</text>))}
          {Array.from({ length: nAnos }, (_, a) => (largo ? (a % (passoA < 40 ? 2 : 1) === 0 ? <text key={a} x={margem + (a + 0.5) * passoA} y={16} textAnchor="middle">{a0 + a}</text> : null) : <text key={a} x={0} y={topo + (a + 0.5) * passoA + 5}>{a0 + a}</text>))}
          {meses.map((x, i) => { const [cx, cy] = onde(i), r = Math.max(1, rmax * Math.sqrt(porMes[i] / m)); return <g key={x} transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`} data-aqui={i === k ? "" : undefined}><circle r={(r * 1.75).toFixed(1)} className="vo-halo" /><circle r={r.toFixed(1)} className="vo-luz" style={{ "--d": `${(+x.slice(0, 4) - a0) * 60}ms` } as React.CSSProperties} /></g>; })}
        </svg>
      </div></div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
