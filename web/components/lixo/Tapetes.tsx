"use client";

/** Para onde vai o lixo do país: quatro tapetes rolantes, cada um com a largura à medida do que leva. */
import { useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { DESTINOS, num, pct } from "@/lib/lixo";
import { useLargura } from "@/lib/useLargura";

/** O desenho no fim de cada tapete: o aterro, a chaminé, a fábrica e a terra. */
const FIM = [
  <g key="a"><path d="M2 58q12-26 26-30 16-5 30 30z" fill="#7a4a2b" /><path d="M14 44q8-8 14-9M34 34q8 2 12 9" stroke="#c98f56" strokeWidth={3} fill="none" strokeLinecap="round" /><path d="M24 26V12h2v14zM25 12h11l-3 4 3 4H25z" fill="#33415e" /></g>,
  <g key="q"><path d="M6 58V32h30v26z" fill="#33415e" /><path d="M38 58V8h12l3 50z" fill="#f2593d" /><path d="M39 16h12M40 24h12" stroke="#fff" strokeWidth={4} /><path d="M44 5q-6-6 2-8t10-4" className="lix-fumo" stroke="#a59a8c" strokeWidth={4} fill="none" strokeLinecap="round" /><path d="m23 36-9 12h6l-3 8 10-12h-6z" fill="#ffc72e" /></g>,
  <g key="r"><g className="lix-roda" fill="none" stroke="#1764f2" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"><path d="M11 29a20 20 0 0 1 35-12" /><path d="M48 6v13H35" /><path d="M49 33a20 20 0 0 1-35 12" /><path d="M12 56V43h13" /></g></g>,
  <g key="c"><path d="M4 58q4-20 26-20t26 20z" fill="#5a3a22" /><path d="M30 40V18" stroke="#0e9384" strokeWidth={4} strokeLinecap="round" /><path d="M30 26q-2-14-18-14 0 14 18 14zM30 20q2-12 18-13 0 13-18 13z" fill="#0e9384" /></g>,
];
export function Tapetes({ anos, destino }: { anos: number[]; destino: number[][] }) {
  const [k, setK] = useState(anos.length - 1), [ref, L] = useLargura<HTMLDivElement>(1160), v = destino[k], t = v.reduce((s, x) => s + x, 0), curto = L < 700, esq = 0, dir = curto ? 66 : 96, W = L - dir - esq, alto = curto ? 250 : 270, folga = curto ? 46 : 44, minimo = 7;
  let y = curto ? 34 : 30; const linhas = v.map((x, i) => { const h = Math.max(minimo, (x / Math.max(...destino.map((d) => d.reduce((s, z) => s + z, 0)))) * alto), y0 = y; y += h + folga; return { i, x, h, y: y0 }; }), H = y - folga + 14;
  return (
    <section className="lix-destino" aria-labelledby="lix-onde">
      <TituloSeccao id="lix-onde" fonte="Eurostat">Destino dos resíduos urbanos<Info sobre="os destinos"><Ler>Cada tapete corresponde a um destino e a espessura é proporcional à quantidade de resíduos. Mova a barra para mudar o ano.</Ler>São os resíduos urbanos tratados em Portugal em cada ano, segundo o Eurostat. O que passa por unidades de triagem ou de tratamento é contado no destino final: a parte não aproveitada é depositada em aterro. A espessura de cada tapete é proporcional às toneladas, na mesma escala em todos os anos.</Info></TituloSeccao>
      <p className="lix-grande lix-tratado" aria-live="polite"><b><Rolo texto={num(t / 1000, 1)} sempre /></b><span>milhões de toneladas tratadas em {anos[k]}</span></p>
      <Correr anos={anos} k={k} setK={setK} ms={420} />
      <div className="lix-tapetes" ref={ref}>
        <svg width={L} height={H} role="img" aria-label={DESTINOS.map((d, i) => `${d.n}: ${pct((v[i] / t) * 100)}`).join("; ")}>
          {linhas.map(({ i, x, h, y: y0 }) => { const d = DESTINOS[i], n = Math.max(1, Math.round(h / 13)), passo = 26; return (
            <g key={d.n}>
              <text x={0} y={y0 - 9} className="lix-rotulo"><tspan className="lix-pct">{pct((x / t) * 100)}</tspan><tspan dx={8}>{curto ? d.curto : d.n}</tspan><tspan dx={8} className="lix-ton">{num(x)} mil t</tspan></text>
              <clipPath id={`lix-c${i}`}><rect x={0} y={y0} width={W} height={h} rx={Math.min(12, h / 2)} /></clipPath>
              <rect x={0} y={y0} width={W} height={h} rx={Math.min(12, h / 2)} fill={d.cor} opacity={0.2} className="lix-correia" />
              <g clipPath={`url(#lix-c${i})`}><g className="lix-anda">{Array.from({ length: n }, (_, l) => { const cy = y0 + (h / n) * (l + 0.5), rr = Math.min(5.4, (h / n) * 0.42); return <path key={l} d={Array.from({ length: Math.ceil(W / passo) + 2 }, (_, j) => `M${(j * passo - passo + ((l * 11) % passo)).toFixed(1)} ${cy.toFixed(1)}h0`).join("")} stroke={d.cor} strokeWidth={rr * 2} strokeLinecap="round" fill="none" />; })}</g></g>
              <g transform={`translate(${L - dir + (curto ? 8 : 18)} ${(y0 + h / 2 - (curto ? 27 : 33)).toFixed(1)}) scale(${curto ? 0.86 : 1.1})`}>{FIM[i]}</g>
            </g>); })}
        </svg>
      </div>
    </section>
  );
}
