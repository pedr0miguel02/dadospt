"use client";

/**
 * Trabalhadores das câmaras (DGAL): pictogramas de mulheres e homens e a evolução de cada sexo.
 * Ao passar o rato ou o dedo pelo gráfico, lê-se cada ano; na página do concelho, os pictogramas e o
 * número seguem o ano escolhido.
 */
import { useLayoutEffect, useRef, useState } from "react";

import { Leitura, usePeriodo } from "@/components/GraficosPeriodo";
import { Homem, Mulher } from "@/components/Pictogramas";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");

/** Dez pessoas: as mulheres primeiro, na proporção (arredondada) das mulheres. */
export function DezPessoas({ mulheres, homens }: { mulheres: number; homens: number }) {
  const k = Math.round((mulheres / Math.max(mulheres + homens, 1)) * 10);
  return (
    <span className="tb-pictos" role="img" aria-label={`${n(mulheres)} mulheres e ${n(homens)} homens: cerca de ${k} em cada 10 são mulheres`}>
      {Array.from({ length: 10 }, (_, i) => (i < k ? <Mulher key={i} className="picto-mulher" /> : <Homem key={i} className="picto-homem" />))}
    </span>
  );
}

type Estado = ReturnType<typeof usePeriodo>;

/** Duas linhas, mulheres e homens, ao longo dos anos; o quadro por cima dá os valores do ano escolhido. */
export function LinhasSexo({ anos, valores, alto = 200, estado }: {
  anos: number[];
  valores: ([number, number] | null)[];
  alto?: number;
  /** Para partilhar o ano escolhido com outros elementos (ex.: os pictogramas). */
  estado?: Estado;
}) {
  const pontos = anos.map((a, i) => ({ a, v: valores[i] })).filter((p): p is { a: number; v: [number, number] } => !!p.v);
  const proprio = usePeriodo(pontos.length, pontos.length - 1);
  const { atual, setFixo, setSobre, teclas } = estado ?? proprio;
  const caixa = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(560);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setW(Math.max(260, Math.round(el.clientWidth)));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if (pontos.length < 2) return null;
  const H = alto;
  const M = { t: 14, r: 78, b: 24, l: 8 };
  const max = Math.max(...pontos.flatMap((p) => p.v)) * 1.08;
  const x = (i: number) => M.l + (i / (pontos.length - 1)) * (W - M.l - M.r);
  const y = (v: number) => M.t + (1 - v / max) * (H - M.t - M.b);
  const linha = (k: 0 | 1) => pontos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v[k]).toFixed(1)}`).join(" ");
  const ult = pontos[pontos.length - 1];
  const [yM, yH] = [y(ult.v[1]), y(ult.v[0])];
  const afastar = Math.abs(yM - yH) < 18 ? (18 - Math.abs(yM - yH)) / 2 : 0;
  const p = pontos[atual];
  const todosAnos = (W - M.l - M.r) / pontos.length >= 40;
  const indice = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    return Math.max(0, Math.min(pontos.length - 1, Math.round(((px - M.l) / (W - M.l - M.r)) * (pontos.length - 1))));
  };
  const texto = `${p.a}: ${n(p.v[1])} mulheres, ${n(p.v[0])} homens, ${n(p.v[0] + p.v[1])} no total`;
  return (
    <div className="gper tb-grafico">
      <Leitura
        periodo={String(p.a)}
        linhas={[
          { nome: "Mulheres", valor: n(p.v[1]), cor: "gp-cor-mulheres" },
          { nome: "Homens", valor: n(p.v[0]), cor: "gp-cor-homens" },
          { nome: "Total", valor: n(p.v[0] + p.v[1]) },
        ]}
      />
      <div
        ref={caixa}
        className="gp-area"
        role="slider"
        tabIndex={0}
        aria-label="Trabalhadores por sexo em cada ano. Use as setas para mudar de ano."
        aria-valuemin={0}
        aria-valuemax={pontos.length - 1}
        aria-valuenow={atual}
        aria-valuetext={texto}
        onKeyDown={teclas}
      >
        <svg
          className="tb-linhas"
          viewBox={`0 0 ${W} ${H}`}
          aria-hidden="true"
          onPointerMove={(e) => setSobre(indice(e))}
          onPointerDown={(e) => setFixo(indice(e))}
          onPointerLeave={() => setSobre(null)}
        >
          {[0.5, 1].map((f) => <line key={f} className="tb-grelha" x1={M.l} x2={W - M.r} y1={y((max * f) / 1.08)} y2={y((max * f) / 1.08)} />)}
          <line className="tb-base" x1={M.l} x2={W - M.r} y1={y(0)} y2={y(0)} />
          <line className="gp-cursor" x1={x(atual)} x2={x(atual)} y1={M.t - 6} y2={y(0)} />
          <path className="tb-linha tb-m" d={linha(1)} />
          <path className="tb-linha tb-h" d={linha(0)} />
          {pontos.map((q, i) => (
            <g key={q.a}>
              <circle className="tb-ponto tb-m" cx={x(i)} cy={y(q.v[1])} r={i === atual ? 5 : 2.2} />
              <circle className="tb-ponto tb-h" cx={x(i)} cy={y(q.v[0])} r={i === atual ? 5 : 2.2} />
              {(todosAnos || i === 0 || i === pontos.length - 1 || i === atual) && (
                <text
                  className={`tb-ano${i === atual ? " ativo" : ""}`}
                  x={x(i)}
                  y={H - 6}
                  textAnchor={todosAnos ? "middle" : i === 0 ? "start" : i === pontos.length - 1 ? "end" : "middle"}
                  opacity={!todosAnos && i !== atual && Math.abs(x(i) - x(atual)) < 40 ? 0 : 1}
                >
                  {q.a}
                </text>
              )}
            </g>
          ))}
          <text className="tb-fim tb-m" x={W - M.r + 10} y={yM + (yM <= yH ? -afastar : afastar) + 4}>Mulheres</text>
          <text className="tb-fim tb-h" x={W - M.r + 10} y={yH + (yH < yM ? -afastar : afastar) + 4}>Homens</text>
        </svg>
      </div>
    </div>
  );
}

/** Página do concelho: o número, os pictogramas e o gráfico seguem o mesmo ano. */
export function TrabalhadoresCamara({ anos, valores }: { anos: number[]; valores: ([number, number] | null)[] }) {
  const pontos = anos.map((a, i) => ({ a, v: valores[i] })).filter((p): p is { a: number; v: [number, number] } => !!p.v);
  const estado = usePeriodo(pontos.length, pontos.length - 1);
  if (!pontos.length) return null;
  const p = pontos[estado.atual];
  const [h, m] = p.v;
  return (
    <div className="cm-pessoas">
      <div>
        <p className="cm-pessoas-numero"><b>{n(h + m)}</b> em {p.a}</p>
        <DezPessoas mulheres={m} homens={h} />
        <p className="ele-nota">{n(m)} mulheres e {n(h)} homens nos serviços municipais.</p>
      </div>
      <LinhasSexo anos={anos} valores={valores} alto={180} estado={estado} />
    </div>
  );
}
