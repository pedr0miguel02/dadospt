"use client";

/** Em que dia se assina o Natal: uma barra por dia, de 1 de outubro a 31 de janeiro, com o dia 25 marcado. */
import { useMemo } from "react";

import "@/components/graficos/mosaico.css";

import { Info, Ler } from "@/components/Info";
import { Ambito } from "@/components/contratos/Nivel";
import { TituloSeccao } from "@/components/TituloSeccao";
import { euros } from "@/lib/euros";
import { useLargura } from "@/lib/useLargura";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), MESES = [["10", "outubro", 31], ["11", "novembro", 30], ["12", "dezembro", 31], ["01", "janeiro", 31]] as const;
const TODOS = MESES.flatMap(([m, nome, n]) => Array.from({ length: n }, (_, i) => ({ id: `${m}-${String(i + 1).padStart(2, "0")}`, d: i + 1, mes: nome }))), NATAL = TODOS.findIndex((x) => x.id === "12-25");

export function Dias({ dias, comDia }: { dias: Record<string, [number, number]>; comDia: number }) {
  const [caixa, W] = useLargura<HTMLDivElement>(900), A = 210, passo = W / TODOS.length, v = useMemo(() => TODOS.map((x) => dias[x.id] ?? [0, 0]), [dias]), max = Math.max(...v.map((x) => x[0])), y = (n: number) => (n / max) * (A - 26);
  const depois = v.slice(NATAL).reduce((s, x) => s + x[0], 0), pico = v.reduce((m, x, i) => (x[0] > v[m][0] ? i : m), 0), xn = (NATAL + 0.5) * passo;
  return (
    <section className="parlamento-seccao nat-dias" aria-labelledby="nat-dias">
      <TituloSeccao id="nat-dias">
        {n0(depois)} contratos assinados depois do Natal
        <Info sobre="os dias de assinatura"><Ler>Cada coluna é um dia e a altura é o número de contratos assinados. Os contratos à direita da linha, na zona vermelha, foram assinados depois do dia de Natal.</Ler>Contratos de Natal desde 2012, pelo dia em que foram assinados, somando todas as épocas. Dos {n0(comDia)} com data, mostram-se os assinados entre 1 de outubro e 31 de janeiro. Alguns dos assinados depois do dia 25 abrangem também a passagem de ano ou os Reis. O dia é o que a entidade registou.</Info>
      </TituloSeccao>
      <Ambito nivel="pais" />
      <p className="parlamento-nota">Contratos de Natal assinados em cada dia, de outubro a janeiro, somando todos os anos desde 2012. O dia com mais: {TODOS[pico].d} de {TODOS[pico].mes}, com {n0(v[pico][0])}.</p>
      <div ref={caixa}>
        <svg data-denso className="nat-barras" width={W} height={A + 26} viewBox={`0 0 ${W} ${A + 26}`} role="group" aria-label="Contratos de Natal por dia de assinatura">
          <rect className="passado" x={xn} y={0} width={W - xn} height={A} />
          {TODOS.map((x, i) => { const h = y(v[i][0]); return <g key={x.id} data-dica={`${x.d} de ${x.mes}\n${n0(v[i][0])} ${v[i][0] === 1 ? "contrato" : "contratos"}\n${euros(v[i][1])}`}><rect className="alvo" x={passo * i} y={0} width={passo} height={A} /><rect className={i >= NATAL ? "barra depois" : "barra"} x={passo * i + passo * 0.14} y={A - h} width={passo * 0.72} height={h} rx={Math.min(1.5, passo * 0.3)} style={{ animationDelay: `${i * 6}ms` }} /></g>; })}
          <line className="linha" x1={xn} x2={xn} y1={14} y2={A} /><circle className="marca" cx={xn} cy={8} r={5} />
          <text className="dia" x={xn - 9} y={12} textAnchor="end">25 de dezembro</text>
          <line className="base" x1={0} x2={W} y1={A} y2={A} />
          {MESES.reduce<{ i: number; l: React.ReactNode[] }>((s, [m, nome, n]) => { s.l.push(<text key={m} x={passo * (s.i + n / 2)} y={A + 19} textAnchor="middle">{nome}</text>); if (s.i) s.l.push(<line key={`${m}l`} className="mes" x1={passo * s.i} x2={passo * s.i} y1={A} y2={A + 7} />); return { i: s.i + n, l: s.l }; }, { i: 0, l: [] }).l}
        </svg>
      </div>
      <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
    </section>
  );
}
