/** O lápis e a régua dos desenhos dos exames. A altura do lápis, da base à ponta, é o valor. */
export const TINTAS = { negativa: "#d8432f", positiva: "#2c5fd6", sua: "#f5b81c" } as const;

/** Um lápis de pé. `cor2`: a outra metade, nos lápis de duas cores (a classe que tem negativas e positivas). */
export function Lapis({ x, base, w, h, cor, cor2 }: { x: number; base: number; w: number; h: number; cor: string; cor2?: string }) {
  if (h < 0.4) return <rect x={x} y={base - 1.5} width={w} height={1.5} fill={cor} />;
  const p = Math.min(h, w * 1.35), yb = base - h + p, topo = base - h, m = x + w / 2, a = Math.min(w * 0.16, h - p > 3 ? 9 : 0), t = w / 3, bico = p * 0.36, meio = (w / 2) * 0.36;
  const corpo = `M${x} ${base}V${yb}q${t / 2} ${-a} ${t} 0q${t / 2} ${-a} ${t} 0q${t / 2} ${-a} ${t} 0V${base}Z`;
  return (
    <g>
      <path d={`M${x} ${yb}L${m} ${topo}L${x + w} ${yb}Z`} fill="#ecca97" />
      <path d={`M${m} ${topo}L${x + w} ${yb}H${m + t / 2}Z`} fill="#d3a768" />
      <path d={`M${m - meio} ${topo + bico}L${m} ${topo}V${topo + bico}Z`} fill={cor} />
      <path d={`M${m} ${topo}L${m + meio} ${topo + bico}H${m}Z`} fill={cor2 ?? cor} style={cor2 ? undefined : { filter: "brightness(0.82)" }} />
      {h > p && (
        <>
          <path d={corpo} fill={cor} />
          {cor2 && <path d={`M${m} ${base}V${yb - a / 2}q${t / 4} ${-a / 3} ${t / 2} ${a / 2}q${t / 2} ${-a} ${t} 0V${base}Z`} fill={cor2} />}
          <rect x={x} y={yb} width={t} height={h - p} fill="#fff" opacity={0.24} />
          <rect x={x + 2 * t} y={yb} width={t} height={h - p} fill="#000" opacity={0.17} />
        </>
      )}
    </g>
  );
}

/** Um lápis deitado que aponta para o lado do valor: `l` é o comprimento, da base à ponta. */
export function LapisDeitado({ cor }: { cor: string }) {
  return (
    <svg className="exn-deitado" viewBox="0 0 30 16" preserveAspectRatio="none" aria-hidden="true" data-sem-movimento>
      <path d="M0 0L30 8L0 16Z" fill="#ecca97" /><path d="M0 11L30 8L0 16Z" fill="#d3a768" /><path d="M19 5.1L30 8L19 10.9Z" fill={cor} />
    </svg>
  );
}

/** A régua de madeira por baixo dos lápis: um número por baixo de cada classe e três riscos entre cada duas. */
export function Regua({ xs, passo, y, w, altura, numeros }: { xs: number[]; passo: number; y: number; w: number; altura: number; numeros: (string | null)[] }) {
  return (
    <g className="exn-regua">
      <rect x={0.5} y={y} width={w - 1} height={altura} rx={3} className="madeira" />
      <rect x={0.5} y={y + altura - 5} width={w - 1} height={5} rx={2} className="fio" />
      {xs.map((x, i) => (
        <g key={i}>
          <line x1={x} x2={x} y1={y} y2={y + 9} />
          {i < xs.length - 1 && [0.25, 0.5, 0.75].map((q) => <line key={q} x1={x + passo * q} x2={x + passo * q} y1={y} y2={y + (q === 0.5 ? 6.5 : 4)} className="fino" />)}
          {numeros[i] !== null && <text x={Math.min(x, w - 2 - numeros[i]!.length * 3.7)} y={y + 24} textAnchor="middle">{numeros[i]}</text>}
        </g>
      ))}
    </g>
  );
}
