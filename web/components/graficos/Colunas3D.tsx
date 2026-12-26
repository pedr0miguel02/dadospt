"use client";

/**
 * Uma grelha de colunas a três dimensões: os meses num lado, os anos no outro e a quantidade na altura. Serve quando há duas coisas a ver
 * ao mesmo tempo, a estação do ano e o crescimento de ano para ano, que numa linha se confundem. Arrasta-se para rodar; carregar numa
 * coluna escolhe o mês.
 */
import { useRef, useState } from "react";

import { letraDentro, rampa, suave, useCena3D, type Projecao } from "@/lib/cena3d";

import "./cena3d.css";

export function Colunas3D({ linhas, colunas, valores, cores, escolhida, aoEscolher, formatar, nome, rotulo, realce = "#ffc72e" }: {
  /** Os anos (de trás para a frente) e os meses. */
  linhas: string[]; colunas: string[];
  /** valores[linha][coluna] */
  valores: (number | null)[][];
  /** Da mais baixa à mais alta, em «#rrggbb». */
  cores: string[];
  escolhida: [number, number] | null;
  aoEscolher: (l: number, c: number) => void;
  /** A cor da coluna escolhida. */
  realce?: string;
  formatar: (v: number) => string;
  nome: (l: number, c: number) => string;
  rotulo: string;
}) {
  const [em, setEm] = useState<[number, number] | null>(null), etiqueta = useRef<HTMLDivElement>(null), NL = linhas.length, NC = colunas.length, max = Math.max(1, ...valores.flat().map((v) => v ?? 0)), antes = useRef<{ chave: string; t: number } | null>(null);
  const chave = cores.join() + max, K = Math.max(NL, NC), mx = NC / K, my = NL / K, w = (2 * mx) / NC, h = (2 * my) / NL, X = (c: number) => -mx + (c + 0.5) * w, Y = (l: number) => -my + (l + 0.5) * h, alvo = em ?? escolhida;
  const desenhar = (c: CanvasRenderingContext2D, q: Projecao) => {
    // Ao mudar de fonte, as colunas voltam a crescer
    if (antes.current?.chave !== chave) antes.current = { chave, t: antes.current ? q.t : 0 };
    const t = q.t >= 99 ? 99 : q.t - antes.current.t, lados = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([a, b]) => q.fundo(a, b) > 0.001), m = 0.4;
    const chao = q.css("--linha"), tinta = q.css("--tinta-2"), pequeno = q.L < 600;
    c.lineJoin = "round"; c.strokeStyle = chao; c.lineWidth = 1;
    c.beginPath(); [[-mx, -my], [mx, -my], [mx, my], [-mx, my]].forEach(([x, y], i) => { const [a, b] = q.p(x * 1.03, y * 1.03, 0); if (i) c.lineTo(a, b); else c.moveTo(a, b); }); c.closePath(); c.fillStyle = q.css("--superficie"); c.fill();
    const l: { i: number; j: number; f: number }[] = []; valores.forEach((r, i) => r.forEach((v, j) => { if (v !== null) l.push({ i, j, f: q.fundo(X(j), Y(i)) }); })); l.sort((a, b) => a.f - b.f);
    for (const { i, j } of l) {
      const v = valores[i][j]!, z = Math.max(0.004, (v / max) * suave((t - (i / NL) * 0.6 - (j / NC) * 0.2) / 0.9)), x = X(j), y = Y(i), dx = w * m, dy = h * m, on = alvo?.[0] === i && alvo[1] === j, cor = on ? realce : rampa(cores, v / max), topo = [[x - dx, y - dy], [x + dx, y - dy], [x + dx, y + dy], [x - dx, y + dy]];
      const face = (pts: [number, number, number][], escuro: number) => { c.beginPath(); pts.forEach((k, n) => { const [a, b] = q.p(...k); if (n) c.lineTo(a, b); else c.moveTo(a, b); }); c.closePath(); c.fillStyle = cor; c.fill(); if (escuro) { c.fillStyle = `rgba(6,14,30,${escuro})`; c.fill(); } };
      for (const [a, b] of lados) face(a ? [[x + a * dx, y - dy, 0], [x + a * dx, y + dy, 0], [x + a * dx, y + dy, z], [x + a * dx, y - dy, z]] : [[x - dx, y + b * dy, 0], [x + dx, y + b * dy, 0], [x + dx, y + b * dy, z], [x - dx, y + b * dy, z]], a ? 0.3 : 0.16);
      face(topo.map(([a, b]) => [a, b, z] as [number, number, number]), 0);
    }
    c.font = `500 ${pequeno ? 11 : 13}px ${q.css("--letra")}`; c.fillStyle = tinta; c.textAlign = "center"; c.textBaseline = "middle";
    const ly = q.fundo(0, 1) > 0 ? 1 : -1, lx = q.fundo(1, 0) > 0 ? 1 : -1;
    colunas.forEach((r, j) => { if (pequeno && j % 2) return; const [a, b] = q.p(X(j), ly * (my + 0.13), 0); letraDentro(c, r, a, b + 3, q.L); });
    linhas.forEach((r, i) => { if (pequeno && i % 2 === (NL % 2 ? 1 : 0)) return; const [a, b] = q.p(lx * (mx + 0.17), Y(i), 0); letraDentro(c, r, a, b + 3, q.L); });
    const el = etiqueta.current;
    if (el) {
      const v = alvo ? valores[alvo[0]]?.[alvo[1]] : null;
      if (alvo && v !== null && v !== undefined && t > 0.6) { const [a, b] = q.p(X(alvo[1]), Y(alvo[0]), v / max); c.beginPath(); c.moveTo(a, b); c.lineTo(a, b - 26); c.lineWidth = 3; c.lineCap = "round"; c.strokeStyle = q.css("--tinta"); c.stroke(); el.style.opacity = "1"; el.style.transform = `translate(${Math.max(2, Math.min(q.L - el.offsetWidth - 2, a - el.offsetWidth / 2))}px, ${Math.max(0, b - el.offsetHeight - 24)}px)`; } else el.style.opacity = "0";
    }
    if (t < 1.8) requestAnimationFrame(() => mexe.current());
  };
  const perto = (x: number, y: number, q: Projecao, dedo: boolean): [number, number] | null => {
    let r: [number, number] | null = null, f = -Infinity; const folga = dedo ? 12 : 3;
    valores.forEach((l, i) => l.forEach((v, j) => { if (v === null) return; const [a, b0] = q.p(X(j), Y(i), 0), [, b1] = q.p(X(j), Y(i), v / max), meio = Math.abs(q.p(X(j) + w * 0.4, Y(i), 0)[0] - a) + Math.abs(q.p(X(j), Y(i) + h * 0.4, 0)[0] - a) + folga; if (Math.abs(x - a) < meio && y > b1 - folga - 8 && y < b0 + folga + 8) { const k = q.fundo(X(j), Y(i)); if (k > f) { f = k; r = [i, j]; } } }));
    return r;
  };
  const { caixa, tela, redesenhar } = useCena3D({ desenhar, apontar: (x, y, q, dedo) => { const r = perto(x, y, q, dedo); setEm((v) => (v?.[0] === r?.[0] && v?.[1] === r?.[1] ? v : r)); }, tocar: (x, y, q) => { const r = perto(x, y, q, true); if (r) aoEscolher(...r); } }, { roda: 0.62, inclina: 0.5, alto: 0.7, margem: 26, entrada: 1.9, extremos: () => valores.flatMap((r, i) => r.flatMap((v, j) => (v === null ? [] : [[X(j), Y(i), v / max] as [number, number, number]]))) });
  const mexe = useRef(redesenhar); mexe.current = redesenhar;
  const v = alvo ? valores[alvo[0]]?.[alvo[1]] : null;
  return (
    <div className="c3d" ref={caixa} role="img" aria-label={rotulo}>
      <canvas ref={tela} aria-hidden="true" />
      <div className="c3d-etiqueta" ref={etiqueta} aria-hidden="true">{alvo ? nome(...alvo) : ""}<b>{v === null || v === undefined ? "" : formatar(v)}</b></div>
    </div>
  );
}
