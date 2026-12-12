"use client";

/**
 * O caminho de um montante ano a ano: quanto é preciso, em cada ano, para comprar o mesmo que o
 * montante de partida. A linha tracejada é o montante de partida; ao passar o rato (ou o dedo)
 * aparece o valor de cada ano.
 */
import { useEffect, useRef, useState } from "react";

import { numero } from "@/lib/formato";

export interface PassoCaminho { ano: number; valor: number }

/** Passo «redondo» para o eixo: 1, 2, 2,5 ou 5 vezes uma potência de 10. */
function passoEixo(amplitude: number, marcas: number): number {
  const bruto = amplitude / Math.max(1, marcas);
  const base = 10 ** Math.floor(Math.log10(bruto));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * base >= bruto) return m * base;
  return 10 * base;
}

export function GraficoCaminho({ passos, partida, unidade = "€", rotulo }: {
  passos: PassoCaminho[];
  partida: number;
  unidade?: string;
  rotulo: string;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(720);
  const [ativo, setAtivo] = useState<number | null>(null);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setLargura(Math.max(280, Math.round(el.getBoundingClientRect().width)));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const estreito = largura < 520;
  const A = estreito ? 220 : 250;
  const m = { cima: 26, baixo: 28, esq: estreito ? 50 : 64, dir: estreito ? 16 : 28 };
  const ordenados = [...passos].sort((a, b) => a.ano - b.ano);
  const x0 = ordenados[0].ano;
  const x1 = ordenados[ordenados.length - 1].ano;
  const valores = ordenados.map((p) => p.valor).concat(partida);
  let y0 = Math.min(...valores);
  let y1 = Math.max(...valores);
  if (y1 - y0 < partida * 0.02) { y0 -= partida * 0.01; y1 += partida * 0.01; }
  const passo = passoEixo(y1 - y0, 4);
  y0 = Math.floor(y0 / passo) * passo;
  y1 = Math.ceil(y1 / passo) * passo;
  const casasEixo = passo < 1 ? 2 : 0;
  const X = (ano: number) => (x1 === x0 ? m.esq + (largura - m.esq - m.dir) / 2 : m.esq + ((ano - x0) / (x1 - x0)) * (largura - m.esq - m.dir));
  const passoAnos = x1 - x0 <= (estreito ? 8 : 16) ? 1 : x1 - x0 <= (estreito ? 16 : 30) ? 2 : 5;
  // Os anos das pontas ficam sempre; os do meio, de tantos em tantos e sem encostar aos das pontas
  const folga = estreito ? 34 : 40;
  const marcasX = ordenados.filter((p) =>
    p.ano === x0 || p.ano === x1 || ((p.ano - x0) % passoAnos === 0 && X(p.ano) - X(x0) >= folga && X(x1) - X(p.ano) >= folga));
  const Y = (v: number) => m.cima + (1 - (v - y0) / (y1 - y0)) * (A - m.cima - m.baixo);
  const marcasY: number[] = [];
  for (let v = y0; v <= y1 + passo / 1000; v += passo) marcasY.push(v);

  const d = ordenados.map((p, i) => `${i ? "L" : "M"}${X(p.ano).toFixed(1)},${Y(p.valor).toFixed(1)}`).join("");
  const area = `${d}L${X(x1).toFixed(1)},${Y(partida).toFixed(1)}L${X(x0).toFixed(1)},${Y(partida).toFixed(1)}Z`;
  const fim = ordenados[ordenados.length - 1];
  const inicio = ordenados[0];
  const mostrado = ativo !== null ? ordenados.find((p) => p.ano === ativo) : null;

  const apontar = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * largura;
    let melhor = ordenados[0];
    for (const p of ordenados) if (Math.abs(X(p.ano) - x) < Math.abs(X(melhor.ano) - x)) melhor = p;
    setAtivo(melhor.ano);
  };

  return (
    <div className="sim-grafico" ref={caixa}>
      <svg
        viewBox={`0 0 ${largura} ${A}`}
        width={largura}
        height={A}
        role="img"
        aria-label={rotulo}
        onPointerMove={apontar}
        onPointerDown={apontar}
        onPointerLeave={() => setAtivo(null)}
      >
        <g className="grelha" aria-hidden="true">
          {marcasY.map((v) => <line key={v} x1={m.esq} x2={largura - m.dir} y1={Y(v)} y2={Y(v)} />)}
        </g>
        <g className="eixo" aria-hidden="true">
          {marcasY.map((v) => (
            <text key={v} x={m.esq - 8} y={Y(v) + 4} textAnchor="end">{numero(v, casasEixo)}</text>
          ))}
          {marcasX.map((p) => (
            <text key={p.ano} x={X(p.ano)} y={A - 8} textAnchor={p.ano === x0 && x1 !== x0 ? "start" : p.ano === x1 && x1 !== x0 ? "end" : "middle"}>{p.ano}</text>
          ))}
        </g>
        <path className="area" d={area} aria-hidden="true" />
        <line className="base" x1={m.esq} x2={largura - m.dir} y1={Y(partida)} y2={Y(partida)} aria-hidden="true" />
        <path className="linha" d={d} aria-hidden="true" />
        {mostrado && <line className="cursor" x1={X(mostrado.ano)} x2={X(mostrado.ano)} y1={m.cima - 6} y2={A - m.baixo} aria-hidden="true" />}
        {[inicio, fim].map((p) => <circle key={`f-${p.ano}`} className="ponto" cx={X(p.ano)} cy={Y(p.valor)} r={5} aria-hidden="true" />)}
        {mostrado && <circle className="ponto" cx={X(mostrado.ano)} cy={Y(mostrado.valor)} r={4.5} aria-hidden="true" />}
        {!mostrado && x1 !== x0 && (
          <text className="rotulo" x={X(fim.ano)} y={Y(fim.valor) + (fim.valor >= partida ? -12 : 20)} textAnchor="end" aria-hidden="true">
            {numero(fim.valor, 2)} {unidade}
          </text>
        )}
      </svg>
      {mostrado && (
        <div className="sim-dica" style={{ left: `${(X(mostrado.ano) / largura) * 100}%`, top: Math.max(0, Y(mostrado.valor) - 12) }}>
          <strong>{mostrado.ano}</strong>: {numero(mostrado.valor, 2)} {unidade}
        </div>
      )}
    </div>
  );
}
