"use client";

/** A parte do orçamento da ONU que cabe a Portugal, ano a ano, em degraus. */
import { useEffect, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";

const p = (v: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 3 });

export function Quota({ quota, hoje, pago, fonte }: { quota: [number, number][]; hoje: number; pago: { valor: string; dia: string } | null; fonte: React.ReactNode }) {
  const atual = Math.max(0, quota.findIndex(([a]) => a === hoje)), [k, setK] = useState(atual), [visto, setVisto] = useState(false), caixa = useRef<HTMLDivElement>(null), maior = Math.max(...quota.map((q) => q[1])), pico = quota.find((q) => q[1] === maior)!;
  useEffect(() => { const c = caixa.current; if (!c) return; const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.3 }); io.observe(c); return () => io.disconnect(); }, []);
  const pelo = (x: number) => { const r = caixa.current!.getBoundingClientRect(); setK(Math.max(0, Math.min(quota.length - 1, Math.floor(((x - r.left) / r.width) * quota.length)))); };
  return (
    <section className="ou-quota" aria-labelledby="quota">
      <div><TituloSeccao id="quota">Quanto paga Portugal<Info sobre="a quota">Cada país paga uma parte do orçamento regular da ONU conforme o tamanho da sua economia. A tabela é revista de três em três anos. As missões de paz e as agências, como a UNICEF, têm contas à parte.</Info></TituloSeccao>
        <p className="org-abre">Em {hoje} coube a Portugal {p(quota[atual][1])} % do orçamento regular{pago && <>: {pago.valor} milhões de dólares, pagos a {pago.dia}</>}. O máximo foi {p(maior)} %, em {pico[0]}.</p></div>
      <div className="ou-degraus-caixa"><p className="ou-quota-leitura" aria-live="polite"><b>{p(quota[k][1])} %</b><span>em {quota[k][0]}</span></p>
        <div className="ou-degraus" ref={caixa} data-visto={visto ? "" : undefined} role="slider" tabIndex={0} aria-label="Percorrer os anos" aria-valuemin={quota[0][0]} aria-valuemax={quota.at(-1)![0]} aria-valuenow={quota[k][0]} aria-valuetext={`${quota[k][0]}: ${p(quota[k][1])} %`} onPointerDown={(e) => pelo(e.clientX)} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) pelo(e.clientX); }} onPointerLeave={() => setK(atual)} onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(quota.length - 1, k + s))); } }}>{quota.map(([a, v], i) => <i key={a} style={{ "--v": v / maior, "--i": i } as React.CSSProperties} data-aqui={i === k ? "" : undefined} />)}</div>
        <p className="org-pontas"><span>{quota[0][0]}</span><span>{quota.at(-1)![0]}</span></p></div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
