"use client";

/**
 * Uma história com dados, em cenas: o texto desce e a figura, presa ao lado (ou em cima, no telemóvel), muda de forma e de cor a cada
 * cena. Ao entrar, a cena corre os anos do princípio ao fim, com o número a acompanhar; depois pode-se voltar atrás com a barra ou
 * passando o rato pelo gráfico. O número é sempre o de um período publicado, nunca um valor entre dois.
 */
import { Fragment, useCallback, useEffect, useId, useRef, useState } from "react";

import { Partilhar } from "@/components/Partilhar";
import type { CartaoPartilha } from "@/lib/cartaoPartilha";
import { numero } from "@/lib/formato";
import type { FormaH, FundoH, PassoH, PontoH } from "@/lib/historias";

/** "**assim**" → <strong>assim</strong> */
function Texto({ t }: { t: string }) {
  return <>{t.split(/(\*\*[^*]+\*\*)/).map((p, k) => (p.startsWith("**") ? <strong key={k}>{p.slice(2, -2)}</strong> : <Fragment key={k}>{p}</Fragment>))}</>;
}

function passoBonito(alcance: number) {
  const bruto = alcance / 4, ordem = 10 ** Math.floor(Math.log10(bruto));
  for (const m of [1, 2, 2.5, 5, 10]) if (bruto <= m * ordem) return m * ordem;
  return 10 * ordem;
}

function useMedida() {
  const ref = useRef<HTMLDivElement>(null), [m, setM] = useState({ w: 640, h: 420 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setM({ w: Math.max(240, el.clientWidth), h: Math.max(150, el.clientHeight) }), ro = new ResizeObserver(medir);
    medir(); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, m] as const;
}

const pontosDe = (p: PassoH, k: number) => p.series[k].pontos.filter((q) => p.desde === undefined || q.x >= p.desde);
const cor = (c: number) => `var(--c${c})`;
/** O ponto publicado mais perto, sem passar à frente. */
const ate = (ps: PontoH[], x: number) => { let r = ps[0]; for (const p of ps) { if (p.x > x + 1e-6) break; r = p; } return r; };

/* ---------------------------------------------------------------- Linhas e barras */
function Eixos({ passo, w, h, corrido, x: xc, mover }: { passo: PassoH; w: number; h: number; corrido: number; x: number; mover: (x: number) => void }) {
  const id = useId(), svg = useRef<SVGSVGElement>(null), barras = passo.tipo === "barras", estreito = w < 520, series = passo.series.map((_, k) => pontosDe(passo, k)), todos = series.flat(), xs = todos.map((p) => p.x), x0 = Math.min(...xs), x1 = Math.max(...xs), larg = barras ? (x1 - x0) / Math.max(1, series[0].length - 1) : 0, dx0 = x0 - larg / 2, dx1 = x1 + larg / 2;
  let y0 = Math.min(...todos.map((p) => p.v), passo.referencia?.v ?? Infinity), y1 = Math.max(...todos.map((p) => p.v), passo.referencia?.v ?? -Infinity);
  if (passo.zero || barras) { y0 = Math.min(0, y0); y1 = Math.max(0, y1); }
  const pas = passoBonito(y1 - y0 || 1); y0 = Math.floor(y0 / pas) * pas; y1 = Math.ceil(y1 / pas) * pas; if (y1 === y0) y1 = y0 + pas;
  const casasY = pas < 1 ? (pas < 0.1 ? 2 : 1) : 0, fmtY = (v: number) => (Math.abs(v) >= 10000 ? `${numero(v / 1000, 0)} mil` : numero(v, casasY));
  const M = { e: 12 + 7.4 * Math.max(fmtY(y0).length, fmtY(y1).length, fmtY(y1 - pas).length), d: 8, t: (passo.marcas?.length ? 24 : 6) + (passo.destaques?.length ? 26 : 12), b: barras && passo.destaques?.some((q) => q.v < 0) ? 52 : 26 }, X = (x: number) => M.e + ((x - dx0) / (dx1 - dx0 || 1)) * (w - M.e - M.d), Y = (v: number) => M.t + (1 - (v - y0) / (y1 - y0)) * (h - M.t - M.b);
  const linhasY: number[] = []; for (let v = y0; v <= y1 + pas / 1000; v += pas) linhasY.push(Number(v.toFixed(6)));
  const cabem = Math.max(2, Math.floor(w / (estreito ? 58 : 84))), cada = [1, 2, 5, 10, 20, 50].find((k) => (dx1 - dx0) / k <= cabem) ?? 50, anos: number[] = []; for (let a = Math.ceil(dx0 / cada) * cada; a <= dx1; a += cada) anos.push(a);
  const xr = dx0 + (dx1 - dx0) * corrido;
  const naLinha = (ps: PontoH[], x: number) => { const i = ps.findIndex((p) => p.x >= x); if (i <= 0) return i === 0 ? ps[0].v : ps[ps.length - 1].v; const a = ps[i - 1], b = ps[i]; return a.v + ((b.v - a.v) * (x - a.x)) / (b.x - a.x); };
  const ir = (e: React.PointerEvent) => { const r = svg.current!.getBoundingClientRect(); mover(Math.max(x0, Math.min(x1, dx0 + ((e.clientX - r.left - M.e) / (w - M.e - M.d)) * (dx1 - dx0)))); };
  const xh = Math.max(x0, Math.min(x1, xc)), atual = ate(series[0], xh + larg / 2);
  return (
    <svg ref={svg} data-denso className="hcn-eixos" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) ir(e); }} onPointerDown={ir}>
      <clipPath id={id}><rect x={0} y={0} width={Math.max(0, X(Math.min(dx1, xr)))} height={h} /></clipPath>
      {linhasY.map((v) => <g key={v} className="hcn-grelha" data-zero={v === 0 ? "" : undefined}><line x1={M.e} x2={w} y1={Y(v)} y2={Y(v)} /><text x={M.e - 8} y={Y(v) + 4.5} textAnchor="end">{fmtY(v)}</text></g>)}
      {anos.map((a) => <text key={a} className="hcn-ano" x={X(a)} y={h - 6} textAnchor={X(a) > w - 20 ? "end" : "middle"}>{a}</text>)}
      {passo.marcas?.filter((m) => m.x >= dx0 && m.x <= dx1).map((m, k, l) => { const perto = l.some((o, j) => j > k && X(o.x) - X(m.x) < 130 && X(o.x) > X(m.x)); return <g key={m.rotulo} className="hcn-marca"><line x1={X(m.x)} x2={X(m.x)} y1={6} y2={h - M.b} /><text x={X(m.x) + (perto ? -7 : 7)} y={16} textAnchor={perto ? "end" : "start"}>{estreito && m.curto ? m.curto : m.rotulo}</text></g>; })}
      {passo.referencia && <g className="hcn-referencia"><line x1={M.e} x2={w} y1={Y(passo.referencia.v)} y2={Y(passo.referencia.v)} /><text x={w} y={Y(passo.referencia.v) - 8} textAnchor="end">{passo.referencia.rotulo}</text></g>}
      {barras
        ? series[0].map((p) => { const bw = Math.max(1.4, (X(x0 + larg) - X(x0)) * (series[0].length > 90 ? 0.86 : 0.74)), alt = Math.max(1, Math.abs(Y(p.v) - Y(0))), visto = p.x <= xr; return <rect key={p.x} className={p === atual ? "hcn-barra atual" : "hcn-barra"} x={X(p.x) - bw / 2} width={bw} y={p.v < 0 ? Y(0) : Y(p.v)} height={alt} rx={Math.min(bw / 2.6, 7, alt / 2)} style={{ fill: cor(p.v < 0 && series[0].some((q) => q.v > 0) ? 2 : 1), transform: `scaleY(${visto ? 1 : 0})`, transformOrigin: `0 ${Y(0)}px` }} />; })
        : <g clipPath={`url(#${id})`}>{series.map((ps, k) => { const s = passo.series[k], d = ps.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)},${Y(p.v).toFixed(1)}`).join(""); return <g key={k}>{k === 0 && !s.fraca && <path d={`${d}L${X(ps[ps.length - 1].x)},${Y(Math.max(y0, 0))}L${X(ps[0].x)},${Y(Math.max(y0, 0))}Z`} fill={cor(s.cor)} opacity={0.2} />}<path className="hcn-linha" data-fraca={s.fraca ? "" : undefined} d={d} stroke={cor(s.cor)} /></g>; })}</g>}
      {passo.destaques?.map((q, k) => {
        // O rótulo fica por cima do que há à volta (ou por baixo, num mínimo), para não tapar nem ser atravessado pelos dados
        const px = X(q.x), py = Y(q.v), d = q.rotulo.length * 4.9 + 4, cx = Math.max(M.e + d, Math.min(w - d, px)), visto = q.x <= xr + 1e-6, perto = todos.filter((p) => Math.abs(X(p.x) - cx) < d + 5).map((p) => Y(p.v)), media = perto.reduce((r, v) => r + v, 0) / (perto.length || 1);
        const alto = Math.min(py, ...perto, ...(barras ? [Y(0)] : [])), fundo = Math.max(py, ...perto), baixo = (barras ? q.v < 0 : py > media + 6) && fundo + 30 < h - 22, y = baixo ? fundo + 25 : alto - 13;
        return <g key={k} className="hcn-destaque" data-visto={visto ? "" : undefined}>{Math.abs(y - py) > 34 && <line x1={px} x2={px} y1={py + (baixo ? 9 : -9)} y2={baixo ? y - 18 : y + 5} />}{!barras && <circle cx={px} cy={py} r={5.5} fill={cor(passo.series[q.serie].cor)} />}<text x={cx} y={y} textAnchor="middle">{q.rotulo}</text></g>;
      })}
      {!barras && series.map((ps, k) => { const s = passo.series[k]; return xh >= ps[0].x && !s.fraca && <circle key={k} className="hcn-cabeca" cx={X(xh)} cy={Y(naLinha(ps, xh))} r={8} fill={cor(s.cor)} />; })}
    </svg>
  );
}

/* ---------------------------------------------------------------- Gente: quantos em cada 100 ou 1000 */
const PECAS: Partial<Record<FormaH, string>> = {
  pessoa: "M50 8a17 17 0 1 0 .01 0zM16 92V78a34 34 0 0 1 68 0v14a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4z",
  bebe: "M50 10a26 26 0 1 0 .01 0zM30 66h40a16 16 0 0 1 16 16 12 12 0 0 1-12 12H26a12 12 0 0 1-12-12 16 16 0 0 1 16-16z",
  aliancas: "M36 24a26 26 0 1 0 .01 0zm0 13a13 13 0 1 1-.01 0zM66 24a26 26 0 1 0 .01 0zm0 13a13 13 0 1 1-.01 0z",
  carro: "M8 72V56a10 10 0 0 1 10-10h6l9-16a10 10 0 0 1 9-5h20a10 10 0 0 1 9 5l9 16h4a10 10 0 0 1 10 10v16a4 4 0 0 1-4 4h-7a11 11 0 0 1-22 0H39a11 11 0 0 1-22 0h-5a4 4 0 0 1-4-4z",
  casa: "M50 10 94 48H84v40a4 4 0 0 1-4 4H60V66H40v26H20a4 4 0 0 1-4-4V48H6z",
  ponto: "M50 6a44 44 0 1 0 .01 0z",
};
function Gente({ passo, w, h, x }: { passo: PassoH; w: number; h: number; x: number }) {
  const id = useId(), total = passo.total ?? 100;
  // A grelha com as células maiores que cabem, sem deixar a última fila a meio
  let cols = 10, lado = 0;
  for (const c of total === 100 ? [10, 20, 25] : [25, 40, 50, 100]) { const l = Math.min(w / c, h / (total / c)); if (l > lado) { lado = l; cols = c; } }
  const L = cols * lado, A = (total / cols) * lado, ox = (w - L) / 2;
  const area = (v: number, fim: boolean) => { const cheias = Math.floor(v / cols), resto = (v - cheias * cols) * lado; return fim ? `M0 ${A}h${L}v${-cheias * lado}h${-L}zM${L} ${A - cheias * lado}h${-resto}v${-lado}h${resto}z` : `M0 0h${L}v${cheias * lado}h${-L}zM0 ${cheias * lado}h${resto}v${lado}h${-resto}z`; };
  const forma = PECAS[passo.forma ?? "pessoa"] ?? PECAS.pessoa!, f = total === 100 ? 0.9 : 0.72;
  const padrao = (k: string, c: string) => <pattern key={k} id={`${id}${k}`} width={lado} height={lado} patternUnits="userSpaceOnUse"><path d={forma} fillRule="evenodd" fill={c} transform={`translate(${(lado * (1 - f)) / 2} ${(lado * (1 - f)) / 2}) scale(${(lado * f) / 100})`} /></pattern>;
  return (
    <svg data-denso className="hcn-gente" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <defs>{padrao("n", "var(--n)")}{passo.series.map((s, k) => padrao(String(k), cor(s.cor)))}</defs>
      <g transform={`translate(${ox} ${(h - A) / 2})`}>
        <rect width={L} height={A} fill={`url(#${id}n)`} />
        {passo.series.map((s, k) => { const d = area(ate(s.pontos, x).v, k === 1); return <g key={k}><path d={d} fill="var(--f)" /><path d={d} fill={`url(#${id}${k})`} /></g>; })}
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------- Objeto: a área é o valor */
const OBJETOS: Partial<Record<FormaH, { caixa: [number, number]; d: [string, string][] }>> = {
  casa: { caixa: [100, 104], d: [["1", "M8 48 50 8 92 48v52a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z"], ["2", "M-2 48 46 2a6 6 0 0 1 8 0l48 46-6 6L50 12 4 54z"], ["f", "M40 104V80a10 10 0 0 1 20 0v24z"]] },
  moeda: { caixa: [100, 100], d: [["1", "M50 0a50 50 0 1 0 .01 0z"], ["f", "M50 9a41 41 0 1 0 .01 0zm0 3a38 38 0 1 1-.01 0z"], ["f", "M66 32a22 22 0 1 0 0 36l-5-7a13 13 0 0 1-19-7h16v-6H41v-3h17v-6H43a13 13 0 0 1 18-1z"]] },
  ponto: { caixa: [100, 100], d: [["1", "M50 0a50 50 0 1 0 .01 0z"], ["f", "M50 24a14 14 0 1 0 .01 0zM22 80a28 28 0 0 1 56 0 4 4 0 0 1-4 4H26a4 4 0 0 1-4-4z"]] },
  carro: { caixa: [120, 66], d: [["1", "M0 50V34a12 12 0 0 1 12-12h10L36 6a14 14 0 0 1 11-6h26a14 14 0 0 1 11 6l14 16h10a12 12 0 0 1 12 12v16a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6z"], ["f", "M31 23 42 10a7 7 0 0 1 5-2h10v15zM63 8h10a7 7 0 0 1 5 2l11 13H63z"], ["2", "M28 42a12 12 0 1 0 .01 0zM92 42a12 12 0 1 0 .01 0z"], ["f", "M28 49a5 5 0 1 0 .01 0zM92 49a5 5 0 1 0 .01 0z"]] },
  chama: { caixa: [76, 100], d: [["2", "M36 0c10 22 40 36 40 66a38 34 0 0 1-76 0c0-18 11-26 16-41 7 5 9 10 10 17C36 30 39 16 36 0z"], ["1", "M39 48c5 11 19 18 19 33a20 19 0 0 1-40 0c0-11 7-15 10-24 4 3 5 6 6 10 5-6 6-12 5-19z"]] },
};
function Objeto({ passo, w, h, x }: { passo: PassoH; w: number; h: number; x: number }) {
  const s = passo.series[0], o = OBJETOS[passo.forma ?? "ponto"] ?? OBJETOS.ponto!, p = ate(s.pontos, x), max = Math.max(...s.pontos.map((q) => q.v), passo.referencia?.v ?? 0), [cw, ch] = o.caixa, base = Math.min((w * 0.94) / cw, (h - 38) / ch), e = (v: number) => base * Math.sqrt(v / max), r = passo.referencia ?? { v: s.pontos[0].v, rotulo: s.pontos[0].p }, chao = h - 30, larg = r.rotulo.length * 7.6 + 40;
  const por = (v: number) => `translate(${w / 2 - (cw / 2) * e(v)}px, ${chao - ch * e(v)}px) scale(${e(v)})`, dentro = p.v >= r.v;
  return (
    <svg data-denso className="hcn-objeto" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <path d={`M0 ${chao}H${w}`} className="hcn-chao" />
      <g className="hcn-corpo" style={{ transform: por(p.v) }}>{o.d.map(([c, d], i) => <path key={i} d={d} fillRule="evenodd" fill={c === "f" ? "var(--f)" : `var(--c${c})`} />)}</g>
      <g style={{ transform: por(r.v) }} className="hcn-fantasma" data-dentro={dentro ? "" : undefined}><path d={o.d[0][1]} vectorEffect="non-scaling-stroke" /></g>
      <path className="hcn-fantasma-amostra" d={`M${(w - larg) / 2} ${h - 8}h30`} /><text className="hcn-fantasma-nome" x={(w - larg) / 2 + 40} y={h - 3}>{r.rotulo}</text>
    </svg>
  );
}

/* ---------------------------------------------------------------- Nível: uma forma que se enche */
function Nivel({ passo, w, h, x }: { passo: PassoH; w: number; h: number; x: number }) {
  const id = useId(), v = ate(passo.series[0].pontos, x).v / 100, lamp = passo.forma === "lampada", [cw, ch] = lamp ? [100, 132] : [170, 100], e = Math.min((w * 0.94) / cw, (h * 0.96) / ch), de = lamp ? 4 : 6, ateY = lamp ? 100 : 94, y = ateY - (ateY - de) * v;
  const d = lamp ? "M50 2a48 48 0 0 1 30 85c-5 4-8 9-8 15H28c0-6-3-11-8-15A48 48 0 0 1 50 2z" : "M0 0h22L34 94h102L148 0h22v100H0z";
  return (
    <svg data-denso className="hcn-nivel" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <g transform={`translate(${(w - cw * e) / 2} ${(h - ch * e) / 2}) scale(${e})`}>
        <clipPath id={id}><path d={lamp ? d : "M22 0 34 94h102L148 0z"} /></clipPath>
        {lamp && <path d={d} fill="var(--n)" />}
        <g clipPath={`url(#${id})`}><g className="hcn-agua" style={{ transform: `translateY(${y}px)` }}><path className="cp-onda" d={`M-80 0${"q10 -5 20 0t20 0".repeat(9)}V140H-80z`} fill="var(--c1)" /><path className="cp-onda lenta" d={`M-80 5${"q14 -5 28 0t28 0".repeat(7)}V140H-80z`} fill={lamp ? "var(--c2)" : "var(--c3)"} opacity={lamp ? 0.18 : 0.28} /></g></g>
        {lamp ? <><path d="M30 106h40v6a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4zM34 119h32v4a8 8 0 0 1-8 8H42a8 8 0 0 1-8-8z" fill="var(--t)" />{[25, 50, 75].map((m) => <path key={m} d={`M46 ${100 - 0.96 * m}h8`} stroke="var(--t)" strokeWidth={0.9} opacity={0.6} />)}</> : <><path d="M0 0h22L34 94h102L148 0h22v100H0z" fill="var(--t)" />{[25, 50, 75].map((m) => <path key={m} d={`M${148 - (94 - 0.88 * m) * 0.128} ${94 - 0.88 * m}h-7`} stroke="var(--t)" strokeWidth={0.9} />)}</>}
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------- Meses: o ano em roda */
function Meses({ passo, w, h, x, mover }: { passo: PassoH; w: number; h: number; x: number; mover: (x: number) => void }) {
  const ps = passo.series[0].pontos, max = Math.max(...ps.map((p) => p.v)), R = Math.min(w, h) / 2 - 22, r0 = R * 0.24, atual = ate(ps, x), fatia = (k: number, r: number) => { const a = (k / 12) * Math.PI * 2 + 0.03, b = ((k + 1) / 12) * Math.PI * 2 - 0.03, pt = (g: number, q: number) => `${(Math.sin(g) * q).toFixed(1)} ${(-Math.cos(g) * q).toFixed(1)}`; return `M${pt(a, r0)}L${pt(a, r)}A${r} ${r} 0 0 1 ${pt(b, r)}L${pt(b, r0)}A${r0} ${r0} 0 0 0 ${pt(a, r0)}z`; };
  return (
    <svg data-denso className="hcn-meses" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <g transform={`translate(${w / 2} ${h / 2})`}>
        {ps.map((p, k) => { const r = r0 + (R - r0) * (p.v / max), m = ((k + 0.5) / 12) * Math.PI * 2; return <g key={p.x} onPointerEnter={() => mover(p.x)} onPointerDown={() => mover(p.x)}><path d={fatia(k, R)} fill="var(--n)" /><path className="hcn-fatia" d={fatia(k, p.x <= x + 1e-6 ? r : r0)} fill={cor(p === atual ? 2 : 1)} /><text x={Math.sin(m) * (R + 13)} y={-Math.cos(m) * (R + 13) + 5} textAnchor="middle" data-atual={p === atual ? "" : undefined}>{p.p.split(" ")[0].slice(0, 3)}</text></g>; })}
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------- Espelho: duas séries, uma para cada lado */
function Espelho({ passo, w, h, x, mover }: { passo: PassoH; w: number; h: number; x: number; mover: (x: number) => void }) {
  const [a, b] = passo.series, max = Math.max(...a.pontos.map((p) => p.v), ...b.pontos.map((p) => p.v)), l = b.pontos.map((p) => ({ x: p.x, p: p.p, b: p.v, a: a.pontos.find((q) => q.x === p.x)?.v ?? 0 })), fila = (h - 26) / l.length, meio = 26, L = w / 2 - meio, atual = ate(b.pontos, x).x;
  return (
    <svg data-denso className="hcn-espelho" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <text x={w / 2 - meio} y={14} textAnchor="end">{a.rotulo}</text><text x={w / 2 + meio} y={14}>{b.rotulo}</text>
      {l.map((p, i) => { const y = 26 + i * fila, s = p.x <= x + 1e-6 ? 1 : 0, al = Math.max(3, fila * 0.72); return <g key={p.x} data-atual={p.x === atual ? "" : undefined} onPointerEnter={() => mover(p.x)} onPointerDown={() => mover(p.x)}><rect x={0} y={y} width={w} height={fila} fill="transparent" /><rect className="hcn-braco" x={w / 2 - meio - (p.a / max) * L} y={y + (fila - al) / 2} width={(p.a / max) * L} height={al} rx={Math.min(al / 2, 8)} fill={cor(a.cor)} style={{ transform: `scaleX(${s})`, transformOrigin: `${w / 2 - meio}px 0` }} /><rect className="hcn-braco" x={w / 2 + meio} y={y + (fila - al) / 2} width={(p.b / max) * L} height={al} rx={Math.min(al / 2, 8)} fill={cor(b.cor)} style={{ transform: `scaleX(${s})`, transformOrigin: `${w / 2 + meio}px 0` }} /><text x={w / 2} y={y + fila / 2 + 4.5} textAnchor="middle" className="ano">{p.p}</text></g>; })}
    </svg>
  );
}

/* ---------------------------------------------------------------- A figura de uma cena */
function Figura({ passo, viva }: { passo: PassoH; viva: boolean }) {
  const [caixa, { w, h }] = useMedida(), ps = pontosDe(passo, 0), x0 = Math.min(...passo.series.map((_, k) => pontosDe(passo, k)[0].x)), x1 = Math.max(...passo.series.map((_, k) => { const l = pontosDe(passo, k); return l[l.length - 1].x; }));
  const [t, setT] = useState(viva ? 0 : 1), [corrido, setCorrido] = useState(viva ? 0 : 1), corre = useRef(0), roda = passo.tipo === "linha" || passo.tipo === "barras";
  useEffect(() => {
    if (!viva || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(1); setCorrido(1); return; }
    const DUR = Math.min(4200, 2200 + ps.length * 40); let t0 = 0;
    const anda = (agora: number) => { t0 ||= agora; const k = Math.min(1, Math.max(0, agora - t0 - 260) / DUR), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; setT(e); setCorrido(e); corre.current = k < 1 ? requestAnimationFrame(anda) : 0; };
    corre.current = requestAnimationFrame(anda);
    return () => cancelAnimationFrame(corre.current);
  }, [viva, ps.length]);
  const x = x0 + (x1 - x0) * t, mover = useCallback((v: number) => { cancelAnimationFrame(corre.current); setCorrido(1); setT((v - x0) / (x1 - x0 || 1)); }, [x0, x1]);
  const lidos = passo.series.map((s, k) => ({ s, p: ate(pontosDe(passo, k), x), ha: x >= s.pontos[0].x - 1e-6 })).filter((l) => !l.s.fraca), props = { passo, w, h, x };
  const r1 = passo.series[0], legenda = lidos.length > 1 ? passo.eixo : [r1.rotulo, passo.eixo].filter((q, i) => !i || (!r1.rotulo.toLowerCase().includes(q.toLowerCase()) && q !== r1.sufixo.trim())).join(", ");
  const dado = (l: (typeof lidos)[number]) => `${numero(l.p.v, l.s.casas)}${l.s.sufixo}`, ult = ps[ps.length - 1];
  return (
    <figure className="hcn-figura" data-tipo={passo.tipo}>
      <figcaption>
        <span className="sr-only">{passo.series.map((s) => s.rotulo).join(" e ")}, {ps[0].p} a {ult.p}. Último valor: {numero(ult.v, passo.series[0].casas)}{passo.series[0].sufixo}.</span>
        <div className="hcn-numeros" aria-hidden="true">{lidos.map((l) => <p key={l.s.rotulo} style={{ "--c": cor(l.s.cor) } as React.CSSProperties} data-dois={lidos.length > 1 ? "" : undefined}><b>{numero(l.p.v, l.s.casas)}{l.s.sufixo.trim().length > 3 ? <small>{l.s.sufixo}</small> : l.s.sufixo}</b><span>{lidos.length > 1 && <i />}{l.s.rotulo}</span></p>)}<time>{lidos[0].p.p}</time></div>
        <p className="hcn-legenda" aria-hidden="true">{passo.quem ?? legenda}{passo.series.some((s) => s.fraca) && <span>{passo.series.filter((s) => s.fraca).map((s) => <Fragment key={s.rotulo}><i style={{ background: cor(s.cor) }} />{s.rotulo}</Fragment>)}</span>}</p>
      </figcaption>
      <div className="hcn-tela" ref={caixa}>
        {roda ? <Eixos {...props} corrido={corrido} mover={mover} /> : passo.tipo === "gente" ? <Gente {...props} /> : passo.tipo === "objeto" ? <Objeto {...props} /> : passo.tipo === "nivel" ? <Nivel {...props} /> : passo.tipo === "meses" ? <Meses {...props} mover={mover} /> : <Espelho {...props} mover={mover} />}
      </div>
      <label className="hcn-barra-tempo"><span className="sr-only">Escolher o período</span><small aria-hidden="true">{passo.series[0].pontos.length === 12 && passo.tipo === "meses" ? "jan" : pontosDe(passo, 0)[0].p}</small><input type="range" min={0} max={1000} value={Math.round(t * 1000)} onChange={(e) => mover(x0 + ((x1 - x0) * Number(e.target.value)) / 1000)} aria-valuetext={`${lidos[0].p.p}: ${lidos.map(dado).join(" e ")}`} /><small aria-hidden="true">{ult.p}</small></label>
    </figure>
  );
}

export function HistoriaCenas({ passos, fundo, cartoes }: { passos: PassoH[]; fundo: FundoH; cartoes: CartaoPartilha[] }) {
  const [ativo, setAtivo] = useState(0), [entrou, setEntrou] = useState(false), refs = useRef<(HTMLElement | null)[]>([]), palco = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // A cena muda quando o texto passa por uma linha do ecrã (no telemóvel, mais abaixo, já fora da figura)
    const movel = window.matchMedia("(max-width: 959px)").matches;
    const obs = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) setAtivo(Number((e.target as HTMLElement).dataset.indice)); }, { rootMargin: movel ? "-84% 0px -15% 0px" : "-58% 0px -41% 0px" });
    refs.current.forEach((el) => el && obs.observe(el));
    const e1 = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setEntrou(true); e1.disconnect(); } }, { threshold: 0.35 });
    if (palco.current) e1.observe(palco.current);
    return () => { obs.disconnect(); e1.disconnect(); };
  }, []);
  const ir = (k: number) => refs.current[k]?.scrollIntoView({ block: "center", behavior: "smooth" });
  return (
    <div className="hcn" data-fundo={passos[ativo].fundo ?? fundo}>
      <div className="hcn-palco" ref={palco}>
        <ol className="hcn-cenas" aria-label="Cenas da história">{passos.map((p, k) => <li key={k}><button type="button" aria-label={`Cena ${k + 1}: ${p.titulo}`} aria-current={k === ativo ? "step" : undefined} data-feita={k <= ativo ? "" : undefined} onClick={() => ir(k)} /></li>)}</ol>
        <Figura key={`${ativo}${entrou}`} passo={passos[ativo]} viva={entrou} />
      </div>
      <div className="hcn-textos">
        {passos.map((p, k) => (
          <section key={k} ref={(el) => { refs.current[k] = el; }} data-indice={k} className="hcn-cena" data-ativa={k === ativo ? "" : undefined} aria-labelledby={`hc-${k}`}>
            <div>
              <h2 id={`hc-${k}`}>{p.titulo}</h2>
              <p><Texto t={p.texto} /></p>
              <Partilhar ligacao={() => window.location.href.split("#")[0]} imagem={async () => (await import("@/lib/imagemPartilha")).desenharCartao(cartoes[k])} nomeFicheiro={() => `lusometro-${cartoes[k].ficheiro}.png`} titulo={p.titulo} objeto="grafico" />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
