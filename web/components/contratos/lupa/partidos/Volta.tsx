"use client";

/**
 * Os contratos de todas as câmaras nos seis meses antes e nos seis meses depois de cada eleição autárquica, ao lado do que se passa nos
 * anos sem eleições. A média dos seis períodos anteriores é 100.
 */
import { curveMonotoneX, line } from "d3-shape";
import { useState } from "react";

import { useLargura } from "@/lib/useLargura";
import type { Calendario } from "@/lib/mandatosTipos";

import { mediana, usePartidos } from "./dados";
import { CamaraACamara } from "./CamaraACamara";
import { Espera } from "./Espera";

const DIA = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 });
const LADO = 6;
/** «nos 30 dias a seguir à eleição», «de 31 a 60 dias antes» */
const quando = (k: number) => { const antes = k < LADO, d = antes ? LADO - 1 - k : k - LADO; return d === 0 ? (antes ? "nos 30 dias antes da eleição" : "nos 30 dias depois da eleição") : `de ${d * 30 + 1} a ${d * 30 + 30} dias ${antes ? "antes" : "depois"}`; };

export function Volta() {
  const [ref, d, erro] = usePartidos<HTMLDivElement>();
  return <div ref={ref}>{d ? <><Grafico c={d.calendario} />{d.eleicoes.t.length > 0 && <CamaraACamara d={d} />}</> : <Espera erro={erro} altura={490} />}</div>;
}

function Grafico({ c }: { c: Calendario }) {
  const [caixa, L] = useLargura<HTMLDivElement>(900);
  const [medida, setMedida] = useState<"n" | "v">("n");
  const [k, setK] = useState(LADO);
  const [so, setSo] = useState<string | null>(null);
  const A = L < 560 ? 320 : 400, M = { e: L < 560 ? 34 : 46, d: 12, t: 30, b: 42 };
  const outros = Object.values(c.outros), com = Object.entries(c.eleicoes);
  const faixa = Array.from({ length: LADO * 2 }, (_, i) => { const v = outros.map((x) => x[medida][i]).filter((x): x is number => x !== null); return { min: Math.min(...v), max: Math.max(...v), med: mediana(v) }; });
  const topo = Math.ceil(Math.max(...faixa.map((f) => f.max), ...com.flatMap(([, x]) => x[medida].map((v) => v ?? 0))) / 20) * 20;
  const x = (i: number) => Math.round((M.e + ((i + 0.5) / (LADO * 2)) * (L - M.e - M.d)) * 10) / 10, y = (v: number) => Math.round((A - M.b - (v / topo) * (A - M.b - M.t)) * 10) / 10;
  const linha = (v: (number | null)[]) => line<number | null>().defined((q) => q !== null).curve(curveMonotoneX).digits(1).x((_, i) => x(i)).y((q) => y(q!))(v) ?? "";
  const area = `${linha(faixa.map((f) => f.max))}L${faixa.map((f, i) => `${x(LADO * 2 - 1 - i)},${y(faixa[LADO * 2 - 1 - i].min)}`).join("L")}Z`;
  const meio = M.e + (L - M.e - M.d) / 2, mover = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(LADO * 2 - 1, Math.floor(((e.clientX - r.left - M.e) / (L - M.e - M.d)) * LADO * 2)))); };
  const nesse = com.map(([a, v]) => [a, v[medida][k], v.contratos[k]] as const).filter((q) => q[1] !== null);
  return (
    <>
      <div className="ptd-topo">
        <p aria-live="polite"><b>{quando(k).replace(/^./, (t) => t.toUpperCase())}</b>, as câmaras {medida === "n" ? "assinaram" : "contrataram"} entre <b>{n(Math.min(...nesse.map((q) => q[1]!)))}{medida === "v" && "\u00a0€"}</b> e <b>{n(Math.max(...nesse.map((q) => q[1]!)))}{medida === "n" ? " contratos" : "\u00a0€"}</b> por cada 100{medida === "v" && "\u00a0€"} de um mês normal. Nos anos sem eleições são {n(faixa[k].med)}{medida === "v" && "\u00a0€"}.</p>
        <div className="es-opcoes ptd-medida" role="group" aria-label="O que se mede"><button type="button" aria-pressed={medida === "n"} onClick={() => setMedida("n")}>Número</button><button type="button" aria-pressed={medida === "v"} onClick={() => setMedida("v")}>Valor</button></div>
      </div>
      <p className="ptd-dica">O mês normal é a média dos seis meses antes da eleição e corresponde ao 100 do gráfico. Cada linha é uma eleição e cada ponto são 30 dias: abaixo de 100, as câmaras {medida === "n" ? "assinaram menos contratos" : "contrataram menos"} do que num mês normal.</p>
      <div ref={caixa} className="vle">
        <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} role="slider" tabIndex={0} aria-label="Contratos das câmaras antes e depois das eleições. Use as setas para percorrer os períodos." aria-valuemin={1} aria-valuemax={LADO * 2} aria-valuenow={k + 1}
          aria-valuetext={`${quando(k)}: ${nesse.map((q) => `${q[0]}, ${n(q[1]!)} %`).join("; ")}; anos sem eleições, ${n(faixa[k].med)} %`} onPointerMove={mover} onPointerDown={mover}
          onKeyDown={(e) => { const s = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(LADO * 2 - 1, k + s))); } }}>
          {[0, 50, 100, 150, 200].filter((v) => v <= topo).map((v) => <g key={v} className={v === 100 ? "vle-cem" : "vle-grelha"}><line x1={M.e} x2={L - M.d} y1={y(v)} y2={y(v)} /><text x={M.e - 7} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
          <path d={area} className="vle-faixa" />
          <path d={linha(faixa.map((f) => f.med))} className="vle-mediana" />
          <rect x={M.e + (k / (LADO * 2)) * (L - M.e - M.d)} width={(L - M.e - M.d) / (LADO * 2)} y={M.t} height={A - M.b - M.t} className="vle-aqui" />
          <text x={0} y={M.t - 14} className="vle-rotulo">100 = mês normal</text><line x1={meio} x2={meio} y1={M.t - 8} y2={A - M.b} className="vle-dia" /><text x={meio} y={M.t - 14} textAnchor="middle" className="vle-rotulo">Dia da eleição</text>
          {com.map(([a, v], i) => <g key={a} className={`vle-linha vle-${i}${so && so !== a ? " fora" : ""}`}><path d={linha(v[medida])} pathLength={1} />{v[medida].map((q, j) => q !== null && <circle key={j} cx={x(j)} cy={y(q)} r={j === k ? 5.5 : 3} />)}</g>)}
          {(L < 560 ? [0, 3, 8, 11] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).map((i) => <text key={i} x={x(i)} y={A - M.b + 18} textAnchor="middle" className="vle-eixo">{i < LADO ? `−${(LADO - i) * 30}` : `+${(i - LADO + 1) * 30}`}</text>)}
          <text x={meio} y={A - 4} textAnchor="middle" className="vle-eixo">Dias antes e depois da eleição</text>
        </svg>
      </div>
      <ul className="vle-legenda">
        {com.map(([a], i) => <li key={a} className={`vle-${i}`}><button type="button" aria-pressed={so === a} onClick={() => setSo(so === a ? null : a)}><i aria-hidden="true" />{DIA.format(new Date(`${c.datas[a]}T00:00:00Z`))}</button></li>)}
        <li className="vle-sem"><i aria-hidden="true" />Anos sem eleições: a faixa vai do ano mais baixo ao mais alto e o tracejado é o do meio</li>
      </ul>
    </>
  );
}
