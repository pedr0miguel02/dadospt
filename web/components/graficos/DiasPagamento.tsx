"use client";

/**
 * O prazo médio de pagamentos como dias num calendário: um quadrado por dia, pintado até ao dia em que, em média, a câmara
 * paga. Em baixo, a linha dos trimestres: passar por um muda o calendário.
 */
import { useRef, useState } from "react";

import { indicePonteiro } from "@/components/GraficosPeriodo";

import "./graficos.css";

export function DiasPagamento({ trimestres }: { trimestres: { curto: string; longo: string; dias: number }[] }) {
  const [fixo, setFixo] = useState(trimestres.length - 1);
  const fila = useRef<HTMLDivElement>(null);
  const t = trimestres[fixo];
  // O calendário vai pelo menos até aos 90 dias; se a câmara passar disso, cresce de 30 em 30 (até um ano)
  const total = Math.min(Math.max(90, Math.ceil(Math.max(...trimestres.map((x) => x.dias)) / 30) * 30), 360);
  const max = Math.max(...trimestres.map((x) => x.dias), 30);
  const H = 90;
  const x = (i: number) => (trimestres.length > 1 ? (i / (trimestres.length - 1)) * 1000 : 500);
  const y = (v: number) => H - (v / max) * (H - 8);
  const d = trimestres.map((q, i) => (i ? `H${x(i) - 500 / (trimestres.length - 1)}V${y(q.dias)}` : `M0 ${y(q.dias)}`)).join("") + "H1000";
  const mudar = (e: React.PointerEvent) => { const k = indicePonteiro(e, fila.current, trimestres.length); if (k !== null) setFixo(k); };
  return (
    <div className="dp">
      <p className="dp-frase" aria-live="polite"><b>{t.dias.toLocaleString("pt-PT", { useGrouping: "always" })}<small> {t.dias === 1 ? "dia" : "dias"}</small></b><span>em média para pagar aos fornecedores, no fim de {t.longo}</span></p>
      <div className="dp-meses" role="img" aria-label={`${t.dias} dias, em meses de 30 dias`}>
        {Array.from({ length: total / 30 }, (_, m) => (
          <div key={m} className="dp-mes">
            <span className="dp-dias">{Array.from({ length: 30 }, (_, k) => { const dia = m * 30 + k + 1; return <i key={k} className={dia <= t.dias ? (dia > 90 ? "f3" : dia > 60 ? "f2" : "f1") : undefined} />; })}</span>
            <small>{m * 30 + 1} a {(m + 1) * 30} dias</small>
          </div>
        ))}
      </div>
      <div
        ref={fila}
        className="dp-linha"
        role="slider"
        tabIndex={0}
        aria-label="Prazo médio de pagamentos em cada trimestre. Use as setas para mudar de trimestre."
        aria-valuemin={0}
        aria-valuemax={trimestres.length - 1}
        aria-valuenow={fixo}
        aria-valuetext={`Fim de ${t.longo}: ${t.dias} dias`}
        onPointerMove={mudar}
        onPointerDown={mudar}
        onKeyDown={(e) => { const p = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (p) { e.preventDefault(); setFixo((k) => Math.max(0, Math.min(trimestres.length - 1, k + p))); } }}
      >
        <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={`${d}V${H}H0z`} className="dp-fundo" /><path d={d} className="dp-traco" vectorEffect="non-scaling-stroke" />
          {max > 60 && <line x1={0} x2={1000} y1={y(60)} y2={y(60)} className="dp-limite" vectorEffect="non-scaling-stroke" />}
        </svg>
        <span className="dp-ponto" style={{ left: `${x(fixo) / 10}%`, top: `${(y(t.dias) / H) * 100}%` }} />
      </div>
      <p className="gp-eixo-pontas" aria-hidden="true"><span>{trimestres[0].curto}</span><span>{trimestres[trimestres.length - 1].curto}</span></p>
    </div>
  );
}
