"use client";

/**
 * A fita dos anos: uma régua de anos e meses que se puxa para a frente e para trás, com o dia escolhido sempre
 * debaixo do ponteiro ao centro. Segue o dedo 1:1; ao soltar, continua com a inércia do gesto e encaixa no
 * acontecimento mais próximo do sítio onde ia parar (se houver um perto). Também anda com a rodinha, com as
 * setas do teclado e com um toque num ano.
 */
import { useEffect, useRef, useState } from "react";

import { dataLonga } from "@/lib/periodos";

const DIA = 86_400_000;
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DIA);
/** Onde pararia um gesto com esta velocidade (px/s), com a desaceleração do deslizar do sistema. */
const projetar = (v: number, desaceleracao = 0.998) => ((v / 1000) * desaceleracao) / (1 - desaceleracao);
/** Resistência progressiva para lá das pontas. */
const elastico = (excesso: number, dimensao: number, c = 0.55) => (excesso * dimensao * c) / (dimensao + c * Math.abs(excesso));

export interface Paragem { data: string; dia: number; eleicao?: boolean }

export function FitaAnos({ inicio, hoje, total, dia, paragens, largura, estreito, aoMudar, aoPegar }: {
  inicio: string;
  hoje: string;
  total: number;
  dia: number;
  paragens: Paragem[];
  largura: number;
  estreito: boolean;
  aoMudar: (dia: number) => void;
  aoPegar: () => void;
}) {
  const pxAno = estreito ? 78 : 104;
  const pxDia = pxAno / 365.2425;
  const centro = largura / 2;
  const [estica, setEstica] = useState(0);
  const [aVoltar, setAVoltar] = useState(false);
  const quadro = useRef(0);
  const atual = useRef(dia);
  atual.current = dia;
  const mudar = useRef(aoMudar);
  mudar.current = aoMudar;

  useEffect(() => () => cancelAnimationFrame(quadro.current), []);

  /** Mola até ao dia `alvo` (amortecimento 1 sem ressalto), a partir do dia e da velocidade (dias/s) atuais. */
  const molaPara = (alvo: number, velocidade = 0, amortecimento = 1, resposta = 0.45) => {
    cancelAnimationFrame(quadro.current);
    const rigidez = ((2 * Math.PI) / resposta) ** 2;
    const atrito = (4 * Math.PI * amortecimento) / resposta;
    let x = atual.current - alvo;
    let v = velocidade;
    let antes = performance.now();
    const passo = (agora: number) => {
      let dt = Math.min((agora - antes) / 1000, 1 / 20);
      antes = agora;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 240);
        v += (-rigidez * x - atrito * v) * h;
        x += v * h;
        dt -= h;
      }
      if (Math.abs(x) < 0.3 && Math.abs(v) < 2) {
        mudar.current(alvo);
        return;
      }
      mudar.current(Math.min(total, Math.max(0, alvo + x)));
      quadro.current = requestAnimationFrame(passo);
    };
    quadro.current = requestAnimationFrame(passo);
  };

  /** O acontecimento mais perto de `n`, se estiver a menos de `raio` dias; senão, o próprio dia. */
  const encaixar = (n: number, raio: number) => {
    let melhor = n, d = raio;
    for (const p of paragens) {
      const dd = Math.abs(p.dia - n);
      if (dd < d) { d = dd; melhor = p.dia; }
    }
    return Math.min(total, Math.max(0, Math.round(melhor)));
  };

  // ---------- Puxar a fita (1:1), soltar com inércia ----------
  const fita = useRef<HTMLDivElement>(null);
  const arrasto = useRef<{ x0: number; d0: number; hist: [number, number][]; moveu: boolean } | null>(null);
  const aoPressionar = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(quadro.current);
    aoPegar();
    setAVoltar(false);
    fita.current?.setPointerCapture(e.pointerId);
    arrasto.current = { x0: e.clientX, d0: atual.current, hist: [[performance.now(), e.clientX]], moveu: false };
  };
  const aoMover = (e: React.PointerEvent) => {
    const a = arrasto.current;
    if (!a) return;
    const dx = e.clientX - a.x0;
    if (Math.abs(dx) > 4) a.moveu = true;
    const bruto = a.d0 - dx / pxDia;
    const n = Math.min(total, Math.max(0, bruto));
    setEstica(bruto === n ? 0 : -elastico((bruto - n) * pxDia, largura));
    mudar.current(n);
    const agora = performance.now();
    a.hist.push([agora, e.clientX]);
    while (a.hist.length > 2 && agora - a.hist[0][0] > 100) a.hist.shift();
  };
  const aoSoltar = (e: React.PointerEvent) => {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    if (estica) { setAVoltar(true); setEstica(0); }
    if (!a.moveu) {
      // Um toque: vai para o sítio tocado (e encaixa num acontecimento se estiver mesmo ao lado)
      const r = fita.current!.getBoundingClientRect();
      molaPara(encaixar(atual.current + (e.clientX - r.left - centro) / pxDia, 45));
      return;
    }
    const [t0, x0] = a.hist[0];
    const [t1, x1] = a.hist[a.hist.length - 1];
    const vPx = t1 > t0 && performance.now() - t1 < 80 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0;
    const destino = atual.current - projetar(vPx) / pxDia;
    const rapido = Math.abs(vPx) > 300;
    molaPara(encaixar(destino, rapido ? 150 : 40), -vPx / pxDia, rapido ? 0.86 : 1, 0.42);
  };
  const rodinha = useRef(0);
  const aoRodar = (e: React.WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!delta) return;
    cancelAnimationFrame(quadro.current);
    aoPegar();
    mudar.current(Math.min(total, Math.max(0, atual.current + delta / pxDia)));
    clearTimeout(rodinha.current);
    rodinha.current = window.setTimeout(() => molaPara(encaixar(atual.current, 20)), 160);
  };
  const aoTeclar = (e: React.KeyboardEvent) => {
    const n = atual.current;
    const seguinte = paragens.find((p) => p.dia > n + 0.5)?.dia ?? total;
    const anterior = [...paragens].reverse().find((p) => p.dia < n - 0.5)?.dia ?? 0;
    const alvo = ({
      ArrowRight: n + 30.44, ArrowLeft: n - 30.44, PageUp: n + 365.2425, PageDown: n - 365.2425,
      Home: 0, End: total, ArrowUp: seguinte, ArrowDown: anterior,
    } as Record<string, number>)[e.key];
    if (alvo === undefined) return;
    e.preventDefault();
    aoPegar();
    molaPara(Math.min(total, Math.max(0, Math.round(alvo))), 0, 1, 0.32);
  };

  // ---------- O desenho ----------
  const anoFim = Number(hoje.slice(0, 4));
  const anos: { a: number; x: number }[] = [];
  for (let a = 1974; a <= anoFim; a++) anos.push({ a, x: diasEntre(inicio, `${a}-01-01`) * pxDia });
  const mes = pxAno / 12;
  const desvioMes = (diasEntre(inicio, "1974-05-01") * pxDia) % mes;
  const desloca = centro - dia * pxDia + estica;
  const data = new Date(Date.parse(`${inicio}T12:00:00Z`) + Math.round(dia) * DIA).toISOString().slice(0, 10);
  const anoAtual = Number(data.slice(0, 4));

  return (
    <>
    <div ref={fita} className="dm-fita" role="slider" tabIndex={0} aria-label="Dia: puxe a fita dos anos para a frente ou para trás"
      aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.round(dia)} aria-valuetext={dataLonga(data)}
      aria-describedby="dm-fita-ajuda"
      onPointerDown={aoPressionar} onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={aoSoltar} onWheel={aoRodar} onKeyDown={aoTeclar}>
      <div className="dm-fita-faixa" data-volta={aVoltar ? "" : undefined} onTransitionEnd={() => setAVoltar(false)}
        style={{ transform: `translate3d(${desloca}px, 0, 0)`, width: `${total * pxDia}px`, "--mes": `${mes}px`, "--desvio-mes": `${desvioMes}px` } as React.CSSProperties}>
        {anos.map(({ a, x }) => (
          <span key={a} className="dm-fita-ano" style={{ left: `${x}px` }} data-atual={a === anoAtual ? "" : undefined} data-decada={a % 10 === 0 ? "" : undefined}>
            <b>{a}</b>
          </span>
        ))}
        {paragens.map((p) => (
          <i key={p.data} className="dm-fita-ev" style={{ left: `${p.dia * pxDia}px` }} data-aqui={Math.abs(p.dia - dia) < 1 ? "" : undefined}
            data-eleicao={p.eleicao ? "" : undefined} />
        ))}
      </div>
      <span className="dm-fita-ponteiro" aria-hidden="true" />
    </div>
    <span id="dm-fita-ajuda" className="sr-only">Setas para a esquerda e para a direita: um mês. Page Up e Page Down: um ano. Setas para cima e para baixo: o acontecimento seguinte ou o anterior.</span>
    </>
  );
}
