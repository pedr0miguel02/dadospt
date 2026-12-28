"use client";

/** Quanto do continente fica acima de cada altitude: a curva é o próprio comando, e o mapa apaga o que fica por baixo. */
import { useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { CAIXA, MapaTerreno, usePais } from "@/components/relevo/MapaTerreno";
import { corAltitude, metros, rgb } from "@/lib/relevo";
import { useLargura } from "@/lib/useLargura";

const pct = (v: number) => (v >= 10 ? v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 }) : v >= 0.1 ? v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 }) : v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2, minimumFractionDigits: 2 }));

export function Acima({ hipso, altos, area }: { hipso: number[]; /** O ponto mais alto de cada concelho do continente. */ altos: number[]; area: number }) {
  const seccao = useRef<HTMLElement>(null), pais = usePais(seccao), [h, setH] = useState(400), [caixa, larg] = useLargura<HTMLDivElement>(640), arrasta = useRef(false);
  const L = Math.max(280, larg), A = 190, X = (v: number) => (v / 1990) * L, Y = (p: number) => 14 + (1 - p / 100) * (A - 40), v = hipso[Math.min(hipso.length - 1, Math.round(h / 10))], n = altos.filter((x) => x >= h).length;
  const curva = hipso.map((p, i) => `${i ? "L" : "M"}${X(i * 10).toFixed(1)} ${Y(p).toFixed(1)}`).join("");
  const de = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setH(Math.max(0, Math.min(1990, Math.round((((e.clientX - r.left) / r.width) * 1990) / 10) * 10))); };
  const km2 = (v / 100) * area;
  return (
    <section className="rl-acima" aria-labelledby="rl-acima" ref={seccao}>
      <TituloSeccao id="rl-acima">Área do continente acima de cada altitude<Info sobre="esta conta"><Ler>Mova o ponto para escolher uma altitude. O número é a percentagem do continente acima dessa altitude, assinalada a cor no mapa.</Ler>Percentagem da área do continente acima de cada altitude, calculada com o modelo europeu Copernicus em quadrados de 100 metros, dentro dos limites da Carta Administrativa Oficial de Portugal. O modelo inclui a copa das árvores e os edifícios.</Info></TituloSeccao>
      <div className="rl-acima-grelha">
        <div className="rl-acima-texto">
          <p className="rl-acima-numero"><Rolo texto={`${pct(v)} %`} /></p>
          <p className="rl-acima-frase" aria-live="polite">do continente está acima dos <b>{metros(h)}</b>: {km2 >= 1 ? `${km2.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }).replace(/\s/g, "\u00a0")}\u00a0km²` : "menos de 1 km²"}. {n === 0 ? "Nenhum concelho atinge esta altitude." : n === altos.length ? "Todos os concelhos têm terreno a esta altitude." : n === 1 ? "Apenas um concelho atinge esta altitude." : `Atingem esta altitude ${n} dos ${altos.length} concelhos.`}</p>
          <div className="rl-curva" ref={caixa}>
            <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} aria-hidden="true" onPointerDown={(e) => { arrasta.current = true; e.currentTarget.setPointerCapture(e.pointerId); de(e); }} onPointerMove={(e) => arrasta.current && de(e)} onPointerUp={() => { arrasta.current = false; }} onPointerCancel={() => { arrasta.current = false; }}>
              <defs><linearGradient id="rl-curva-cor" gradientUnits="userSpaceOnUse" x1={0} x2={X(2000)} y1={0} y2={0}>{[0, 120, 300, 500, 800, 1100, 1500, 2000].map((k) => <stop key={k} offset={k / 2000} stopColor={rgb(corAltitude(Math.max(1, k)))} />)}</linearGradient><clipPath id="rl-curva-corte"><rect x={X(h)} y={0} width={L} height={A} /></clipPath></defs>
              <path className="rl-curva-fundo" d={`${curva}L${L} ${Y(0)}L0 ${Y(0)}Z`} /><path d={`${curva}L${L} ${Y(0)}L0 ${Y(0)}Z`} fill="url(#rl-curva-cor)" clipPath="url(#rl-curva-corte)" />
              <line className="rl-chao" x1={0} x2={L} y1={Y(0)} y2={Y(0)} />{[0, 500, 1000, 1500].map((k) => <text key={k} x={X(k)} y={A - 6} textAnchor={k ? "middle" : "start"}>{metros(k)}</text>)}
              <g className="rl-puxador" transform={`translate(${X(h)} 0)`}><line y1={6} y2={Y(0)} /><circle cy={Y(v)} r={11} /></g>
            </svg>
            <label className="rl-cursor rl-cursor-curva" data-sem-imagem=""><span className="sr-only">Altitude</span><input type="range" min={0} max={1990} step={10} value={h} onChange={(e) => setH(Number(e.target.value))} aria-valuetext={`${h} metros: ${pct(v)} por cento do continente`} /></label>
          </div>
        </div>
        <div className="rl-acima-mapa" style={{ aspectRatio: `${CAIXA.w} / ${CAIXA.h}` }}><MapaTerreno pais={pais} acima={h} /></div>
      </div>
    </section>
  );
}
