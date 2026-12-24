"use client";

/** A mesa posta só com o que o país produz: em cada prato há dez, e os que faltam são os que vêm de fora. Acima de dez, o que sobra fica à volta do prato. */
import { useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosCampo, num, pct, PRATOS } from "@/lib/campo";

import { ALIMENTOS } from "./Alimentos";

/** Dez lugares dentro do prato (3, 4 e 3) e trinta à volta. */
const DENTRO: [number, number][] = [[-15, -17], [0, -17], [15, -17], [-22.5, -1], [-7.5, -1], [7.5, -1], [22.5, -1], [-15, 15], [0, 15], [15, 15]];
const FORA: [number, number][] = Array.from({ length: 30 }, (_, i) => { const a = -Math.PI / 2 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2 * Math.PI) / 30; return [Math.round(Math.cos(a) * 520) / 10, Math.round(Math.sin(a) * 520) / 10]; });
function Prato({ k, g }: { k: string; g: number }) {
  const n = g / 10;
  return (
    <svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r={45} className="cmp-louca" /><circle r={36} className="cmp-aba" />
      {DENTRO.map(([x, y], i) => { const p = Math.max(0, Math.min(1, n - i)); return <g key={i} transform={`translate(${x - 8.5} ${y - 8.5}) scale(0.71)`}><g className="cmp-falta">{ALIMENTOS[k]}</g><g className="cmp-ha" style={{ clipPath: `inset(${((1 - p) * 100).toFixed(0)}% 0 0 0)` }}>{ALIMENTOS[k]}</g></g>; })}
      {FORA.map(([x, y], i) => { const p = Math.max(0, Math.min(1, n - 10 - i)); return p > 0.04 && <g key={i} transform={`translate(${x - 6.5} ${y - 6.5}) scale(0.54)`}><g className="cmp-sobra" style={{ opacity: p }}>{ALIMENTOS[k]}</g></g>; })}
    </svg>
  );
}
export function Mesa({ mesa }: Pick<DadosCampo, "mesa">) {
  const fim = Math.max(...PRATOS.map((p) => mesa[p.k].de + mesa[p.k].g.length - 1)), anos = Array.from({ length: fim - 1990 + 1 }, (_, i) => 1990 + i), [j, setJ] = useState(anos.length - 1), [sel, setSel] = useState("pao"), a = anos[j];
  // Cada balanço acaba num ano diferente: no fim da barra, vale o último valor conhecido
  const em = (k: string, ano: number) => { const s = mesa[k]; for (let i = Math.min(ano - s.de, s.g.length - 1); i >= 0; i--) if (s.g[i] !== null) return { v: s.g[i]!, a: s.de + i }; const i = s.g.findIndex((v) => v !== null); return { v: s.g[i]!, a: s.de + i }; };
  const e = PRATOS.find((p) => p.k === sel)!, s = mesa[sel], x = em(sel, a), pontos = s.g.flatMap((v, i) => (v === null ? [] : [[s.de + i, v] as const])), topo = Math.max(110, ...pontos.map((p) => p[1])) * 1.05, W = 460, H = 150, X = (ano: number) => ((ano - 1990) / (fim - 1990)) * W, Y = (v: number) => H - (v / topo) * H, come = s.c && [...s.c].reverse().find((v) => v !== null), dez = Math.round(x.v / 10);
  const mudou = PRATOS.map((p) => { const o = mesa[p.k], i = o.g.findIndex((v) => v !== null), z = em(p.k, fim); return { k: p.k, n: p.n, ano: o.de + i, de: o.g[i]!, ate: z.v }; }).sort((p, q) => q.ate - q.de - (p.ate - p.de));
  return (
    <section className="cmp-heroi" data-fundo="coral" aria-labelledby="cmp-mesa">
      <TituloSeccao id="cmp-mesa" fonte="INE, balanços de aprovisionamento">Uma mesa só com o que é nosso<Info sobre="os pratos">Em cada prato, dez unidades são tudo o que se gasta em Portugal desse alimento num ano; estão a cores as que o país consegue produzir. É o grau de autoaprovisionamento do INE: a produção a dividir pelo que se consome cá, incluindo o que vai para a indústria e para os animais. Não quer dizer que se coma o que se produz, porque se vende e se compra ao mesmo tempo. A carne conta os animais criados cá, mesmo com ração importada.</Info></TituloSeccao>
      <p className="cmp-entrada">Se as fronteiras fechassem, o pão quase desaparecia e o azeite sobrava.</p>
      <Correr anos={anos} k={j} setK={setJ} ms={360} />
      <div className="cmp-mesa">
        <div className="cmp-toalha">{PRATOS.map((p) => { const y = em(p.k, a); return <button key={p.k} type="button" aria-pressed={p.k === sel} onClick={() => setSel(p.k)} aria-label={`${p.n}: ${pct(y.v)}`}><Prato k={p.k} g={y.v} /><b>{pct(y.v)}</b><span>{p.n}</span></button>; })}</div>
        <div className="cmp-ementa" aria-live="polite">
          <h3><svg viewBox="0 0 24 24" aria-hidden="true">{ALIMENTOS[sel]}</svg>{e.n}</h3>
          <p className="cmp-grande"><b>{pct(x.v, x.v < 10 ? 1 : 0)}</b><span>{x.v >= 100 ? <>Produz-se mais {e.de.replace(/^d[oa]s? /, "")} do que se gasta: por cada 10 que se usam cá, produzem-se {num(x.v / 10, 0)}.</> : dez < 1 ? <>De cada 100 quilos {e.de} que se gastam, só {num(x.v, x.v < 1 ? 1 : 0)} são produzidos cá.</> : <>De cada 10 quilos {e.de} que se gastam, {num(dez)} {dez === 1 ? "é produzido" : "são produzidos"} cá.</>}</span></p>
          <svg className="cmp-linha" viewBox={`-2 -10 ${W + 4} ${H + 34}`} role="img" aria-label={`${e.n}, de 1990 a ${fim}`}><path d={`M0 ${Y(100)}H${W}`} className="cmp-cem" /><text x={W} y={Y(100) - 6} textAnchor="end">100 %</text><path d={`M${pontos.map(([ano, v]) => `${X(ano).toFixed(1)} ${Y(v).toFixed(1)}`).join("L")}`} className="cmp-l" /><circle cx={X(x.a)} cy={Y(x.v)} r={6} className="cmp-p" /><path d={`M0 ${H}H${W}`} className="cmp-eixo" /><text x={0} y={H + 18}>1990</text><text x={W} y={H + 18} textAnchor="end">{fim}</text>{pontos.map(([ano, v]) => <rect key={ano} x={X(ano) - 6} y={-10} width={13} height={H + 10} fill="transparent" data-dica={`${ano}: ${pct(v, 1)}`} onClick={() => setJ(ano - 1990)} />)}</svg>
          {come != null && e.un && <p className="cmp-come">Cada pessoa consome <b>{num(come, come < 10 ? 1 : 0)} {e.un}</b> por ano.</p>}
        </div>
        <div className="cmp-mudou"><h3>Desde {anos[0]}</h3><ol>{mudou.map((m) => <li key={m.k} data-sel={m.k === sel || undefined}><button type="button" onClick={() => setSel(m.k)} data-dica={`${m.n}: ${pct(m.de, 0)} em ${m.ano}, ${pct(m.ate, 0)} agora`}><span>{m.n}</span><i><em style={{ left: `${Math.min(m.de, m.ate) / 2.6}%`, width: `${Math.abs(m.ate - m.de) / 2.6}%` }} data-desce={m.ate < m.de || undefined} /><u style={{ left: `${m.de / 2.6}%` }} /><s style={{ left: `${m.ate / 2.6}%` }} data-desce={m.ate < m.de || undefined} /></i><b>{Math.round(m.ate - m.de) === 0 ? "" : m.ate > m.de ? "+" : "\u2212"}{num(Math.abs(m.ate - m.de))}</b></button></li>)}</ol><p>Pontos percentuais entre o primeiro ano e o mais recente. O traço fino marca os 100 %.</p></div>
      </div>
    </section>
  );
}
