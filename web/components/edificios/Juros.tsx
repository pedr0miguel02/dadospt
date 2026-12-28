"use client";

/** O que se decide em Frankfurt e o que se paga em Portugal: a taxa do BCE e o custo dos novos créditos à habitação, mês a mês. Arrasta-se para ler. */
import { useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { PontoTaxa } from "@/lib/edificiosDados";
import { emPeriodo, periodoLongo } from "@/lib/periodos";
import { useLargura } from "@/lib/useLargura";

const dec = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace("-", "−"), CAPITAL = 150000, MESES = 360;
const prestacao = (t: number) => { const j = t / 1200; return (CAPITAL * j) / (1 - Math.pow(1 + j, -MESES)); };

export function Juros({ pontos }: { pontos: PontoTaxa[] }) {
  const [k, setK] = useState(pontos.length - 1), [ref, L] = useLargura<HTMLDivElement>(1100), pega = useRef(false), pe = L < 600, A = pe ? 270 : 360, m = { e: pe ? 30 : 40, d: 16, c: 14, b: 30 };
  const min = Math.floor(Math.min(...pontos.map((p) => Math.min(p.bce, p.casa)))), max = Math.ceil(Math.max(...pontos.map((p) => Math.max(p.bce, p.casa)))), x = (i: number) => m.e + ((L - m.e - m.d) * i) / (pontos.length - 1), y = (v: number) => m.c + ((A - m.c - m.b) * (max - v)) / (max - min), p = pontos[k];
  const casa = pontos.map((q, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(q.casa).toFixed(1)}`).join(""), bce = pontos.map((q, i) => (i ? `H${x(i).toFixed(1)}V${y(q.bce).toFixed(1)}` : `M${x(0).toFixed(1)} ${y(q.bce).toFixed(1)}`)).join("");
  const ler = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(pontos.length - 1, Math.round(((e.clientX - r.left - m.e) / (L - m.e - m.d)) * (pontos.length - 1))))); };
  const tecla = (e: React.KeyboardEvent) => { const d = ({ ArrowRight: 1, ArrowLeft: -1, PageUp: 12, PageDown: -12, Home: -1e4, End: 1e4 } as Record<string, number>)[e.key]; if (!d) return; e.preventDefault(); setK((v) => Math.max(0, Math.min(pontos.length - 1, v + d))); };
  const anos = pontos.flatMap((q, i) => (q.mes.endsWith("-01") && Number(q.mes.slice(0, 4)) % (pe ? 5 : 2) === (pe ? 0 : 1) ? [i] : []));
  return (
    <section className="edf-juros-seccao" data-fundo="amarelo" aria-labelledby="edf-juros">
      <TituloSeccao id="edf-juros" fonte="Banco Central Europeu (taxa da facilidade permanente de depósito e estatísticas das taxas de juro)">Taxas do BCE e juros do crédito à habitação em Portugal<Info sobre="estas duas taxas"><Ler>A linha azul é a taxa do Banco Central Europeu e a preta é a taxa dos novos créditos à habitação em Portugal. A segunda tende a acompanhar a primeira, com algum atraso. Passe o rato ou toque para ver cada mês.</Ler>A do BCE é a taxa da facilidade permanente de depósito, no último dia de cada mês. A do crédito é o custo dos novos empréstimos à habitação em Portugal, que o BCE publica todos os meses: a média das taxas contratadas, fixas e variáveis. A prestação é um cálculo do Lusómetro, com prestações iguais, só com capital e juros, sem seguros nem comissões.</Info></TituloSeccao>
      <p className="edf-frase" aria-live="polite">{emPeriodo(p.mes, "mensal").replace(/^./, (c) => c.toUpperCase())}, a taxa do BCE era de <b className="edf-t-bce">{dec(p.bce)}&nbsp;%</b> e um novo crédito à habitação custava <b className="edf-t-casa">{dec(p.casa)}&nbsp;%</b>. Com essa taxa, um empréstimo de 150&nbsp;000&nbsp;€ a 30 anos tinha uma prestação de <b>{Math.round(prestacao(p.casa)).toLocaleString("pt-PT", { useGrouping: "always" })}&nbsp;€ por mês</b>.</p>
      <div className="edf-grafico" ref={ref} role="slider" tabIndex={0} aria-label="Mês" aria-valuemin={0} aria-valuemax={pontos.length - 1} aria-valuenow={k} aria-valuetext={`${periodoLongo(p.mes, "mensal")}: taxa do BCE ${dec(p.bce)} %, crédito à habitação ${dec(p.casa)} %`} onKeyDown={tecla}
        onPointerDown={(e) => { pega.current = true; e.currentTarget.setPointerCapture(e.pointerId); ler(e); }} onPointerMove={(e) => { if (pega.current || e.pointerType === "mouse") ler(e); }} onPointerUp={() => { pega.current = false; }} onPointerCancel={() => { pega.current = false; }}>
        <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} aria-hidden="true">
          {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((v) => <g key={v}><line className="edf-grade" data-zero={v === 0 || undefined} x1={m.e} x2={L - m.d} y1={y(v)} y2={y(v)} /><text x={m.e - 8} y={y(v) + 4} textAnchor="end">{String(v).replace("-", "−")}</text></g>)}
          {anos.map((i) => <text key={i} x={x(i)} y={A - 8} textAnchor="middle">{pontos[i].mes.slice(0, 4)}</text>)}
          <path className="edf-l-bce" d={bce} /><path className="edf-l-casa" d={casa} />
          <line className="edf-mira" x1={x(k)} x2={x(k)} y1={m.c - 6} y2={A - m.b} /><circle className="edf-p-bce" cx={x(k)} cy={y(p.bce)} r={6.5} /><circle className="edf-p-casa" cx={x(k)} cy={y(p.casa)} r={6.5} />
        </svg>
      </div>
      <p className="edf-chave edf-chave-taxas"><span><i className="edf-t-casa" />Novos créditos à habitação em Portugal</span><span><i className="edf-t-bce" />Taxa do BCE</span><small>Em percentagem, por ano</small></p>
    </section>
  );
}
