"use client";

/**
 * O gráfico circular: só para as partes de um total, quando são poucas ou quando interessa quanto junta um grupo delas. As fatias vêm por
 * ordem, com o nome e a percentagem ao lado (ligados por uma agulha); as pequenas ficam só na lista. Dois grupos afastam-se um do outro.
 * Ao mudar de mês ou de ano, as fatias deslizam para o tamanho novo.
 */
import { useMemo, useState } from "react";

import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import "./circular.css";

export interface Fatia { id: string; nome: string; valor: number; cor: string; /** Cor das letras em cima da fatia. */ tinta?: string; grupo?: string; dica?: string }

const TAU = Math.PI * 2;
/** Parte um nome comprido em duas linhas, num espaço. */
const partir = (n: string, max: number): string[] => { if (n.length <= max) return [n]; const e = [...n.matchAll(/ /g)].map((m) => m.index!); if (!e.length) return [n]; const i = e.reduce((a, b) => (Math.abs(b - n.length / 2) < Math.abs(a - n.length / 2) ? b : a)); return [n.slice(0, i), n.slice(i + 1)]; };

export function Circular({ fatias, escolhida = null, aoEscolher, percentagem, rotulo, minimo = 0.035, altura = 380, miolo = 0, folga, duracao = 700 }: {
  fatias: Fatia[];
  escolhida?: string | null;
  aoEscolher?: (id: string | null) => void;
  percentagem: (p: number) => string;
  rotulo: string;
  /** A parte a partir da qual a fatia leva nome no desenho. */
  minimo?: number;
  altura?: number;
  /** Buraco ao centro, em parte do raio. */
  miolo?: number;
  /** Espaço certo para os nomes de cada lado: o círculo não muda de tamanho quando os valores mudam. */
  folga?: number;
  /** Quanto demora a passar de uns valores para os outros, em milésimos de segundo. */
  duracao?: number;
}) {
  const [cx, W] = useLargura<HTMLDivElement>(560), [em, setEm] = useState<string | null>(null), total = fatias.reduce((s, f) => s + Math.max(0, f.valor), 0) || 1;
  const partes = useMemo(() => fatias.map((f) => Math.max(0, f.valor) / total), [fatias, total]), v = useAnimadoLista(partes, duracao, duracao > 1000);
  const pe = W < 460, ativa = em ?? escolhida, linhas = useMemo(() => fatias.map((f) => partir(f.nome, pe ? 13 : 24)), [fatias, pe]);
  // O espaço dos nomes de cada lado, para o círculo ficar tão grande quanto possível sem os cortar
  const A = Math.min(altura, W * 0.86), lado = [0, 0]; { let q = 0; partes.forEach((p, i) => { if (p >= minimo) { const d = Math.sin((q + p / 2) * TAU) >= 0 ? 1 : 0; lado[d] = Math.max(lado[d], 36 + Math.max(46, ...linhas[i].map((l) => l.length * 6.5))); } q += p; }); }
  if (folga) lado[0] = lado[1] = folga;
  const R = Math.min(A / 2 - 22, (W - lado[0] - lado[1]) / 2, W / 2 - 40), X = Math.max(lado[0] + R, Math.min(W - lado[1] - R, W / 2)), Y = A / 2;
  const angulos: [number, number][] = []; let a = 0; for (const p of v) { angulos.push([a, a + p * TAU]); a += p * TAU; }
  // O meio de cada grupo, para as fatias dele se afastarem juntas
  const grupos = new Map<string, [number, number]>(); fatias.forEach((f, i) => { const k = f.grupo ?? ""; const g = grupos.get(k); grupos.set(k, [Math.min(g?.[0] ?? Infinity, angulos[i][0]), Math.max(g?.[1] ?? -Infinity, angulos[i][1])]); });
  const afasta = (f: Fatia, i: number): [number, number] => { const g = grupos.get(f.grupo ?? "")!, m = (g[0] + g[1]) / 2, k = grupos.size > 1 && g[1] - g[0] < TAU - 0.01 ? 6 : 0, me = (angulos[i][0] + angulos[i][1]) / 2, s = f.id === ativa ? 9 : 0; return [Math.sin(m) * k + Math.sin(me) * s, -Math.cos(m) * k - Math.cos(me) * s]; };
  const arco = (a0: number, a1: number) => { const f = Math.min(a1, a0 + TAU - 0.0001), P = (q: number, r: number) => `${(X + Math.sin(q) * r).toFixed(2)} ${(Y - Math.cos(q) * r).toFixed(2)}`, g = f - a0 > Math.PI ? 1 : 0; return miolo ? `M${P(a0, R)}A${R} ${R} 0 ${g} 1 ${P(f, R)}L${P(f, R * miolo)}A${R * miolo} ${R * miolo} 0 ${g} 0 ${P(a0, R * miolo)}Z` : `M${X} ${Y}L${P(a0, R)}A${R} ${R} 0 ${g} 1 ${P(f, R)}Z`; };
  // Os nomes de cada lado, de cima para baixo, sem se tocarem
  const nomes = fatias.map((f, i) => ({ f, i, m: (angulos[i][0] + angulos[i][1]) / 2 })).filter(({ i }) => v[i] >= minimo).map((n) => ({ ...n, dir: Math.sin(n.m) >= 0, y: Y - Math.cos(n.m) * (R + 24) }));
  const alt = (i: number) => 23 + linhas[i].length * 14;
  for (const dir of [true, false]) { const l = nomes.filter((n) => n.dir === dir).sort((p, q) => p.y - q.y); for (let k = 1; k < l.length; k++) l[k].y = Math.max(l[k].y, l[k - 1].y + alt(l[k - 1].i)); const passa = (l[l.length - 1]?.y ?? 0) - (A - 4 - linhas[l[l.length - 1]?.i ?? 0].length * 15); if (passa > 0) { for (let k = l.length - 1; k >= 0; k--) l[k].y = Math.min(l[k].y - (k === l.length - 1 ? passa : 0), (l[k + 1]?.y ?? Infinity) - alt(l[k].i)); } }
  return (
    <div className="crc" ref={cx} data-ativa={ativa ? "" : undefined}>
      <svg data-denso width={W} height={A} viewBox={`0 0 ${W} ${A}`} role="group" aria-label={rotulo} onPointerLeave={() => setEm(null)}>
        {fatias.map((f, i) => { const [dx, dy] = afasta(f, i); return v[i] > 0.0002 && <path key={f.id} className={`crc-fatia${f.id === ativa ? " ativa" : ""}`} d={arco(...angulos[i])} style={{ fill: f.cor, transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)` }} data-dica={f.dica} role={aoEscolher ? "button" : undefined} aria-label={`${f.nome}: ${percentagem(partes[i])}`} onPointerEnter={(e) => { if (e.pointerType === "mouse") setEm(f.id); }} onClick={() => aoEscolher?.(escolhida === f.id ? null : f.id)} />; })}
        {nomes.map(({ f, i, m, dir, y }) => { const [dx, dy] = afasta(f, i), x0 = X + Math.sin(m) * (R + 3) + dx, y0 = Y - Math.cos(m) * (R + 3) + dy, x1 = X + (dir ? 1 : -1) * (R + 19); return <g key={f.id} className={`crc-nome${ativa && f.id !== ativa ? " fora" : ""}`}><path d={`M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1} ${y.toFixed(1)}h${dir ? 5 : -5}`} style={{ stroke: f.cor }} /><text x={x1 + (dir ? 10 : -10)} y={Number((y - 1).toFixed(1))} textAnchor={dir ? "start" : "end"}><tspan className="v">{percentagem(v[i])}</tspan>{linhas[i].map((t, k) => <tspan key={k} className="n" x={x1 + (dir ? 10 : -10)} dy={k ? 14 : 15.5}>{t}</tspan>)}</text></g>; })}
      </svg>
    </div>
  );
}
