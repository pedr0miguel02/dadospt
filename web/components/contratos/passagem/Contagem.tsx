"use client";

/** A contagem decrescente: um mostrador em que cada minuto é um dia. Para fora, os contratos assinados antes da meia-noite de 31 de dezembro; para dentro, os assinados nesse dia e depois. */
import { useMemo } from "react";

import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { euros, percentagem } from "@/lib/euros";
import { useLargura } from "@/lib/useLargura";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const data = (faltam: number) => { const d = new Date(Date.UTC(2025, 11, 31 - faltam)); return { id: d.toISOString().slice(5, 10), nome: `${d.getUTCDate()} de ${MES[d.getUTCMonth()]}` }; };

export function Contagem({ dias, comDia }: { dias: Record<string, [number, number]>; comDia: number }) {
  const [caixa, W] = useLargura<HTMLDivElement>(560), L = Math.min(W, 560), c = L / 2, R = L * 0.29, fora = L * 0.18, dentro = L * 0.115;
  const antes = useMemo(() => Array.from({ length: 60 }, (_, i) => ({ f: i + 1, ...data(i + 1) })).map((x) => ({ ...x, v: dias[x.id] ?? [0, 0] })), [dias]), depois = useMemo(() => Array.from({ length: 32 }, (_, i) => ({ f: -i, ...data(-i) })).map((x) => ({ ...x, v: dias[x.id] ?? [0, 0] })), [dias]);
  const max = Math.max(...antes.map((x) => x.v[0]), ...depois.map((x) => x.v[0])), nd = depois.reduce((s, x) => s + x.v[0], 0), semana = antes.filter((x) => x.f <= 7).reduce((s, x) => s + x.v[0], 0), pico = [...antes, ...depois].reduce((m, x) => (x.v[0] > m.v[0] ? x : m)), ang = (f: number) => ((-f * 6 - 90) * Math.PI) / 180;
  const barra = (f: number, a: number, b: number) => { const t = ang(f); return { x1: (c + Math.cos(t) * a).toFixed(1), y1: (c + Math.sin(t) * a).toFixed(1), x2: (c + Math.cos(t) * b).toFixed(1), y2: (c + Math.sin(t) * b).toFixed(1) }; };
  return (
    <section className="parlamento-seccao" aria-labelledby="psg-contagem">
      <TituloSeccao id="psg-contagem">
        {n0(semana)} contratos assinados na última semana do ano
        <Info sobre="o mostrador">Cada minuto do mostrador é um dia, e a meia-noite de 31 de dezembro está em cima. As barras para fora, contra os ponteiros, são os contratos assinados nos 60 dias anteriores; as de dentro, os assinados no próprio dia 31 e em janeiro. Somam-se todas as passagens de ano desde 2012, sem os contratos que juntam outras festas. Dos {n0(comDia)} com data, alguns foram assinados antes e não cabem aqui. Os concertos de Ano Novo são em janeiro, por isso parte dos contratos de janeiro não vem atrasada. O dia é o que a entidade registou.</Info>
      </TituloSeccao>
      <div className="psg-contagem">
        <div ref={caixa}>
          <svg data-denso width={L} height={L} viewBox={`0 0 ${L} ${L}`} role="group" aria-label="Contratos por dia de assinatura, até à meia-noite de 31 de dezembro" style={{ display: "block", margin: "0 auto" }}>
            <circle className="face" cx={c} cy={c} r={R} />
            {[0, 10, 20, 30, 40, 50].map((f) => { const t = ang(f), q = R + fora + (f === 0 ? 10 : 12); return <g key={f}><line className={f ? "guia" : "guia zero"} {...barra(f, f ? R : R - dentro - 6, R + fora)} /><text x={(c + Math.cos(t) * q).toFixed(1)} y={(c + Math.sin(t) * q + 4).toFixed(1)} textAnchor={f === 0 || f === 30 ? "middle" : f < 30 ? "end" : "start"} className={f ? undefined : "meia"}>{f ? (L < 440 && f !== 30 ? f : `${f} dias`) : "00:00"}</text></g>; })}
            {antes.map((x, i) => <g key={x.id} data-dica={`${x.nome}: ${x.f === 1 ? "falta 1 dia" : `faltam ${x.f} dias`}\n${n0(x.v[0])} ${x.v[0] === 1 ? "contrato" : "contratos"}\n${euros(x.v[1])}`}><line className="alvo" {...barra(x.f, R, R + fora)} /><line className="antes" pathLength={1} style={{ animationDelay: `${(60 - i) * 14}ms` }} {...barra(x.f, R + 2, R + 2 + (x.v[0] / max) * (fora - 2))} /></g>)}
            {depois.map((x, i) => <g key={x.id} data-dica={`${x.nome}\n${n0(x.v[0])} ${x.v[0] === 1 ? "contrato" : "contratos"}\n${euros(x.v[1])}`}><line className="alvo" {...barra(x.f, R - dentro, R)} /><line className="depois" pathLength={1} style={{ animationDelay: `${860 + i * 14}ms` }} {...barra(x.f, R - 3, R - 3 - (x.v[0] / max) * (dentro - 3))} /></g>)}
            <text className="centro" x={c} y={c - 2} textAnchor="middle" style={{ fontSize: L * 0.085 }}>{n0(nd)}</text><text x={c} y={c + 17} textAnchor="middle">no dia 31 ou depois</text>
          </svg>
        </div>
        <dl className="psg-dias">
          <div><dt>O dia com mais</dt><dd>{pico.nome}</dd><dd className="nota">{n0(pico.v[0])} contratos, somando todos os anos</dd></div>
          <div><dt>Na última semana</dt><dd>{percentagem((semana / comDia) * 100)}</dd><dd className="nota">dos contratos com data, de 24 a 30 de dezembro</dd></div>
          <div><dt>No próprio dia 31</dt><dd>{n0(depois[0].v[0])}</dd><dd className="nota">contratos, no valor de {euros(depois[0].v[1])}</dd></div>
        </dl>
      </div>
      <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
    </section>
  );
}
