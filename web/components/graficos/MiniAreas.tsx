/** Desenhos pequenos lado a lado, um por série: o último valor em grande, a variação desde o primeiro ano e a evolução, cada um na sua escala desde zero. */
import "./graficos.css";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const W = 260, A = 110;

export function MiniAreas({ anos, itens, unidade, colunas = 4 }: { anos: string[]; itens: { nome: string; nota?: string; cor: string; valores: number[] }[]; unidade: string; colunas?: number }) {
  const u = anos.length - 1, x = (k: number) => 5 + (k / u) * (W - 10);
  return (
    <div className="mna" style={{ "--n": colunas } as React.CSSProperties}>
      {itens.map((s) => {
        const v = s.valores, max = Math.max(1, ...v), y = (q: number) => 14 + (1 - q / max) * (A - 14), dif = v[0] ? ((v[u] - v[0]) / v[0]) * 100 : 0, linha = v.map((q, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(q).toFixed(1)}`).join("");
        return (
          <figure key={s.nome} style={{ "--c": s.cor } as React.CSSProperties}>
            <figcaption><span>{s.nome}</span>{s.nota && <em>{s.nota}</em>}<b>{n0(v[u])}</b><small>{dif >= 0 ? "+" : "−"}{n1(Math.abs(dif))} % face a {anos[0]}</small></figcaption>
            <svg data-denso viewBox={`0 0 ${W} ${A + 20}`} role="group" aria-label={`${s.nome}: ${unidade} por ano`}>
              <path d={`${linha}L${x(u).toFixed(1)} ${A}L${x(0)} ${A}Z`} className="mancha" /><path d={linha} className="linha" />
              {v.map((q, k) => <g key={k} className="ponto" data-dica={`${s.nome}\n${anos[k]}: ${n0(q)} ${unidade}`}><rect x={x(k) - W / anos.length / 2} y={0} width={W / anos.length} height={A} /><circle cx={x(k)} cy={y(q)} r={k === u ? 4.5 : 3} className={k === u ? "fim" : undefined} /></g>)}
              <text x={2} y={A + 15}>{anos[0]}</text><text x={W - 2} y={A + 15} textAnchor="end">{anos[u]}</text>
            </svg>
          </figure>
        );
      })}
    </div>
  );
}
