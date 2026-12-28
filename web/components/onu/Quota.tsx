"use client";

/** Contribuições para o orçamento da ONU: um círculo por país, do tamanho da sua parte do orçamento, com a bandeira dentro; e a parte de Portugal ano a ano. */
import { useEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoBandeira } from "@/lib/bandeirasImagem";

const p = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 3 });
export interface Paga { c: string; nome: string; v: number; x: number; y: number; r: number }

export function Quota({ quota, paises, raio, hoje, pago, fonte }: { quota: [number, number][]; paises: Paga[]; raio: number; hoje: number; pago: { valor: string; dia: string } | null; fonte: React.ReactNode }) {
  const atual = Math.max(0, quota.findIndex(([a]) => a === hoje)), [k, setK] = useState(atual), [quem, setQuem] = useState("PT"), [visto, setVisto] = useState(false), caixa = useRef<HTMLDivElement>(null), degraus = useRef<HTMLDivElement>(null), maior = Math.max(...quota.map((q) => q[1])), pico = quota.find((q) => q[1] === maior)!, lugar = paises.findIndex((x) => x.c === quem) + 1, e = paises[lugar - 1], dois = paises[0].v + paises[1].v;
  useEffect(() => { const c = caixa.current; if (!c) return; const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { rootMargin: "200px 0px", threshold: 0.1 }); io.observe(c); return () => io.disconnect(); }, []);
  const pelo = (x: number) => { const r = degraus.current!.getBoundingClientRect(); setK(Math.max(0, Math.min(quota.length - 1, Math.floor(((x - r.left) / r.width) * quota.length)))); };
  return (
    <section className="ou-quota" aria-labelledby="quota">
      <div className="ou-quota-texto">
        <TituloSeccao id="quota">Contribuições para o orçamento da ONU<Info sobre="a quota"><Ler>Cada círculo é um país e a área é proporcional à sua contribuição. Toque num círculo para ver o valor. As barras mostram a evolução da contribuição de Portugal desde 1955.</Ler>Cada país paga uma parte do orçamento regular da ONU de acordo com a dimensão da sua economia, com um máximo de 22 %. A tabela é revista de três em três anos. As missões de paz e as agências, como a UNICEF, têm orçamentos próprios.</Info></TituloSeccao>
        <p className="org-abre">Em {hoje} coube a Portugal {p(quota[atual][1])} % do orçamento regular{pago && <>: {pago.valor} milhões de dólares, pagos a {pago.dia}</>}. É a {paises.findIndex((x) => x.c === "PT") + 1}.ª maior parte dos {paises.length} países. {paises[0].nome} e {paises[1].nome} pagam, juntos, {Math.round(dois)} %.</p>
        <p className="ou-quota-quem" aria-live="polite"><b>{p(e.v)} %</b><span>{e.nome}, {lugar}.º lugar</span></p>
        <h3>Contribuição de Portugal desde {quota[0][0]}</h3>
        <p className="ou-quota-leitura" aria-live="polite"><b>{p(quota[k][1])} %</b><span>em {quota[k][0]}{quota[k][0] === pico[0] && ", o máximo"}</span></p>
        <div className="ou-degraus" ref={degraus} data-visto={visto ? "" : undefined} role="slider" tabIndex={0} aria-label="Percorrer os anos" aria-valuemin={quota[0][0]} aria-valuemax={quota.at(-1)![0]} aria-valuenow={quota[k][0]} aria-valuetext={`${quota[k][0]}: ${p(quota[k][1])} %`} onPointerDown={(e) => pelo(e.clientX)} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) pelo(e.clientX); }} onPointerLeave={() => setK(atual)} onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(quota.length - 1, k + s))); } }}>{quota.map(([a, v], i) => <i key={a} style={{ "--v": v / maior, "--i": i } as React.CSSProperties} data-aqui={i === k ? "" : undefined} />)}</div>
        <p className="org-fonte">{fonte}</p>
      </div>
      <div className="ou-bolhas" ref={caixa} data-visto={visto ? "" : undefined}>
        <svg viewBox={`${-raio} ${-raio} ${raio * 2} ${raio * 2}`} role="group" aria-label="Contribuição de cada país para o orçamento da ONU">
          <defs><clipPath id="ou-circulo" clipPathUnits="objectBoundingBox"><circle cx={0.5} cy={0.5} r={0.5} /></clipPath></defs>
          {paises.map((x, i) => <g key={x.c} className="ou-bolha" data-pt={x.c === "PT" ? "" : undefined} data-aqui={x.c === quem ? "" : undefined} style={{ "--i": i, transformOrigin: `${x.x}px ${x.y}px` } as React.CSSProperties} onClick={() => setQuem(x.c)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setQuem(x.c); }} data-dica={`<b>${x.nome}</b> ${p(x.v)} %`}>
            <circle cx={x.x} cy={x.y} r={x.r} />
            {visto && x.r > 5 && <image href={enderecoBandeira(x.c.toLowerCase(), true)} x={x.x - x.r} y={x.y - x.r} width={x.r * 2} height={x.r * 2} clipPath="url(#ou-circulo)" preserveAspectRatio="xMidYMid slice" />}
            <circle cx={x.x} cy={x.y} r={x.r} className="ou-aro" />
          </g>)}
        </svg>
      </div>
    </section>
  );
}
