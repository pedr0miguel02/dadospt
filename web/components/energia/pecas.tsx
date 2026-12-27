"use client";

/** As peças dos desenhos da eletricidade por concelho: o ano em doze meses, a linha do consumo, a aldeia de cem casas, as pilhas dos postos e os mostradores. */
import { useMemo, useState } from "react";

import { duracao, face, MES, mesCurto, mesLongo, mesMais, num, porDia, trimestre, vezes } from "@/lib/energiaConcelhosTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

/** Sete cores, do azul (abaixo da média do ano) ao laranja (acima), para fundo escuro. */
export const TONS = ["#3f6fe0", "#7296ee", "#a9bdf3", "#ffe6b8", "#ffcb70", "#ffa23a", "#ff7a2b"];
export const NOMES_TONS = ["mais de 20\u00a0% abaixo", "10 a 20\u00a0% abaixo", "até 10\u00a0% abaixo", "até 10\u00a0% acima", "10 a 20\u00a0% acima", "20 a 40\u00a0% acima", "mais de 40\u00a0% acima"];
export const tomDe = (i: number) => (i < 80 ? 0 : i < 90 ? 1 : i < 100 ? 2 : i < 110 ? 3 : i < 120 ? 4 : i < 140 ? 5 : 6);

const P = (r: number, g: number) => { const a = ((g - 90) * Math.PI) / 180; return `${(180 + r * Math.cos(a)).toFixed(2)} ${(180 + r * Math.sin(a)).toFixed(2)}`; };
const setor = (a: number, b: number, r0: number, r1: number) => `M${P(r0, a)}L${P(r1, a)}A${r1} ${r1} 0 0 1 ${P(r1, b)}L${P(r0, b)}A${r0} ${r0} 0 0 0 ${P(r0, a)}Z`;

/** Os doze meses à volta de um círculo: o comprimento de cada barra é o consumo por dia desse mês em relação à média do ano. */
export function RelogioAno({ i, pais, k, setK, nome }: { i: number[]; pais: number[] | null; k: number; setK: (k: number) => void; nome: string }) {
  const [ref, visto] = useVisto<SVGSVGElement>(0.2), topo = Math.max(128, ...i), R0 = 46, R = 150, r = (v: number) => R0 + (v / topo) * (R - R0), d = Math.round(i[k] - 100);
  return (
    <svg ref={ref} className="enc-relogio" data-sem-movimento="" data-visto={visto || undefined} viewBox="0 0 360 360" role="group" aria-label={`Consumo por dia em cada mês do ano, ${nome}. ${i.map((v, m) => `${MES[m]}: ${v} por cento da média do ano`).join("; ")}`}>
      <circle className="enc-anel" cx={180} cy={180} r={r(100)} />
      {i.map((v, m) => <path key={m} className="enc-setor" data-sel={m === k || undefined} d={setor(m * 30 - 13, m * 30 + 13, R0, r(v))} style={{ fill: TONS[tomDe(v)], "--k": m } as React.CSSProperties} />)}
      {pais?.map((v, m) => <path key={m} className="enc-pais" d={`M${P(r(v), m * 30 - 13)}A${r(v)} ${r(v)} 0 0 1 ${P(r(v), m * 30 + 13)}`} />)}
      {i.map((v, m) => { const [x, y] = P(167, m * 30).split(" ").map(Number); return <text key={m} className="enc-mes" data-sel={m === k || undefined} x={x} y={y + 4.6} textAnchor="middle">{MES[m].slice(0, 3)}</text>; })}
      {i.map((v, m) => <path key={m} className="enc-alvo" d={setor(m * 30 - 15, m * 30 + 15, R0 - 6, 180)} data-dica={`${nome}, ${MES[m]}\n${face(v).replace(/ (à|da)$/, (x) => `${x} média do ano`)}${pais ? `\nContinente: ${face(pais[m]).replace(/ (à|da)$/, (x) => `${x} média do ano`)}` : ""}`} role="button" tabIndex={0} aria-label={MES[m]} aria-pressed={m === k} onClick={() => setK(m)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setK(m); } }} />)}
      <text className="enc-centro" x={180} y={184} textAnchor="middle">{d === 0 ? "0" : `${d > 0 ? "+" : "−"}${Math.abs(d)}`}{"\u00a0"}%</text>
      <text className="enc-centro-mes" x={180} y={203} textAnchor="middle">{MES[k]}</text>
    </svg>
  );
}

/** O consumo por dia em cada mês desde o início da série. */
export function LinhaConsumo({ l, de, nome, alto = 150 }: { l: number[]; de: string; nome: string; alto?: number }) {
  const [caixa, L] = useLargura<HTMLDivElement>(420, 200), [s, setS] = useState<number | null>(null), [ref, visto] = useVisto<SVGSVGElement>(0.3), A = alto, M = { c: 26, b: 22 }, n = l.length, topo = Math.max(...l) * 1.06;
  const x = (i: number) => (i / (n - 1)) * (L - 8) + 4, y = (v: number) => M.c + (1 - v / topo) * (A - M.c - M.b), u = s ?? n - 1, anos = l.flatMap((_, i) => (mesMais(de, i)[1] === 0 ? [i] : [])), d = l.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L");
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setS(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * (n - 1))))); };
  const texto = `${mesCurto(de, u)}: ${porDia(l[u])} por dia`, tx = Math.max(0, Math.min(L, x(u)));
  return (
    <div className="enc-linha" ref={caixa}>
      <svg ref={ref} data-sem-movimento="" data-visto={visto || undefined} viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="img" aria-label={`Consumo por dia em baixa tensão, ${nome}, de ${mesLongo(de, 0)} a ${mesLongo(de, n - 1)}. O último valor é ${porDia(l[n - 1])}`} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setS(null)}>
        {anos.map((i) => <g key={i}><line x1={x(i)} x2={x(i)} y1={M.c} y2={A - M.b} className="enc-ano" />{(L > 330 || anos.indexOf(i) % 2 === 0) && x(i) < L - 26 && <text x={x(i) + 4} y={A - 6} className="enc-eixo">{mesMais(de, i)[0]}</text>}</g>)}
        <path className="enc-area" d={`M${x(0)} ${y(0)}L${d}L${x(n - 1)} ${y(0)}Z`} /><path className="enc-traco" pathLength={1} d={`M${d}`} />
        <line className="enc-cursor" x1={x(u)} x2={x(u)} y1={M.c - 4} y2={A - M.b} /><circle cx={x(u)} cy={y(l[u])} r={4.6} className="enc-ponto" />
        <text x={tx} y={14} textAnchor={tx < 90 ? "start" : tx > L - 90 ? "end" : "middle"} className="enc-valor">{texto}</text>
      </svg>
    </div>
  );
}

/** Uma casa: o telhado leva o painel, e o painel pode ser só uma parte. */
function Casa({ parte, k }: { parte: number; k: number }) {
  return (
    <svg viewBox="0 0 40 34" aria-hidden="true" data-sol={parte > 0 ? "" : undefined} style={{ "--k": k } as React.CSSProperties}>
      <path className="enc-parede" d="M6.5 16h27v16.5h-27z" /><path className="enc-porta" d="M17 22.5h6v10h-6z" /><path className="enc-janela" d="M9.8 20.5h4.4v4.6H9.8zM25.8 20.5h4.4v4.6h-4.4z" />
      <path className="enc-telhado" d="M9 3h22l6 13H3z" />
      {parte > 0 && <g className="enc-painel" style={{ clipPath: `inset(0 ${((1 - parte) * 100).toFixed(1)}% 0 0)` }}><path d="M9 3h22l6 13H3z" /><path d="M7 7.3h26M5 11.7h30M14.6 3l-3.1 13M20 3v13M25.4 3l3.1 13" /></g>}
    </svg>
  );
}
/** Cem casas: as que têm painel são as instalações de autoconsumo por 100 contratos. */
export function Aldeia({ v, nome }: { v: number; nome: string }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0.15), casas = useMemo(() => Array.from({ length: 100 }, (_, k) => Math.max(0, Math.min(1, v - k))), [v]);
  return <div ref={ref} className="enc-aldeia" data-sem-movimento="" data-visto={visto || undefined} role="img" aria-label={`${num(v, 1)} instalações de autoconsumo por cada 100 contratos de eletricidade, ${nome}`}>{casas.map((p, k) => <Casa key={k} parte={p < 0.04 ? 0 : p} k={k} />)}</div>;
}

/** Uma linha com os valores de uma série ao longo do tempo e o período escolhido marcado. */
export function LinhaSerie({ v, k, rotulos, unidade, nome }: { v: number[]; k: number; rotulos: string[]; unidade: string; nome: string }) {
  const [caixa, L] = useLargura<HTMLDivElement>(420, 200), [s, setS] = useState<number | null>(null), [ref, visto] = useVisto<SVGSVGElement>(0.3), A = 132, n = v.length, topo = Math.max(1, ...v) * 1.05, u = s ?? k;
  const x = (i: number) => (i / (n - 1)) * (L - 10) + 5, y = (z: number) => 26 + (1 - z / topo) * (A - 48), d = v.map((z, i) => `${x(i).toFixed(1)} ${y(z).toFixed(1)}`).join("L"), tx = x(u);
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setS(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * (n - 1))))); };
  return (
    <div className="enc-linha enc-clara" ref={caixa}>
      <svg ref={ref} data-sem-movimento="" data-visto={visto || undefined} viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="img" aria-label={`${unidade}, ${nome}: ${num(v[0])} em ${rotulos[0]} e ${num(v[n - 1])} em ${rotulos[n - 1]}`} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setS(null)}>
        <line x1={5} x2={L - 5} y1={y(0)} y2={y(0)} className="enc-base" />
        <path className="enc-area" d={`M${x(0)} ${y(0)}L${d}L${x(n - 1)} ${y(0)}Z`} /><path className="enc-traco" pathLength={1} d={`M${d}`} />
        <line className="enc-cursor" x1={tx} x2={tx} y1={20} y2={y(0)} /><circle cx={tx} cy={y(v[u])} r={4.6} className="enc-ponto" />
        <text x={tx} y={13} textAnchor={tx < 100 ? "start" : tx > L - 100 ? "end" : "middle"} className="enc-valor">{rotulos[u]}: {num(v[u])}</text>
        <text x={5} y={A - 4} className="enc-eixo">{rotulos[0]}</text><text x={L - 5} y={A - 4} textAnchor="end" className="enc-eixo">{rotulos[n - 1]}</text>
      </svg>
    </div>
  );
}

/** Uma pilha por trimestre: quanto mais cheia, mais pontos de ligação. */
export function Pilhas({ v, postos, k, setK }: { v: number[]; postos: string[]; k: number; setK?: (k: number) => void }) {
  const [ref, visto] = useVisto<HTMLOListElement>(0.2), topo = Math.max(1, ...v);
  return (
    <ol ref={ref} className="enc-pilhas" data-sem-movimento="" data-visto={visto || undefined} style={{ "--n": v.length } as React.CSSProperties}>
      {v.map((z, i) => <li key={postos[i]} data-sel={i === k || undefined} data-dica={`${trimestre(postos[i])}\n${num(z)} ${z === 1 ? "ponto de ligação" : "pontos de ligação"}`} style={{ "--h": z / topo, "--k": i } as React.CSSProperties} onClick={setK ? () => setK(i) : undefined}>
        <b>{num(z)}</b><i><u /></i>{(i === 0 || postos[i].endsWith("T1")) && <small>{postos[i].slice(0, 4)}</small>}
      </li>)}
    </ol>
  );
}

const G = (r: number, m: number) => { const a = ((m / 720) * 360 - 90) * (Math.PI / 180); return `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`; };
const fatia = (m: number, r: number) => { const t = Math.min(m, 719.4); return `M50 50L50 ${50 - r}A${r} ${r} 0 ${t > 360 ? 1 : 0} 1 ${G(r, t)}Z`; };
/** Um mostrador por ano: a parte escura é o tempo sem eletricidade. Uma volta são doze horas. */
export function Mostradores({ m, f, pais, anos, k, setK, nome }: { m: number[]; f: number[]; pais: number[] | null; anos: number[]; k: number | null; setK?: (k: number) => void; nome: string }) {
  const [ref, visto] = useVisto<HTMLUListElement>(0.12);
  return (
    <ul ref={ref} className="enc-mostradores" data-sem-movimento="" data-visto={visto || undefined}>
      {m.map((v, i) => (
        <li key={anos[i]} data-sel={i === k || undefined} style={{ "--k": i } as React.CSSProperties} onClick={setK ? () => setK(i) : undefined} data-dica={`${nome}, ${anos[i]}\n${duracao(v)} sem eletricidade por cliente\n${vezes(f[i])} por cliente${pais ? `\nContinente: ${duracao(pais[i])}` : ""}`}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle className="enc-face" cx={50} cy={50} r={46} />
            <path className="enc-fatia" d={fatia(v, 46)} />{v > 720 && <path className="enc-fatia enc-segunda" d={fatia(v - 720, 30)} />}
            {Array.from({ length: 12 }, (_, h) => <line key={h} className="enc-hora" data-em={h * 60 < v - 4 && h > 0 ? "" : undefined} x1={G(h % 3 ? 42 : 39, h * 60).split(" ")[0]} y1={G(h % 3 ? 42 : 39, h * 60).split(" ")[1]} x2={G(46, h * 60).split(" ")[0]} y2={G(46, h * 60).split(" ")[1]} />)}
            {pais && <path className="enc-media" d={`M${G(33, pais[i])}L${G(49, pais[i])}`} />}
          </svg>
          <b>{duracao(v)}</b><small>{anos[i]}</small>
        </li>
      ))}
    </ul>
  );
}
