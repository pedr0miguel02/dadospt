"use client";

/**
 * Uma nuvem de pontos com três medidas: duas no chão e a terceira na altura. Cada ponto fica na ponta de uma agulha espetada no chão, que é
 * o que permite saber onde está sem adivinhar. Arrasta-se para rodar; passar ou tocar num ponto diz o nome e os três valores.
 */
import { useRef } from "react";

import { marcas } from "@/lib/distribuicao";
import { letraDentro, rampa, suave, useCena3D, type Projecao } from "@/lib/cena3d";

import "./cena3d.css";

export interface Ponto3D { id: string; nome: string; x: number; y: number; z: number; fora?: boolean; /** Cor própria (a região acesa). */ cor?: string }
export interface Eixo3D { nome: string; formatar: (v: number) => string }

export function Nuvem3D({ pontos, eixos, ativo, aoAtivar, aoTocar, rotulo }: { pontos: Ponto3D[]; eixos: [Eixo3D, Eixo3D, Eixo3D]; ativo: string | null; aoAtivar: (id: string | null) => void; aoTocar: (id: string) => void; rotulo: string }) {
  const etiqueta = useRef<HTMLDivElement>(null), lim = (k: "x" | "y" | "z"): [number, number] => { const v = pontos.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }, [x0, x1] = lim("x"), [y0, y1] = lim("y"), [zm, zM] = lim("z"), z0 = Math.min(0, zm);
  const X = (v: number) => ((v - x0) / (x1 - x0 || 1)) * 1.84 - 0.92, Y = (v: number) => 0.92 - ((v - y0) / (y1 - y0 || 1)) * 1.84, Z = (v: number) => (v - z0) / (zM - z0 || 1), sel = pontos.find((p) => p.id === ativo);
  const desenhar = (c: CanvasRenderingContext2D, q: Projecao) => {
    const cores = [q.css("--r3-1"), q.css("--r3-2"), q.css("--r3-3")], tinta = q.css("--tinta-2"), pe = q.L < 600, reta = (a: [number, number], b: [number, number]) => { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); };
    c.lineJoin = "round"; c.lineCap = "round";
    c.beginPath(); ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).forEach(([x, y], i) => { const p = q.p(x, y, 0); if (i) c.lineTo(...p); else c.moveTo(...p); }); c.closePath(); c.fillStyle = q.css("--superficie"); c.fill();
    c.strokeStyle = q.css("--linha"); c.lineWidth = 1.2; const mx = marcas(x0, x1, pe ? 3 : 5), my = marcas(y0, y1, pe ? 3 : 5);
    for (const v of mx) reta(q.p(X(v), -1, 0), q.p(X(v), 1, 0)); for (const v of my) reta(q.p(-1, Y(v), 0), q.p(1, Y(v), 0));
    const ly = q.fundo(0, 1) > 0 ? 1 : -1, lx = q.fundo(1, 0) > 0 ? 1 : -1; c.fillStyle = tinta; c.font = `500 ${pe ? 11 : 12.5}px ${q.css("--letra")}`; c.textAlign = "center"; c.textBaseline = "middle";
    for (const v of mx) { const [a, b] = q.p(X(v), ly * 1.12, 0); letraDentro(c, eixos[0].formatar(v), a, b + 3, q.L); } for (const v of my) { const [a, b] = q.p(lx * 1.13, Y(v), 0); letraDentro(c, eixos[1].formatar(v), a, b + 3, q.L); }
    const ord = [...pontos].sort((a, b) => q.fundo(X(a.x), Y(a.y)) - q.fundo(X(b.x), Y(b.y))), r = pe ? 3 : 4.4;
    for (const p of [...ord.filter((p) => p.id !== ativo), ...(sel ? [sel] : [])]) {
      const on = p.id === ativo, t = Z(p.z) * suave((q.t - (X(p.x) + 1) * 0.28) / 0.9), a = q.p(X(p.x), Y(p.y), 0), b = q.p(X(p.x), Y(p.y), t), cor = on ? "#ffc72e" : p.fora ? q.css("--tinta-3") : p.cor ?? rampa(cores, Z(p.z) ** 0.8);
      c.globalAlpha = on ? 1 : p.fora ? 0.16 : 0.5; c.strokeStyle = on ? q.css("--tinta") : cor; c.lineWidth = on ? 3.4 : pe ? 1.4 : 1.8; reta(a, b);
      c.globalAlpha = p.fora && !on ? 0.28 : 1; c.beginPath(); c.arc(b[0], b[1], on ? r * 1.9 : r, 0, 7); c.fillStyle = cor; c.fill(); if (on) { c.lineWidth = 3; c.strokeStyle = q.css("--tinta"); c.stroke(); } c.globalAlpha = 1;
    }
    const el = etiqueta.current;
    if (el) { if (sel) { const [a, b] = q.p(X(sel.x), Y(sel.y), Z(sel.z)); el.style.opacity = "1"; el.style.transform = `translate(${Math.max(2, Math.min(q.L - el.offsetWidth - 2, a - el.offsetWidth / 2))}px, ${Math.max(0, b - el.offsetHeight - 18)}px)`; } else el.style.opacity = "0"; }
  };
  const perto = (x: number, y: number, q: Projecao, dedo: boolean): string | null => { let r: string | null = null, d = dedo ? 26 : 14; for (const p of pontos) { const [a, b] = q.p(X(p.x), Y(p.y), Z(p.z)), k = Math.hypot(a - x, b - y); if (k < d) { d = k; r = p.id; } } return r; };
  const { caixa, tela } = useCena3D({ desenhar, apontar: (x, y, q, dedo) => { if (!dedo) aoAtivar(perto(x, y, q, false)); }, tocar: (x, y, q) => { const p = perto(x, y, q, true); if (p) aoTocar(p); } }, { roda: -0.5, inclina: 0.42, alto: 0.8, margem: 30, entrada: 1.8, extremos: () => pontos.map((p) => [X(p.x), Y(p.y), Z(p.z)]) });
  return (
    <div className="c3d-seccao">
      <div className="c3d" ref={caixa} role="img" aria-label={rotulo}><canvas ref={tela} aria-hidden="true" /><div className="c3d-etiqueta" ref={etiqueta} aria-hidden="true">{sel && `${eixos[2].nome}`}<b>{sel && `${sel.nome}: ${eixos[2].formatar(sel.z)}`}</b></div></div>
    </div>
  );
}
