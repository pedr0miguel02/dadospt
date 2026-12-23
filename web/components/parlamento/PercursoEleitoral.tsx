"use client";

/** As legislativas de um partido: a altura do ponto é a percentagem de votos e o tamanho são os deputados eleitos. */
import { useLargura } from "@/lib/useLargura";
import type { PontoEleitoral } from "@/lib/votosParlamento";
const p1 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: v < 10 ? 1 : 0 });

export function PercursoEleitoral({ pontos, sigla }: { pontos: PontoEleitoral[]; sigla: string }) {
  const [caixa, L] = useLargura<HTMLDivElement>(1000);
  const [A, E, est] = [L < 620 ? 270 : 330, L < 620 ? 34 : 44, L < 620 ? 0.36 : 1];
  const com = pontos.filter((p) => p.pct !== null);
  const max = Math.max(...com.map((p) => p.pct!), 5) * 1.16;
  const maxM = Math.max(...pontos.map((p) => p.mandatos), 1);
  const [t0, t1] = [Date.parse(pontos[0].data), Date.parse(pontos[pontos.length - 1].data)];
  const x = (d: string) => (pontos.length < 2 ? L / 2 : E + (L < 620 ? 14 : 26) + ((Date.parse(d) - t0) / (t1 - t0)) * (L - E - (L < 620 ? 46 : 70)));
  const y = (v: number) => 24 + (1 - v / max) * (A - 74);
  const r = (m: number) => (m ? 5 + Math.sqrt(m / Math.max(maxM, 30)) * 19 * est : 4);
  const linhas: string[] = [];
  let atual = "";
  for (const p of pontos) { if (p.pct === null) { if (atual) linhas.push(atual); atual = ""; } else atual += `${atual ? "L" : "M"}${x(p.data).toFixed(1)} ${y(p.pct).toFixed(1)}`; }
  if (atual) linhas.push(atual);
  const passo = max > 30 ? 10 : max > 12 ? 5 : max > 5 ? 2 : 1;
  const melhor = com.reduce((a, b) => (b.pct! > a.pct! ? b : a));
  let ultimoX = -99;
  // O número de deputados só se escreve onde não fica por cima de outro
  const escritos: [number, number][] = [];
  const cabe = (cx: number, cy: number) => { if (escritos.some(([a, b]) => Math.abs(a - cx) < 25 && Math.abs(b - cy) < 17)) return false; escritos.push([cx, cy]); return true; };
  return (
    <div ref={caixa}>
    <svg className="pe" width={L} height={A} viewBox={`0 0 ${L} ${A}`} data-gp={sigla} role="img" aria-label={`Resultados nas legislativas: ${com.map((p) => `${p.ano}, ${p1(p.pct!)} %, ${p.mandatos} deputados`).join("; ")}`}>
      {Array.from({ length: Math.floor(max / passo) + 1 }, (_, i) => i * passo).map((v) => <g key={v} className="pe-grelha"><line x1={E} x2={L} y1={y(v)} y2={y(v)} /><text x={E - 8} y={y(v) + 5} textAnchor="end">{v} %</text></g>)}
      {linhas.map((d) => <path key={d} d={d} className="pe-linha" />)}
      {pontos.map((p) => {
        const cx = x(p.data);
        const rotulo = cx - ultimoX > 42; if (rotulo) ultimoX = cx;
        return (
          <g key={p.data}>
            {rotulo && <text x={cx} y={A - 12} textAnchor="middle" className="pe-ano">{p.ano}</text>}
            {p.pct === null ? null : <>
              <circle cx={cx} cy={y(p.pct)} r={r(p.mandatos)} className="pe-bola" data-dica={`${p.ano}: ${p1(p.pct)} %\n${p.mandatos} ${p.mandatos === 1 ? "deputado" : "deputados"}`} />
              {p.mandatos > 0 && r(p.mandatos) * 2 > String(p.mandatos).length * 8 + 3 && cabe(cx, y(p.pct)) && <text x={cx} y={y(p.pct) + 4.5} textAnchor="middle" className="pe-dep">{p.mandatos}</text>}
              {(p === melhor || p === com[com.length - 1]) && <text x={cx} y={p === melhor ? y(p.pct) - r(p.mandatos) - 8 : y(p.pct) + r(p.mandatos) + 18} textAnchor="middle" className="pe-valor">{p1(p.pct)} %</text>}
            </>}
          </g>
        );
      })}
    </svg>
    </div>
  );
}
