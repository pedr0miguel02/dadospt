"use client";

/** Dois prédios de cem janelas, Portugal e a média europeia: as acesas são os jovens dos 25 aos 34 anos que vivem com os pais. */
import { useMemo, useState } from "react";

import type { JovensEmCasa } from "@/lib/jovensCasa";

const COLUNAS = 10;
/** A ordem por que as janelas se acendem: espalhadas, mas sempre a mesma. */
const ORDEM = (() => { const v = Array.from({ length: 100 }, (_, i) => i); let s = 7; for (let i = 99; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [v[i], v[j]] = [v[j], v[i]]; } const p = new Array<number>(100); v.forEach((q, i) => { p[q] = i; }); return p; })();

function Predio({ nome, valor, classe }: { nome: string; valor: number | null; classe: string }) {
  const acesas = valor === null ? 0 : Math.round(valor);
  return (
    <figure className={`jn-predio ${classe}`}>
      <figcaption><b>{valor === null ? "sem valor" : `${valor.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1 })} %`}</b>{nome}</figcaption>
      <svg viewBox="0 0 230 268" role="img" aria-label={`${nome}: ${acesas} em cada 100 vivem com os pais.`}>
        <path d="M8 20h214v248H8z" className="jn-parede" /><path d="M2 12h226v10H2z" className="jn-telhado" />
        {ORDEM.map((o, i) => <rect key={i} x={20 + (i % COLUNAS) * 19.4} y={32 + Math.floor(i / COLUNAS) * 21} width={14} height={15} rx={1.6} className={o < acesas ? "acesa" : "apagada"} />)}
        <path d="M100 246h30v22h-30z" className="jn-porta" />
      </svg>
    </figure>
  );
}

export function Janelas({ d }: { d: JovensEmCasa }) {
  const [k, setK] = useState(d.anos.length - 1);
  const linha = useMemo(() => { const todos = [...d.pt, ...d.ref.filter((v): v is number => v !== null)]; const [lo, hi] = [Math.min(...todos) - 2, Math.max(...todos) + 2]; const x = (i: number) => 6 + (i / (d.anos.length - 1)) * 388; const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo)) * 74; const l = (v: (number | null)[]) => { let s = "", novo = true; v.forEach((q, i) => { if (q === null) { novo = true; return; } s += `${novo ? "M" : "L"}${x(i).toFixed(1)} ${y(q).toFixed(1)}`; novo = false; }); return s; }; return { pt: l(d.pt), ref: l(d.ref), x, y }; }, [d]);
  return (
    <div className="jn">
      <div className="jn-predios">
        <Predio nome="Portugal" valor={d.pt[k]} classe="pt" />
        <Predio nome={d.nomeRef} valor={d.ref[k] ?? null} classe="ue" />
      </div>
      <div className="jn-tempo">
        <p className="jn-ano" aria-live="polite"><b>{d.anos[k]}</b> De cada 100 jovens dos 25 aos 34 anos, <strong>{Math.round(d.pt[k])}</strong> viviam com os pais em Portugal{d.ref[k] !== null && d.ref[k] !== undefined && <> e <strong>{Math.round(d.ref[k]!)}</strong> na {d.nomeRef}</>}.</p>
        <svg viewBox="0 0 400 90" aria-hidden="true"><path d={linha.ref} className="jn-l ue" /><path d={linha.pt} className="jn-l pt" /><line x1={linha.x(k)} x2={linha.x(k)} y1={2} y2={88} className="jn-regua" /><circle cx={linha.x(k)} cy={linha.y(d.pt[k])} r={5} className="jn-b pt" />{d.ref[k] !== null && d.ref[k] !== undefined && <circle cx={linha.x(k)} cy={linha.y(d.ref[k]!)} r={5} className="jn-b ue" />}</svg>
        <input type="range" min={0} max={d.anos.length - 1} value={k} aria-label="Ano" aria-valuetext={d.anos[k]} onChange={(e) => setK(Number(e.target.value))} />
        <p className="jn-pontas" aria-hidden="true"><span>{d.anos[0]}</span><span>{d.anos.at(-1)}</span></p>
        <ul className="jn-legenda"><li><i className="acesa" />Vive com os pais</li><li><i className="apagada" />Já saiu de casa dos pais</li></ul>
      </div>
    </div>
  );
}
