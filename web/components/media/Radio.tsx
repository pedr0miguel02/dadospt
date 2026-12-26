"use client";

/** O rádio do quiosque: o mostrador de FM com as rádios licenciadas no concelho. O ponteiro vai para a que se escolher. */
import { useEffect, useState } from "react";

import { mhz, num, type Orgao } from "@/lib/comunicacaoSocial";
import { useLargura } from "@/lib/useLargura";

export function Radio({ l, dono, aoEscolher, onde }: { l: Orgao[]; dono: (o: Orgao) => string; aoEscolher: (o: Orgao) => void; onde: string }) {
  const [caixa, L] = useLargura<HTMLDivElement>(620, 230), com = l.map((o) => ({ o, f: mhz(o.r) })).sort((a, b) => (a.f ?? 999) - (b.f ?? 999)), [sel, setSel] = useState(0), s = com[Math.min(sel, com.length - 1)];
  useEffect(() => setSel(0), [onde]);
  const m = 22, X = (f: number) => m + ((f - 87.5) / 20.5) * (L - 2 * m), H = 92, alvo = s?.f ?? 87.5;
  return (
    <div className="cso-radio">
      <div ref={caixa} className="cso-mostrador">
        <svg viewBox={`0 0 ${L} ${H}`} width={L} height={H} aria-hidden="true" data-sem-movimento="">
          {Array.from({ length: 41 }, (_, k) => 88 + k * 0.5).map((f) => <line key={f} x1={X(f)} x2={X(f)} y1={34} y2={Number.isInteger(f) ? (f % 4 === 0 ? 50 : 45) : 40} />)}
          {[88, 92, 96, 100, 104, 108].map((f) => <text key={f} x={X(f)} y={68} textAnchor="middle">{f}</text>)}<text x={L - 4} y={86} textAnchor="end" className="cso-mhz">MHz</text>
          {com.map(({ o, f }, k) => f && <circle key={k} cx={X(f)} cy={22} r={k === sel ? 7 : 5} data-sel={k === sel ? "" : undefined} data-dica={`${o.n}\n${num(f, 1)} MHz`} onClick={() => setSel(k)} />)}
          <g className="cso-ponteiro" style={{ transform: `translateX(${X(alvo)}px)` }}><line x1={0} x2={0} y1={8} y2={76} /></g>
        </svg>
      </div>
      {s ? (
        <>
          <button type="button" className="cso-estacao" onClick={() => aoEscolher(s.o)} aria-live="polite"><strong>{s.o.n}</strong><span>{s.f ? `${num(s.f, 1)} MHz. ` : ""}{dono(s.o)}</span></button>
          <ul>{com.map(({ o, f }, k) => <li key={k}><button type="button" aria-pressed={k === sel} onClick={() => setSel(k)}>{o.n}{f && com.length < 9 ? <small>{num(f, 1)}</small> : null}</button></li>)}</ul>
        </>
      ) : <p>Não há rádios com licença para este concelho.</p>}
    </div>
  );
}
