"use client";

/**
 * O que 100 € compram, ano a ano, desde 2002, o ano em que as notas de euro entraram em circulação: a linha do poder de
 * compra atravessa a nota de 100 € e a parte de cima, que se perdeu, fica sem cor. Percorre os anos sozinha quando aparece
 * e depois arrasta-se, na nota ou na régua. Os dados e as contas são os do simulador da mesma página (INE).
 *
 * A nota é o ficheiro de 72 pontos por polegada do BCE (Decisão BCE/2013/10): não se mostra maior do que o ficheiro
 * (417 pontos de largura) e vê-se sempre inteira, com a palavra «specimen» completa.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { numero } from "@/lib/formato";
import { fatorInflacao, type AnoIpc } from "@/lib/simuladoresCalc";
import { useVisto } from "@/lib/useVisto";

import { Info, Ler } from "../Info";
import { TituloSeccao } from "../TituloSeccao";
import "./notaCem.css";

const L = 417, A = 218;
/** O primeiro ano das notas de euro. */
const INICIO = 2002;
const FONTE = "INE, Índice de Preços no Consumidor, taxa de variação média anual";
const euros = (v: number) => `${numero(v, 2)}\u00a0€`;

export function NotaCem({ anos, url }: { anos: AnoIpc[]; url: string }) {
  const valores = useMemo(() => {
    const ultimo = anos[anos.length - 1].ano;
    return Array.from({ length: ultimo - INICIO + 1 }, (_, n) => 100 / fatorInflacao(anos, INICIO, INICIO + n));
  }, [anos]);
  const N = valores.length - 1;
  const [i, setI] = useState(N);
  // Onde vai a linha: desliza até ao ano escolhido
  const [pos, setPos] = useState(N);
  const atual = useRef(N), pedido = useRef(0), mexeu = useRef(false);
  const [ref, visto] = useVisto<HTMLDivElement>(0.5);

  const levar = useCallback((n: number, duracao: number, de = atual.current) => {
    cancelAnimationFrame(pedido.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { atual.current = n; setPos(n); return; }
    const t0 = performance.now();
    const passo = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / duracao));
      atual.current = de + (n - de) * (1 - (1 - k) ** 3);
      setPos(atual.current);
      if (k < 1) pedido.current = requestAnimationFrame(passo);
    };
    pedido.current = requestAnimationFrame(passo);
  }, []);
  useEffect(() => { if (visto && !mexeu.current) levar(N, 2400, 0); }, [visto, N, levar]);
  useEffect(() => () => cancelAnimationFrame(pedido.current), []);

  const escolher = (n: number) => {
    const novo = Math.max(0, Math.min(N, Math.round(n)));
    mexeu.current = true;
    if (novo !== i || atual.current !== novo) { setI(novo); levar(novo, 320); }
  };
  const arrastar = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointermove" && !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    const c = e.currentTarget.getBoundingClientRect();
    escolher(((e.clientX - c.left) / c.width) * N);
  };

  const x = (n: number) => (n / N) * L;
  const y = (v: number) => Math.max(0, ((100 - v) / 100) * A);
  const baixo = Math.floor(pos), resto = pos - baixo;
  const pontos = valores.slice(0, baixo + 1).map((v, n) => [x(n), y(v)]);
  if (resto > 0.001 && baixo < N) pontos.push([x(pos), y(valores[baixo] + (valores[baixo + 1] - valores[baixo]) * resto)]);
  const fim = pontos[pontos.length - 1][1];
  const linha = pontos.map(([a, b], n) => `${n ? "L" : "M"}${a.toFixed(1)} ${b.toFixed(1)}`).join("");
  const corte = `polygon(${pontos.map(([a, b]) => `${((a / L) * 100).toFixed(2)}% ${((b / A) * 100).toFixed(2)}%`).join(",")},100% ${((fim / A) * 100).toFixed(2)}%,100% 100%,0 100%)`;
  const n = Math.round(pos), ano = INICIO + n, valor = euros(valores[n]);
  const marcas = [...valores.keys()].filter((k) => k === N || (k % 6 === 0 && k <= N - 4));

  return (
    <section className="nt100" aria-labelledby="nt100-titulo">
      <div className="nt100-texto">
        <TituloSeccao id="nt100-titulo" fonte={`${FONTE}. Imagem da nota: Banco Central Europeu.`}>
          Quanto valem 100&nbsp;€
          <Info sobre="o gráfico da nota">
            <Ler>A altura da nota são 100&nbsp;€. A linha mostra, ano a ano, o que 100&nbsp;€ compravam a preços de {INICIO}: por baixo dela está a parte da nota que ainda compra e, por cima, sem cor, a que se perdeu. Arraste a régua para escolher o ano.</Ler>
            Os dados são do INE e a conta é a do simulador desta página: os preços médios de um ano comparados com os de {INICIO}. O último ano é o último completo. A palavra «specimen» é exigida pelo Banco Central Europeu nas imagens das notas.
          </Info>
        </TituloSeccao>
        <p className="nt100-valor">{valor}</p>
        <p className="nt100-frase">
          {n === 0
            ? <>{INICIO} é o ponto de partida: foi o ano em que as notas de euro entraram em circulação.</>
            : <>Em {ano}, uma nota de 100&nbsp;€ comprava o mesmo que <b>{valor}</b> compravam em {INICIO}, o ano em que as notas de euro entraram em circulação.</>}
        </p>
      </div>
      <div className="nt100-grafico" ref={ref}>
        <div className="nt100-nota" onPointerDown={arrastar} onPointerMove={arrastar}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="nt100-perdida" src="/historia/notas/e100b.webp" alt="" width={L} height={A} draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="nt100-vale" src="/historia/notas/e100b.webp" alt="" width={L} height={A} style={{ clipPath: corte }} draggable={false} />
          <svg viewBox={`0 0 ${L} ${A}`} data-denso="" aria-hidden="true">
            {pos < N && <path className="nt100-resto" d={`M${x(pos).toFixed(1)} ${fim.toFixed(1)}H${L}`} />}
            <path className="nt100-halo" d={linha} />
            <path className="nt100-linha" d={linha} />
          </svg>
          {n > 0 && <span className="nt100-perda"><span className="sr-only">Perdeu </span><span aria-hidden="true">−</span>{euros(100 - valores[n])}</span>}
        </div>
        <div className="nt100-regua" style={{ "--k": pos / N } as React.CSSProperties}>
          <input type="range" min={0} max={N} step="any" value={pos} onChange={(e) => escolher(Number(e.target.value))}
            onKeyDown={(e) => {
              const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -N, End: N }[e.key];
              if (d) { e.preventDefault(); escolher(i + d); }
            }}
            aria-label="Ano" aria-valuetext={`${ano}: ${valor}`} />
          <div aria-hidden="true">{marcas.map((m) => <span key={m} style={{ left: `${(m / N) * 100}%` }}>{INICIO + m}</span>)}</div>
        </div>
      </div>
      <p className="nt100-fonte">Fonte: <a href={url}>{FONTE}</a>. Imagem da nota: Banco Central Europeu.</p>
    </section>
  );
}
