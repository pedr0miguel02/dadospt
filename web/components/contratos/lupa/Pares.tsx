"use client";

/**
 * A mesma entidade e a mesma empresa: cada círculo é um par com quatro ou mais ajustes diretos escolhidos pelo valor nos
 * últimos três anos. Para a direita, mais contratos; para cima, mais dinheiro. Acima da linha, a soma passa o limite de um
 * só ajuste direto.
 */
import { useState } from "react";

import { euros } from "@/lib/euros";
import { urlBase, type ParLupa } from "@/lib/lupaTipos";
import { useLargura } from "@/lib/useLargura";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const mes = (d: string) => new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${d}T12:00:00Z`));

export function Pares({ pares, limite }: { pares: ParLupa[]; limite: number }) {
  const [caixa, L] = useLargura<HTMLDivElement>(760);
  const [i, setI] = useState(0);
  const A = L < 560 ? 340 : 440;
  const [E, B, T, D] = [L < 560 ? 46 : 62, 40, 14, 16];
  const ns = pares.map((p) => p.n);
  const vs = pares.map((p) => p.valor).filter((v) => v > 0);
  const [n0, n1] = [Math.min(...ns) - 0.3, Math.max(...ns) * 1.08];
  const [v0, v1] = [Math.max(Math.min(...vs) * 0.8, 500), Math.max(...vs) * 1.3];
  // Uma casa decimal: o último algarismo de Math.log não é igual no servidor e no navegador
  const d1 = (v: number) => Math.round(v * 10) / 10;
  const x = (v: number) => d1(E + (Math.log(v / n0) / Math.log(n1 / n0)) * (L - E - D));
  const y = (v: number) => d1(A - B - (Math.log(Math.max(v, v0) / v0) / Math.log(v1 / v0)) * (A - B - T));
  // Pares com o mesmo número de contratos afastam-se um pouco, para não se taparem
  const pontos = pares.map((p, k) => ({ p, k, cx: x(p.n + ((k * 7) % 5 - 2) * 0.05 * (p.n < 12 ? 1 : 2)), cy: y(p.valor) }));
  const a = pares[i];
  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const [px, py] = [e.clientX - r.left, e.clientY - r.top];
    let [d, m] = [32 ** 2, -1];
    for (const q of pontos) { const w = (q.cx - px) ** 2 + (q.cy - py) ** 2; if (w < d) { d = w; m = q.k; } }
    if (m >= 0) setI(m);
  };
  return (
    <div className="prs">
      <div ref={caixa} className="prs-desenho">
        <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${pares.length} pares de entidade e empresa, pelo número de ajustes diretos e pela soma`} onPointerMove={mover} onPointerDown={mover}>
          {[1000, 10000, 100000, 1000000].filter((v) => v > v0 && v < v1).map((v) => <g key={v} className="bm-marca"><line x1={E} x2={L - D} y1={y(v)} y2={y(v)} /><text x={E - 8} y={y(v) + 4} textAnchor="end">{euros(v)}</text></g>)}
          {[4, 6, 10, 15, 20, 30, 40, 60].filter((v) => v > n0 && v < n1).map((v) => <text key={v} x={x(v)} y={A - B + 18} textAnchor="middle" className="prs-eixo">{v}</text>)}
          <text x={(E + L) / 2} y={A - 4} textAnchor="middle" className="prs-eixo">Ajustes diretos do mesmo par</text>
          <line x1={E} x2={L - D} y1={y(limite)} y2={y(limite)} className="prs-limite" />
          {pontos.map((q) => <circle key={q.k} cx={q.cx} cy={q.cy} r={q.k === i ? 9 : 6} className={`prs-ponto${q.p.valor >= limite ? " acima" : ""}${q.k === i ? " ativo" : ""}`} />)}
        </svg>
      </div>
      <div className="prs-ficha" aria-live="polite">
        <p className="prs-numeros"><b>{n(a.n)}</b> contratos, <b>{euros(a.valor)}</b></p>
        <p className="prs-quem"><strong>{a.entidade.nome}</strong><span>contratou</span><strong>{a.empresa.nome}</strong></p>
        <p className="prs-quando">Por ajuste direto em função do valor, de {mes(a.de)} a {mes(a.ate)}.</p>
        <p className="prs-ligacoes" data-sem-imagem="">Os últimos no BASE: {a.ids.map((id, k) => <a key={id} href={urlBase(id)} rel="noopener">{k + 1}</a>)}</p>
      </div>
    </div>
  );
}
