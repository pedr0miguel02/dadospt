"use client";

/** O rendimento por habitante de Portugal desde 1530, em percentagem do de outro país: quando esteve perto e quando ficou para trás. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { num, relativo } from "@/lib/historia";
import { useLargura } from "@/lib/useLargura";

const PAISES: Record<string, [string, string, string]> = { GBR: ["Reino Unido", "no Reino Unido", "ao Reino Unido"], ESP: ["Espanha", "em Espanha", "a Espanha"], FRA: ["França", "em França", "a França"], NLD: ["Países Baixos", "nos Países Baixos", "aos Países Baixos"] };
const MARCOS: [number, string][] = [[1580, "União Ibérica"], [1697, "Ouro do Brasil"], [1807, "Invasões"], [1910, "República"], [1974, "25 de Abril"]];
export function Riqueza({ series }: { series: Record<string, [number, number][]> }) {
  const [p, setP] = useState("GBR"), [ref, L] = useLargura<HTMLDivElement>(1200), [i, setI] = useState<number | null>(null), H = L < 700 ? 340 : 410;
  const lisos = useMemo(() => relativo(series.PRT, series[p]), [series, p]);
  const max = Math.max(110, Math.ceil(Math.max(...lisos.map((q) => q.m)) / 20) * 20), X = (a: number) => ((a - 1530) / (2022 - 1530)) * L, Y = (v: number) => H - 26 - (v / max) * (H - 60);
  const linha = lisos.map((q, k) => `${k && q.a - lisos[k - 1].a < 12 ? "L" : "M"}${X(q.a).toFixed(1)} ${Y(q.m).toFixed(1)}`).join(""), topo = lisos.reduce((a, b) => (b.m > a.m ? b : a)), baixo = lisos.reduce((a, b) => (b.m < a.m ? b : a)), q = i === null ? lisos[lisos.length - 1] : lisos[i];
  const mexe = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(), a = 1530 + ((e.clientX - r.left) / r.width) * 492; let k = 0; lisos.forEach((x, j) => { if (Math.abs(x.a - a) < Math.abs(lisos[k].a - a)) k = j; }); setI(k); };
  return (
    <section className="hh-seccao" aria-labelledby="hh-riqueza">
      <TituloSeccao id="hh-riqueza" fonte="Projeto Maddison, Universidade de Groningen">Rendimento por habitante comparado com outros países<Info sobre="estes valores"><Ler>A altura é o rendimento médio por habitante em Portugal, em percentagem do rendimento do outro país. A linha dos 100 % corresponde a valores iguais: quanto mais abaixo, menor o rendimento em Portugal em comparação.</Ler>PIB por habitante, em dólares internacionais de 2011, da base de dados do projeto Maddison, da Universidade de Groningen. Até ao século XIX são reconstruções feitas por historiadores a partir de salários, preços e colheitas, e devem ser lidas como ordem de grandeza. Até 1950, a linha é a média de onze anos centrada em cada ano; a partir de 1950, é o valor do próprio ano.</Info></TituloSeccao>
      <Seletor legenda="Portugal comparado com" valor={p} onMudar={(v) => { setP(v); setI(null); }} opcoes={Object.entries(PAISES).map(([valor, [rotulo]]) => ({ valor, rotulo, curto: valor === "GBR" ? "R. Unido" : valor === "NLD" ? "P. Baixos" : undefined }))} />
      <p className="hh-frase" aria-live="polite">Em <b>{q.a}</b>, o rendimento por habitante em Portugal era <b>{num(q.m)} %</b> do rendimento {PAISES[p][1]}.</p>
      <div className="hh-riqueza" ref={ref} onPointerMove={mexe} onPointerDown={mexe} onPointerLeave={() => setI(null)}>
        <svg width={L} height={H} role="img" aria-label={`Rendimento por habitante de Portugal em percentagem do rendimento ${PAISES[p][1]}: o máximo foi ${num(topo.m)} % em ${topo.a} e o mínimo ${num(baixo.m)} % em ${baixo.a}`}>
          <path d={`${linha.replace(/M/g, (m, k: number) => (k ? "L" : m))}L${L} ${H - 26}L0 ${H - 26}Z`} className="hh-serra" />
          <line x1="0" x2={L} y1={Y(100)} y2={Y(100)} className="hh-igual" /><text x={L - 2} y={Y(100) - 8} textAnchor="end" className="hh-igual-t">Igual {PAISES[p][2]}</text>
          <path d={linha} className="hh-crista" />
          {(L < 880 ? MARCOS.filter(([a]) => a === 1697 || a === 1974) : MARCOS).map(([a, t], k) => <g key={a} className="hh-marco"><line x1={X(a)} x2={X(a)} y1={H - 26} y2={H - 56} /><text x={X(a) + (X(a) > L - 80 ? -5 : 5)} y={H - 42} textAnchor={X(a) > L - 80 ? "end" : "start"}>{t}</text></g>)}
          {[topo, baixo].map((x, k) => <g key={k} transform={`translate(${X(x.a)} ${Y(x.m)})`} className="hh-extremo" data-baixo={k ? "" : undefined}><circle r="5" /><text y={k ? (H - 26 - Y(x.m) > 56 ? (L < 700 ? 21 : 25) : -14) : (Math.abs(Y(x.m) - Y(100)) < 34 ? Y(100) - Y(x.m) : 0) - 13} textAnchor={X(x.a) < 60 ? "start" : X(x.a) > L - 60 ? "end" : "middle"}>{num(x.m)} % em {x.a}</text></g>)}
          {i !== null && <g transform={`translate(${X(q.a)} 0)`} className="hh-agora"><line y1="10" y2={H - 26} /><circle cy={Y(q.m)} r="6" /></g>}
          {[1550, 1650, 1750, 1850, 1950].map((a) => <text key={a} x={X(a)} y={H - 6} textAnchor="middle" className="hh-ano">{a}</text>)}
        </svg>
      </div>
    </section>
  );
}
