"use client";

/**
 * De cada cem concursos, quantos já tinham contrato assinado ao fim de tantos dias: três curvas (obras, bens e serviços) e uma régua
 * que se arrasta. Ao lado, o que o contrato custa em relação ao preço base conforme quantos concorreram.
 */
import { useMemo, useState } from "react";

import type { Desfecho } from "@/lib/concursosTipos";
import { tipoDe } from "@/lib/concursosTipos";
import { percentagem } from "@/lib/euros";

const L = 720, A = 330, ESQ = 50, DIR = 8, CIMA = 14, BAIXO = 30;
const meses = (d: number) => (d < 45 ? `${d} dias` : `${Math.round(d / 30)} ${Math.round(d / 30) === 1 ? "mês" : "meses"}`);

export function DoAnuncioAoContrato({ d }: { d: Desfecho }) {
  const curvas = useMemo(() => ["b", "s", "o"].filter((t) => d.curvas[t]?.pontos.length > 4).map((t) => ({ t, tipo: tipoDe(t), pontos: d.curvas[t].pontos })), [d]);
  const max = Math.min(...curvas.map((c) => c.pontos.at(-1)![0]));
  const [dia, setDia] = useState(120);
  const x = (v: number) => ESQ + (v / max) * (L - ESQ - DIR);
  const y = (p: number) => CIMA + (1 - p / 100) * (A - CIMA - BAIXO);
  const em = (c: (typeof curvas)[number], v: number) => { const p = c.pontos.find((q) => q[0] === v)!; return (p[2] / p[1]) * 100; };
  const mexer = (ev: React.PointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const v = (((ev.clientX - r.left) / r.width) * L - ESQ) / (L - ESQ - DIR) * max;
    setDia(Math.max(0, Math.min(max, Math.round(v / 15) * 15)));
  };
  return (
    <div className="dac">
      <p className="dac-frase" aria-live="polite">Ao fim de <b>{meses(dia)}</b>, de cada 100 concursos já tinham contrato assinado:</p>
      <ul className="dac-numeros">{curvas.map((c) => <li key={c.t} className={`gc-${c.tipo.cor}`}><b>{Math.round(em(c, dia))}</b><span><i className={`gc-ponto gc-${c.tipo.cor}`} />{c.tipo.nome}</span></li>)}</ul>
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Percentagem dos concursos com contrato assinado, por dia. ${curvas.map((c) => `${c.tipo.nome}: ${percentagem(em(c, 90))} ao fim de três meses, ${percentagem(em(c, 180))} ao fim de seis`).join("; ")}.`} onPointerMove={mexer} onPointerDown={mexer}>
        {[0, 25, 50, 75, 100].map((p) => <g key={p}><line x1={ESQ} x2={L - DIR} y1={y(p)} y2={y(p)} className="dac-grelha" /><text x={ESQ - 8} y={y(p) + 4} textAnchor="end" className="dac-eixo">{p}</text></g>)}
        {[0, 180, 360, 540, 720].filter((v) => v <= max).map((v) => <text key={v} x={x(v)} y={A - 8} textAnchor={v === 0 ? "start" : v === max ? "end" : "middle"} className="dac-eixo">{v === 0 ? "Anúncio" : `${v / 30} meses`}</text>)}
        <line x1={x(dia)} x2={x(dia)} y1={CIMA} y2={A - BAIXO} className="dac-regua" />
        {curvas.map((c) => <path key={c.t} d={`M${c.pontos.filter((p) => p[0] <= max).map((p) => `${x(p[0]).toFixed(1)} ${y((p[2] / p[1]) * 100).toFixed(1)}`).join("L")}`} className={`dac-linha gc-${c.tipo.cor}`} />)}
        {curvas.map((c) => <circle key={c.t} cx={x(dia)} cy={y(em(c, dia))} r={7} className={`dac-ponto gc-${c.tipo.cor}`} />)}
      </svg>
      <label className="dac-deslizar" data-sem-imagem=""><span className="sr-only">Dias depois do anúncio</span><input type="range" min={0} max={max} step={15} value={dia} aria-valuetext={meses(dia)} onChange={(e) => setDia(Number(e.target.value))} /></label>
    </div>
  );
}

/** O preço do contrato em percentagem do preço base, pelo número de concorrentes: a faixa tem metade dos contratos e a linha passa no do meio. */
export function QuantosConcorrem({ linhas }: { linhas: Desfecho["concorrentes"] }) {
  const LL = 520, AA = 400, e = 58, b = 44, c = 26;
  const min = Math.floor(Math.min(...linhas.map((l) => l[2])) / 10) * 10;
  const passo = (LL - e - 24) / (linhas.length - 1);
  const x = (i: number) => e + 12 + i * passo;
  const y = (p: number) => c + ((100 - p) / (100 - min)) * (AA - c - b);
  const linha = (k: 2 | 3 | 4) => linhas.map((l, i) => `${x(i).toFixed(1)} ${y(l[k]).toFixed(1)}`);
  return (
    <svg className="qc" viewBox={`0 0 ${LL} ${AA}`} role="img" aria-label={`Preço do contrato em percentagem do preço base. ${linhas.map((l, i) => `${i === linhas.length - 1 ? `${l[0]} ou mais` : l[0]} ${l[0] === 1 ? "concorrente" : "concorrentes"}: ${percentagem(l[3])}`).join("; ")}.`}>
      {Array.from({ length: (100 - min) / 10 + 1 }, (_, i) => min + i * 10).map((p) => <g key={p}><line x1={e} x2={LL} y1={y(p)} y2={y(p)} className="dac-grelha" /><text x={e - 8} y={y(p) + 4} textAnchor="end" className="dac-eixo">{p} %</text></g>)}
      <path d={`M${linha(4).join("L")}L${linha(2).reverse().join("L")}Z`} className="qc-faixa" />
      <path d={`M${linha(3).join("L")}`} className="qc-meio" />
      {linhas.map((l, i) => <g key={l[0]}><circle cx={x(i)} cy={y(l[3])} r={6.5} className="qc-ponto" /><text x={x(i)} y={y(l[3]) - 14} textAnchor={i === 0 ? "start" : "middle"} className="qc-valor">{Math.round(l[3])}</text><text x={x(i)} y={AA - 18} textAnchor="middle" className="dac-eixo qc-x">{i === linhas.length - 1 ? `${l[0]} +` : l[0]}</text></g>)}
    </svg>
  );
}
