"use client";

/** A parte dos órgãos regionais e locais em cada campanha: um ponto por campanha, de 0 a 100 %, com a marca dos 25 % da lei. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { extenso, num, pct } from "@/lib/publicidade";
import { useLargura } from "@/lib/useLargura";

export type PontoRegional = [parte: number, valor: number, nome: string, entidade: string, ano: number];

export function Regional({ l, anos }: { l: PontoRegional[]; anos: number[] }) {
  const [caixa, L] = useLargura<HTMLDivElement>(1160, 260), opcoes = [`${anos[0]} a ${anos.at(-1)}`, ...anos.map(String)], [k, setK] = useState(0), ano = k ? anos[k - 1] : null, estreito = L < 620, m = 14, X = (p: number) => m + (Math.min(100, p) / 100) * (L - 2 * m), R = (v: number) => (estreito ? 2.1 : 3.4) + Math.sqrt(v) * (estreito ? 0.0088 : 0.0165);
  // Cada ponto fica o mais perto possível da linha do meio sem tapar os outros
  const pontos = useMemo(() => { const p: { x: number; y: number; r: number; d: PontoRegional }[] = []; for (const d of [...l].sort((a, b) => b[1] - a[1])) { const r = R(d[1]), x = X(d[0]); let y = 0; for (let q = 0; q < 1200; q++) { y = (q % 2 ? 1 : -1) * Math.ceil(q / 2) * 1.6; if (p.every((o) => (o.x - x) ** 2 + (o.y - y) ** 2 >= (o.r + r + 0.8) ** 2)) break; } p.push({ x, y, r, d }); } return p; }, [l, L]); // eslint-disable-line react-hooks/exhaustive-deps
  const meia = Math.max(...pontos.map((p) => Math.abs(p.y) + p.r)) + 8, H = meia * 2 + 58, c = 26 + meia, vis = l.filter((d) => !ano || d[4] === ano), sim = vis.filter((d) => d[0] >= 24.95).length;
  return (
    <div className="pub-regional">
      <div className="pub-placar"><p><strong>{num(sim)}</strong> de {num(vis.length)} campanhas com 25&nbsp;% ou mais em órgãos regionais e locais</p><Correr anos={opcoes} k={k} setK={setK} ms={1300} /></div>
      <div ref={caixa}>
        <svg viewBox={`0 0 ${L} ${H}`} width={L} height={H} role="img" aria-label={`Campanhas de 5000 euros ou mais: ${sim} de ${vis.length} com 25 % ou mais em órgãos regionais e locais`} data-sem-movimento="">
          <rect x={X(25)} y={24} width={L - m - X(25)} height={H - 52} className="pub-zona" /><line x1={X(25)} x2={X(25)} y1={20} y2={H - 28} className="pub-lei" /><text x={X(25) + 8} y={16} className="pub-eixo" data-forte="">{estreito ? "25\u00a0% da lei" : "Parte fixada na lei: 25\u00a0%"}</text>
          {[0, 25, 50, 75, 100].map((p) => <text key={p} x={X(p)} y={H - 8} textAnchor={p === 0 ? "start" : p === 100 ? "end" : "middle"} className="pub-eixo">{pct(p)}</text>)}
          {pontos.map((p, i) => <circle key={i} cx={p.x} cy={c + p.y} r={p.r} data-sim={p.d[0] >= 24.95 ? "" : undefined} data-fora={ano && p.d[4] !== ano ? "" : undefined} data-dica={`${p.d[2]}\n${p.d[3]}, ${p.d[4]}\n${extenso(p.d[1])}\nRegionais e locais: ${pct(p.d[0], 1)}`} />)}
        </svg>
      </div>
    </div>
  );
}
