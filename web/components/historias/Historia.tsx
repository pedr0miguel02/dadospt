"use client";

/**
 * Uma história com dados: o texto desce em passos e o gráfico, preso ao lado (ou em cima, no telemóvel), muda a
 * cada passo. A linha desenha-se, as barras crescem e os valores em destaque aparecem no fim. Passar ou arrastar o
 * dedo pelo gráfico mostra o valor de cada período.
 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { numero } from "@/lib/formato";
import type { PassoH, SerieH } from "@/lib/historias";
import { TituloSeccao } from "@/components/TituloSeccao";

/** "**assim**" → <strong>assim</strong> */
function Texto({ t }: { t: string }) {
  return <>{t.split(/(\*\*[^*]+\*\*)/).map((p, k) => (p.startsWith("**") ? <strong key={k}>{p.slice(2, -2)}</strong> : <Fragment key={k}>{p}</Fragment>))}</>;
}

function passoBonito(alcance: number) {
  const bruto = alcance / 4;
  const ordem = 10 ** Math.floor(Math.log10(bruto));
  for (const m of [1, 2, 2.5, 5, 10]) if (bruto <= m * ordem) return m * ordem;
  return 10 * ordem;
}

function useMedida() {
  const ref = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ w: 640, h: 420 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setM({ w: Math.max(280, el.clientWidth), h: Math.max(220, el.clientHeight) });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, m] as const;
}

function Grafico({ passo, indice }: { passo: PassoH; indice: number }) {
  const [caixa, { w, h }] = useMedida();
  const estreito = w < 520;
  const comMarcas = (passo.marcas?.length ?? 0) > 0;
  const M = { e: estreito ? 40 : 52, d: estreito ? 14 : 22, t: comMarcas ? 58 : 34, b: 30 };
  const todos = passo.series.flatMap((s) => s.pontos.filter((p) => passo.desde === undefined || p.x >= passo.desde));
  const barras = passo.tipo === "barras";
  const xs = todos.map((p) => p.x);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const largura = barras ? (x1 - x0) / Math.max(1, passo.series[0].pontos.filter((p) => p.x >= x0).length - 1) : 0;
  const dx0 = x0 - largura / 2, dx1 = x1 + largura / 2;
  let y0 = Math.min(...todos.map((p) => p.v), passo.referencia?.v ?? Infinity);
  let y1 = Math.max(...todos.map((p) => p.v), passo.referencia?.v ?? -Infinity);
  if (passo.zero) { y0 = Math.min(0, y0); y1 = Math.max(0, y1); }
  const pas = passoBonito(y1 - y0 || 1);
  y0 = Math.floor(y0 / pas) * pas;
  y1 = Math.ceil(y1 / pas) * pas;
  if (y1 === y0) y1 = y0 + pas;
  const X = (x: number) => M.e + ((x - dx0) / (dx1 - dx0 || 1)) * (w - M.e - M.d);
  const Y = (v: number) => M.t + (1 - (v - y0) / (y1 - y0)) * (h - M.t - M.b);
  const marcasY: number[] = [];
  for (let v = y0; v <= y1 + pas / 1000; v += pas) marcasY.push(Number(v.toFixed(6)));
  // Anos no eixo: um a cada 1, 2, 5 ou 10, conforme o espaço
  const anos = Math.ceil(dx1) - Math.floor(dx0);
  const cabem = Math.max(2, Math.floor((w - M.e - M.d) / (estreito ? 46 : 64)));
  const cadaAno = [1, 2, 5, 10, 20].find((k) => anos / k <= cabem) ?? 20;
  const marcasX: number[] = [];
  for (let a = Math.ceil(dx0 / cadaAno) * cadaAno; a <= dx1; a += cadaAno) marcasX.push(a);
  const casasY = pas < 1 ? (pas < 0.1 ? 2 : 1) : 0;
  const fmtY = (v: number) => (Math.abs(v) >= 10000 ? `${numero(v / 1000, 0)}${" "}mil` : numero(v, casasY));

  // A dica: o período mais perto do dedo ou do rato
  const [dica, setDica] = useState<{ x: number; linhas: { s: SerieH; v: number; p: string }[] } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const mover = (cx: number) => {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return;
    const xv = dx0 + ((cx - r.left) / r.width * w - M.e) / (w - M.e - M.d) * (dx1 - dx0);
    const linhas = passo.series.map((s) => {
      const ps = s.pontos.filter((p) => passo.desde === undefined || p.x >= passo.desde);
      let melhor = ps[0];
      for (const p of ps) if (Math.abs(p.x - xv) < Math.abs(melhor.x - xv)) melhor = p;
      return { s, v: melhor.v, p: melhor.p, x: melhor.x };
    });
    if (!linhas.length) return;
    setDica({ x: linhas[0].x, linhas });
  };
  useEffect(() => setDica(null), [indice]);

  const titulo = passo.series.map((s) => s.rotulo).join(" e ");
  const ultimo = passo.series[0].pontos[passo.series[0].pontos.length - 1];
  return (
    <div className="hi-grafico" ref={caixa}>
      {passo.series.length > 1 && (
        <ul className="hi-legenda" aria-hidden="true">
          {passo.series.map((s) => <li key={s.rotulo} data-fraca={s.fraca ? "" : undefined} style={{ "--c": `var(--hi-${s.cor})` } as React.CSSProperties}><i />{s.rotulo}</li>)}
        </ul>
      )}
      <svg ref={svg} viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img"
        aria-label={`${titulo}${ultimo ? `; último valor, ${ultimo.p}: ${numero(ultimo.v, passo.series[0].casas)}${passo.series[0].sufixo}` : ""}.`}
        onPointerMove={(e) => mover(e.clientX)} onPointerDown={(e) => mover(e.clientX)} onPointerLeave={() => setDica(null)}>
        <text className="hi-eixo-nome" x={M.e - 6} y={M.t - 14}>{passo.eixo}</text>
        {marcasY.map((v) => (
          <g key={v} className="hi-grelha" data-zero={v === 0 ? "" : undefined}>
            <line x1={M.e} x2={w - M.d} y1={Y(v)} y2={Y(v)} />
            <text x={M.e - 8} y={Y(v) + 4} textAnchor="end">{fmtY(v)}</text>
          </g>
        ))}
        {dx1 - dx0 < 1.5
          // Um só ano: o nome de cada mês por baixo da barra
          ? passo.series[0].pontos.filter((p) => p.x >= dx0).map((p) => <text key={p.x} className="hi-ano" x={X(p.x)} y={h - 8} textAnchor="middle">{p.p.split(" ")[0]}</text>)
          : marcasX.map((a) => <text key={a} className="hi-ano" x={X(a)} y={h - 8} textAnchor="middle">{a}</text>)}
        {passo.marcas?.filter((m) => m.x >= dx0 && m.x <= dx1).map((m, k) => (
          <g key={m.rotulo} className="hi-marca">
            <line x1={X(m.x)} x2={X(m.x)} y1={10 + (k % 2) * 15} y2={h - M.b} />
            <text x={X(m.x) + 5} y={20 + (k % 2) * 15}>{estreito && m.curto ? m.curto : m.rotulo}</text>
          </g>
        ))}
        {passo.referencia && (
          <g className="hi-referencia">
            <line x1={M.e} x2={w - M.d} y1={Y(passo.referencia.v)} y2={Y(passo.referencia.v)} />
            <text x={w - M.d} y={Y(passo.referencia.v) - 7} textAnchor="end">{passo.referencia.rotulo}</text>
          </g>
        )}
        <g key={indice} className="hi-dados">
          {passo.series.map((s, k) => {
            const ps = s.pontos.filter((p) => passo.desde === undefined || p.x >= passo.desde);
            if (barras) {
              const bw = Math.max(1.5, (X(x0 + largura) - X(x0)) * 0.72);
              return (
                <g key={k} style={{ "--c": `var(--hi-${s.cor})` } as React.CSSProperties}>
                  {ps.map((p, i) => (
                    <rect key={p.x} className="hi-barra" data-negativa={p.v < 0 ? "" : undefined}
                      x={X(p.x) - bw / 2} width={bw} y={Math.min(Y(p.v), Y(0))} height={Math.max(1, Math.abs(Y(p.v) - Y(0)))}
                      style={{ animationDelay: `${Math.min(900, i * (900 / ps.length))}ms` }} />
                  ))}
                </g>
              );
            }
            const d = ps.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
            return <path key={k} className="hi-linha" data-fraca={s.fraca ? "" : undefined} d={d} pathLength={1} style={{ "--c": `var(--hi-${s.cor})` } as React.CSSProperties} />;
          })}
          {passo.destaques?.map((q, k) => {
            const s = passo.series[q.serie];
            const px = X(q.x), py = Y(q.v);
            const esquerda = px > w * 0.72;
            const baixo = py < M.t + 26;
            return (
              <g key={k} className="hi-destaque" style={{ "--c": `var(--hi-${s.cor})`, animationDelay: `${1000 + k * 180}ms` } as React.CSSProperties}>
                <circle cx={px} cy={py} r={barras ? 0 : 5} />
                {barras
                  ? <text x={px} y={q.v < 0 ? py + 18 : py - 9} textAnchor={px > w - 60 ? "end" : px < M.e + 50 ? "start" : "middle"}>{q.rotulo}</text>
                  : <text x={esquerda ? px - 10 : px + 10} y={baixo ? py + 20 : py - 10} textAnchor={esquerda ? "end" : "start"}>{q.rotulo}</text>}
              </g>
            );
          })}
        </g>
        {dica && (
          <g className="hi-guia" aria-hidden="true">
            <line x1={X(dica.x)} x2={X(dica.x)} y1={M.t} y2={h - M.b} />
            {!barras && dica.linhas.map(({ s, v }) => <circle key={s.rotulo} cx={X(dica.x)} cy={Y(v)} r={4} style={{ fill: `var(--hi-${s.cor})` }} />)}
          </g>
        )}
      </svg>
      {dica && (
        <div className="hi-dica" style={{ left: `${(X(dica.x) / w) * 100}%` }} data-esquerda={X(dica.x) > w * 0.6 ? "" : undefined} aria-hidden="true">
          <strong>{dica.linhas[0].p}</strong>
          {dica.linhas.map(({ s, v }) => (
            <span key={s.rotulo}>
              {passo.series.length > 1 && <i style={{ background: `var(--hi-${s.cor})` }} />}
              {numero(v, s.casas)}{s.sufixo}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function HistoriaPassos({ passos }: { passos: PassoH[] }) {
  const [ativo, setAtivo] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    // Muda de passo quando o cartão passa por uma linha a meio do ecrã (no telemóvel, mais abaixo, longe do gráfico)
    const movel = window.matchMedia("(max-width: 959px)").matches;
    const obs = new IntersectionObserver((entradas) => {
      for (const e of entradas) if (e.isIntersecting) setAtivo(Number((e.target as HTMLElement).dataset.indice));
    }, { rootMargin: movel ? "-60% 0px -39% 0px" : "-48% 0px -48% 0px" });
    refs.current.forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, []);
  const passo = useMemo(() => passos[ativo], [passos, ativo]);
  return (
    <div className="hi-corpo">
      <div className="hi-grafico-caixa">
        <p className="hi-contador" aria-hidden="true">{ativo + 1} de {passos.length}</p>
        <Grafico passo={passo} indice={ativo} />
      </div>
      <div className="hi-passos">
        {passos.map((p, k) => (
          <section key={k} ref={(el) => { refs.current[k] = el; }} data-indice={k} className="hi-passo" data-ativo={k === ativo ? "" : undefined}
            aria-labelledby={`hi-p-${k}`}>
            <div className="hi-cartao">
              <TituloSeccao base="" id={`hi-p-${k}`}>{p.titulo}</TituloSeccao>
              <p><Texto t={p.texto} /></p>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
