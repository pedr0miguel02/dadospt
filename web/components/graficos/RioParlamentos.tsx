"use client";

/**
 * A composição do Parlamento desde 1975 num só desenho: um rio com uma corrente por partido, da esquerda para a direita do
 * hemiciclo (de baixo para cima), que alarga e estreita de eleição para eleição, e uma única meia-lua que mostra a eleição
 * escolhida e desliza de umas para as outras. Escolhe-se passando o rato ou o dedo pelo rio, ou deixando os anos correr.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import "./rioParlamentos.css";

export interface EleicaoRio { ano: string; total: number; partes: { canal: string; sigla: string; n: number; cor: string }[] }

const f1 = (v: number) => Math.round(v * 10) / 10;

/** Uma fatia da meia-lua, entre duas frações (0 à esquerda, 1 à direita). */
function fatia(a: number, b: number, r0: number, r1: number): string {
  const p = (t: number, r: number) => { const w = Math.PI * (1 - t); return `${f1(200 + r * Math.cos(w))} ${f1(200 - r * Math.sin(w))}`; };
  return `M${p(a, r1)}A${r1} ${r1} 0 0 1 ${p(b, r1)}L${p(b, r0)}A${r0} ${r0} 0 0 0 ${p(a, r0)}z`;
}

export function RioParlamentos({ eleicoes, canais }: { eleicoes: EleicaoRio[]; canais: { id: string; cor: string }[] }) {
  const n = eleicoes.length;
  const [k, setK] = useState(n - 1);
  const mudar = useCallback((v: number) => setK(v), []);
  const [caixa, larg] = useLargura<HTMLDivElement>(1000);
  const rio = useRef<SVGSVGElement>(null);
  const L = Math.max(300, larg), estreito = L < 640, A = estreito ? 300 : 380, topo = 8, base = A - 34;
  const passo = L / n, plano = Math.min(passo * 0.34, 20);
  const x = useCallback((i: number) => passo * (i + 0.5), [passo]);

  // Onde começa e acaba cada corrente em cada eleição
  const cortes = useMemo(() => eleicoes.map((e) => {
    let a = 0;
    return canais.map((c) => { const v = e.partes.filter((p) => p.canal === c.id).reduce((s, p) => s + p.n, 0) / e.total; const r: [number, number] = [a, a + v]; a += v; return r; });
  }), [eleicoes, canais]);
  const y = (t: number) => base - t * (base - topo);
  const correntes = canais.map((c, j) => {
    const cima: string[] = [], baixo: string[] = [];
    for (let i = 0; i < n; i++) {
      const [a, b] = cortes[i][j], e = i === 0 ? 0 : x(i) - plano, d = i === n - 1 ? L : x(i) + plano;
      if (i === 0) cima.push(`M${f1(e)} ${f1(y(b))}`);
      else { const m = (x(i - 1) + x(i)) / 2; cima.push(`C${f1(m)} ${f1(y(cortes[i - 1][j][1]))} ${f1(m)} ${f1(y(b))} ${f1(e)} ${f1(y(b))}`); }
      cima.push(`H${f1(d)}`);
      const seg = i === 0 ? `H${f1(e)}` : `H${f1(e)}C${f1((x(i - 1) + x(i)) / 2)} ${f1(y(a))} ${f1((x(i - 1) + x(i)) / 2)} ${f1(y(cortes[i - 1][j][0]))} ${f1(x(i - 1) + plano)} ${f1(y(cortes[i - 1][j][0]))}`;
      baixo.unshift(seg);
    }
    return `${cima.join("")}L${f1(L)} ${f1(y(cortes[n - 1][j][0]))}${baixo.join("")}z`;
  });

  const alvo = useMemo(() => cortes[k].flat(), [cortes, k]);
  const arcos = useAnimadoLista(alvo, 620);
  const e = eleicoes[k];
  const lista = [...e.partes].sort((a, b) => b.n - a.n), maioria = Math.floor(e.total / 2) + 1, primeiro = lista[0];
  const absoluta = primeiro.n >= maioria;

  const escolher = (ev: React.PointerEvent) => { const r = rio.current!.getBoundingClientRect(); const i = Math.max(0, Math.min(n - 1, Math.floor(((ev.clientX - r.left) / r.width) * n))); setK(i); };
  useEffect(() => setK(n - 1), [n]);
  const saltos = estreito ? 3 : L < 900 ? 2 : 1;

  return (
    <div className="rpl">
      <div className="rpl-escolha">
        <div className="rpl-lua">
          <svg viewBox="0 0 400 206" role="img" aria-label={`Parlamento de ${e.ano}: ${lista.map((p) => `${p.sigla} ${p.n}`).join(", ")}`}>
            {canais.map((c, j) => { const a = arcos[j * 2], b = arcos[j * 2 + 1]; const p = e.partes.filter((z) => z.canal === c.id); return b - a > 0.0004 ? <path key={c.id} d={fatia(a, b, 104, 196)} style={{ fill: c.cor }} data-dica={p.length ? p.map((z) => `${z.sigla}: ${z.n} ${z.n === 1 ? "deputado" : "deputados"}`).join("\n") : undefined} /> : null; })}
            <path className="rpl-meio" d="M200 0V13M200 92V104" />
          </svg>
          <p><b>{e.ano}</b><span>{e.total} deputados</span></p>
        </div>
        <ul className="rpl-lista">
          {lista.map((p) => <li key={p.sigla}><i style={{ background: p.cor }} />{p.sigla}<b>{p.n}</b></li>)}
        </ul>
        <p className="rpl-frase">{absoluta ? <><b>{primeiro.sigla}</b> com maioria absoluta: {primeiro.n} lugares, quando eram necessários {maioria}.</> : <>Nenhum partido teve maioria absoluta: ao mais votado faltaram {maioria - primeiro.n} {maioria - primeiro.n === 1 ? "lugar" : "lugares"} para os {maioria}.</>}</p>
      </div>
      <div className="rpl-rio" ref={caixa}>
        <svg ref={rio} width={L} height={A} viewBox={`0 0 ${L} ${A}`} aria-hidden="true" data-sem-dica=""
          onPointerDown={(ev) => { escolher(ev); if (ev.pointerType !== "mouse") (ev.target as Element).setPointerCapture?.(ev.pointerId); }} onPointerMove={(ev) => { if (ev.pointerType === "mouse" || ev.buttons) escolher(ev); }}>
          {canais.map((c, j) => <path key={c.id} d={correntes[j]} style={{ fill: c.cor }} />)}
          <rect className="rpl-luz" x={0} y={topo} width={plano * 2} height={base - topo} style={{ transform: `translateX(${f1(x(k) - plano)}px)` }} />
          {eleicoes.map((z, i) => ((n - 1 - i) % saltos === 0 || i === k) && !(i !== k && Math.abs(i - k) < saltos && saltos > 1) && <text key={z.ano + i} x={Math.min(x(i), L - 13)} y={A - 10} textAnchor="middle" data-atual={i === k || undefined}>{estreito || passo < 40 ? `’${z.ano.slice(2)}` : z.ano}</text>)}
        </svg>
        <Correr anos={eleicoes.map((z) => z.ano)} k={k} setK={mudar} ms={1500} rotulo="Eleição" />
      </div>
    </div>
  );
}
