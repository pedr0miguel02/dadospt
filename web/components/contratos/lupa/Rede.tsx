"use client";

/**
 * Uma rede de contratos: as entidades públicas a branco, as empresas com a cor do que vendem, e uma linha por cada par com
 * contratos. As posições vêm de uma simulação de forças (quem partilha ligações fica perto), sempre a mesma para os mesmos
 * dados. Os pontos que correm pelas linhas vão da entidade para a empresa, como o dinheiro.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useLargura } from "@/lib/useLargura";

export interface No { k: string | null; nome: string; t: "e" | "m"; n: number; v: number; q: number; cor: number }
export interface Lig { a: number; b: number; n: number; v: number }

const CORES = ["#8593a8", "#7f9aff", "#2fc592", "#ff7a59", "#4bb8e8", "#e3a63c", "#ea7bc0"];
const BRANCO = "#eef2f8";

/** «Unidade Local de Saúde de Santa Maria, EPE» → «ULS de Santa Maria». */
export function curto(t: string, max = 28): string {
  const s = t.replace(/^Unidade Local de Sa[uú]de/i, "ULS").replace(/^Instituto Portugu[eê]s de Oncologia/i, "IPO").replace(/[,\s-]+(?:S\.?\s?A\.?|E\.?\s?P\.?\s?E\.?|I\.?\s?P\.?|Lda\.?|Unipessoal(?:,?\s*Lda\.?)?|Limitada)\s*$/gi, "").replace(/[,\s-]+(?:S\.?\s?A\.?|Unipessoal)\s*$/gi, "").trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

interface Corpo { x: Float64Array; y: Float64Array; vx: Float64Array; vy: Float64Array; r: Float64Array; alfa: number }
function criar(nos: No[], ligs: Lig[], aspeto: number): { c: Corpo; passo: () => void } {
  const n = nos.length;
  const max = Math.max(...nos.map((x) => x.v), 1);
  const c: Corpo = { x: new Float64Array(n), y: new Float64Array(n), vx: new Float64Array(n), vy: new Float64Array(n), r: new Float64Array(n), alfa: 1 };
  const grau = new Array(n).fill(0);
  for (const l of ligs) { grau[l.a]++; grau[l.b]++; }
  const base = n < 80 ? 7 : 3;
  for (let i = 0; i < n; i++) {
    const [d, a] = [16 * Math.sqrt(i + 0.5), i * 2.399963];
    c.x[i] = d * Math.cos(a) * Math.sqrt(aspeto); c.y[i] = (d * Math.sin(a)) / Math.sqrt(aspeto);
    c.r[i] = base + Math.sqrt(nos[i].v / max) * (n < 80 ? 26 : 30);
  }
  const carga = n < 80 ? 420 : 130;
  const passo = () => {
    const { x, y, vx, vy, r } = c;
    c.alfa += (0 - c.alfa) * 0.0228;
    const al = c.alfa;
    for (const l of ligs) {
      const { a, b } = l;
      let dx = x[b] + vx[b] - x[a] - vx[a] || 0.01, dy = y[b] + vy[b] - y[a] - vy[a] || 0.01;
      const d = Math.sqrt(dx * dx + dy * dy);
      const f = ((d - (n < 80 ? 74 : 30) - r[a] - r[b]) / d) * al * (1 / Math.min(grau[a], grau[b]));
      dx *= f; dy *= f;
      const p = grau[a] / (grau[a] + grau[b]);
      vx[b] -= dx * p; vy[b] -= dy * p; vx[a] += dx * (1 - p); vy[a] += dy * (1 - p);
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = x[j] - x[i], dy = y[j] - y[i];
      const d2 = dx * dx + dy * dy || 0.01;
      const junto = r[i] + r[j] + 3;
      if (d2 < 160000) { const f = (carga * al) / Math.max(d2, 60); vx[i] -= dx * f; vy[i] -= dy * f; vx[j] += dx * f; vy[j] += dy * f; }
      if (d2 < junto * junto) { const d = Math.sqrt(d2), k = ((junto - d) / d) * 0.32; const m = (r[j] * r[j]) / (r[i] * r[i] + r[j] * r[j]); vx[i] -= dx * k * m; vy[i] -= dy * k * m; vx[j] += dx * k * (1 - m); vy[j] += dy * k * (1 - m); }
    }
    for (let i = 0; i < n; i++) {
      vx[i] -= (x[i] * 0.05 * al) / aspeto; vy[i] -= y[i] * 0.05 * al * aspeto;
      vx[i] *= 0.6; vy[i] *= 0.6; x[i] += vx[i]; y[i] += vy[i];
    }
  };
  return { c, passo };
}

export function Rede({ nos, ligs, altura, rotulo, foco, onFoco, onEscolher, ramo = null, centro = null }: {
  nos: No[]; ligs: Lig[]; altura: (largura: number) => number; rotulo: string;
  /** O nó escolhido (fica aceso quando o rato sai). */
  foco: number | null;
  onFoco: (i: number | null) => void;
  onEscolher: (i: number | null) => void;
  /** Só acende as empresas deste ramo. */
  ramo?: number | null;
  /** O nó que é o centro da rede (escreve-se sempre o nome de todos). */
  centro?: number | null;
}) {
  const [caixa, L] = useLargura<HTMLDivElement>(1100);
  const H = altura(L);
  const tela = useRef<HTMLCanvasElement>(null);
  const [parado, setParado] = useState(false);
  const estado = useRef({ esc: 1, dx: 0, dy: 0, foco, ramo, parado, sujo: true });
  estado.current.foco = foco; estado.current.ramo = ramo; estado.current.parado = parado;
  const largo = L > 760;
  const sim = useMemo(() => criar(nos, ligs, Math.max(0.62, Math.min(L / H, 1.9))), [nos, ligs, largo]); // eslint-disable-line react-hooks/exhaustive-deps
  const maxL = useMemo(() => Math.max(...ligs.map((l) => l.v), 1), [ligs]);
  const vizinhos = useMemo(() => { const m = nos.map(() => new Set<number>()); for (const l of ligs) { m[l.a].add(l.b); m[l.b].add(l.a); } return m; }, [nos, ligs]);

  useEffect(() => { estado.current.sujo = true; }, [foco, ramo]);
  useEffect(() => {
    const el = tela.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const k = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
    el.width = L * k; el.height = H * k;
    const fixo = document.createElement("canvas");
    fixo.width = el.width; fixo.height = el.height;
    const f = fixo.getContext("2d")!;
    const letra = getComputedStyle(el).fontFamily;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { c, passo } = sim;
    const e = estado.current;
    // O brilho de cada cor, desenhado uma vez
    const brilhos = [...CORES, BRANCO].map((cor) => {
      const b = document.createElement("canvas"); b.width = b.height = 64;
      const g = b.getContext("2d")!; const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `${cor}cc`); gr.addColorStop(0.35, `${cor}55`); gr.addColorStop(1, `${cor}00`);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return b;
    });
    const enquadrar = (peso: number) => {
      let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
      for (let i = 0; i < nos.length; i++) { x0 = Math.min(x0, c.x[i] - c.r[i]); x1 = Math.max(x1, c.x[i] + c.r[i]); y0 = Math.min(y0, c.y[i] - c.r[i]); y1 = Math.max(y1, c.y[i] + c.r[i]); }
      const mx = centro !== null ? Math.min(90, L * 0.16) : 26, my = 30;
      const esc = Math.min((L - 2 * mx) / Math.max(x1 - x0, 1), (H - 2 * my) / Math.max(y1 - y0, 1), 1.7);
      const alvo = { esc, dx: L / 2 - ((x0 + x1) / 2) * esc, dy: H / 2 - ((y0 + y1) / 2) * esc };
      e.esc += (alvo.esc - e.esc) * peso; e.dx += (alvo.dx - e.dx) * peso; e.dy += (alvo.dy - e.dy) * peso;
    };
    const X = (i: number) => c.x[i] * e.esc + e.dx, Y = (i: number) => c.y[i] * e.esc + e.dy;
    const R = (i: number) => Math.max(c.r[i] * e.esc, nos[i].t === "e" ? 2.4 : 1.7);
    const curva = (l: Lig, s: number) => {
      const [ax, ay, bx, by] = [X(l.a), Y(l.a), X(l.b), Y(l.b)];
      const d = s % 2 ? 0.13 : -0.13;
      return [ax, ay, (ax + bx) / 2 - (by - ay) * d, (ay + by) / 2 + (bx - ax) * d, bx, by] as const;
    };
    const aceso = (i: number) => (e.foco !== null ? i === e.foco || vizinhos[e.foco].has(i) : e.ramo !== null ? (nos[i].t === "m" ? nos[i].cor === e.ramo : [...vizinhos[i]].some((j) => nos[j].cor === e.ramo)) : true);
    const ligAcesa = (l: Lig) => (e.foco !== null ? l.a === e.foco || l.b === e.foco : e.ramo !== null ? nos[l.b].cor === e.ramo : true);
    const pintar = () => {
      f.setTransform(k, 0, 0, k, 0, 0);
      f.clearRect(0, 0, L, H);
      const destacar = e.foco !== null || e.ramo !== null;
      ligs.forEach((l, s) => {
        const ac = ligAcesa(l);
        const q = Math.sqrt(l.v / maxL);
        f.globalAlpha = ac ? (destacar || nos.length < 80 ? 0.45 + 0.45 * q : 0.17 + 0.6 * q) : 0.05;
        f.strokeStyle = CORES[nos[l.b].cor]; f.lineWidth = 0.6 + q * (nos.length < 80 ? 7 : 5);
        const p = curva(l, s);
        f.beginPath(); f.moveTo(p[0], p[1]); f.quadraticCurveTo(p[2], p[3], p[4], p[5]); f.stroke();
      });
      const ordem = nos.map((_, i) => i).sort((a, b) => c.r[b] - c.r[a]);
      for (const i of ordem) {
        const [x, y, r, ac] = [X(i), Y(i), R(i), aceso(i)];
        const cor = nos[i].t === "e" ? 7 : nos[i].cor;
        if (ac) { f.globalAlpha = 0.5; const s = r * 2.5 + 6; f.drawImage(brilhos[cor], x - s, y - s, s * 2, s * 2); }
        f.globalAlpha = ac ? 1 : 0.16;
        f.fillStyle = nos[i].t === "e" ? BRANCO : CORES[nos[i].cor];
        f.beginPath(); f.arc(x, y, r, 0, 7); f.fill();
        if (i === e.foco || i === centro) { f.strokeStyle = "#fff"; f.lineWidth = 2; f.beginPath(); f.arc(x, y, r + 4, 0, 7); f.stroke(); }
      }
      // Os nomes: os maiores (ou os vizinhos do nó aceso), sem se taparem uns aos outros
      const quais = ordem.filter((i) => (destacar ? aceso(i) : centro !== null || nos[i].t === "e" || c.r[i] * e.esc > 7)).sort((a, b) => Number(b === e.foco || b === centro) - Number(a === e.foco || a === centro) || nos[b].v - nos[a].v);
      const limite = destacar || centro !== null ? (L > 760 ? 34 : 16) : L > 760 ? 24 : 9;
      const postos: [number, number, number, number][] = [];
      // Numa rede pequena, os nomes também não tapam os pontos
      const pontos = nos.length < 80 ? nos.map((_, i) => [X(i), Y(i), R(i)] as const) : [];
      let escritos = 0;
      f.textBaseline = "middle"; f.lineJoin = "round";
      for (const i of quais) {
        if (escritos >= limite) break;
        const forte = i === e.foco || i === centro;
        const t = curto(nos[i].nome, L > 760 ? 30 : 20);
        const tam = forte ? 14 : L > 760 ? 12 : 11;
        f.font = `${forte ? 700 : 600} ${tam}px ${letra}`;
        const w = f.measureText(t).width, r = R(i) + (forte ? 10 : 5);
        const lugares: [number, number][] = [[X(i) + r, Y(i)], [X(i) - r - w, Y(i)], [X(i) - w / 2, Y(i) + r + tam / 2], [X(i) - w / 2, Y(i) - r - tam / 2]];
        for (const [lx, ly] of lugares) {
          const cx: [number, number, number, number] = [lx - 3, ly - tam * 0.62, lx + w + 3, ly + tam * 0.62];
          if (cx[0] < 4 || cx[2] > L - 4 || cx[1] < 4 || cx[3] > H - 4) continue;
          if (postos.some((p) => cx[0] < p[2] && cx[2] > p[0] && cx[1] < p[3] && cx[3] > p[1])) continue;
          if (pontos.some(([px, py, pr], j) => j !== i && Math.hypot(Math.max(cx[0] - px, 0, px - cx[2]), Math.max(cx[1] - py, 0, py - cx[3])) < pr)) continue;
          postos.push(cx); escritos++;
          f.globalAlpha = 0.86; f.strokeStyle = "#0c1320"; f.lineWidth = 4; f.strokeText(t, lx, ly);
          f.globalAlpha = 1; f.fillStyle = nos[i].t === "e" ? "#ffffff" : "#d5deec"; f.fillText(t, lx, ly);
          break;
        }
      }
      f.globalAlpha = 1;
    };
    const mostrar = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, el.width, el.height); ctx.drawImage(fixo, 0, 0); };
    const nPulsos = Math.min(calmo ? 0 : nos.length < 80 ? ligs.length : 90, 90);
    const pulsos = Array.from({ length: nPulsos }, (_, i) => ({ l: (i * 7919) % ligs.length, t: ((i * 131) % 100) / 100, v: 0.0026 + ((i * 37) % 10) / 3600 }));
    if (calmo) { while (c.alfa > 0.004) passo(); }
    // O grosso da arrumação faz-se antes do primeiro desenho; vê-se só o fim, a assentar
    else { const ate = performance.now() + 350; while (c.alfa > 0.16 && performance.now() < ate) passo(); enquadrar(1); }
    if (c.alfa <= 0.004) enquadrar(1);
    let pedido = 0, visivel = false;
    const quadro = () => {
      pedido = 0;
      if (!visivel) return;
      if (c.alfa > 0.004) { const fim = performance.now() + (c.alfa > 0.16 ? 40 : 10); let z = 0; while (c.alfa > 0.004 && (z++ < 3 || c.alfa > 0.16) && performance.now() < fim) passo(); enquadrar(c.alfa > 0.7 ? 1 : 0.16); e.sujo = true; if (c.alfa <= 0.004) enquadrar(1); }
      if (e.sujo) { pintar(); e.sujo = false; }
      mostrar();
      if (nPulsos && !e.parado && c.alfa < 0.5) {
        ctx.setTransform(k, 0, 0, k, 0, 0);
        const seus = e.foco !== null || e.ramo !== null ? ligs.map((_, i) => i).filter((i) => ligAcesa(ligs[i])) : null;
        for (const [i, p] of pulsos.entries()) {
          p.t += p.v; if (p.t > 1) { p.t = 0; p.l = (p.l + 101) % ligs.length; }
          if (seus && (!seus.length || i > seus.length * 4)) continue;
          const s = seus ? seus[p.l % seus.length] : p.l;
          const [ax, ay, mx, my, bx, by] = curva(ligs[s], s);
          const [t, u] = [p.t, 1 - p.t];
          const [x, y] = [u * u * ax + 2 * u * t * mx + t * t * bx, u * u * ay + 2 * u * t * my + t * t * by];
          const cor = nos[ligs[s].b].cor;
          ctx.globalAlpha = Math.min(1, 5 * t, 5 * u);
          ctx.drawImage(brilhos[cor], x - 7, y - 7, 14, 14);
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (c.alfa > 0.004 || (nPulsos && !e.parado)) pedido = requestAnimationFrame(quadro);
    };
    const acordar = () => { if (!pedido) pedido = requestAnimationFrame(quadro); };
    (el as HTMLCanvasElement & { acordar?: () => void }).acordar = acordar;
    e.sujo = true;
    const o = new IntersectionObserver(([x]) => { visivel = x.isIntersecting; if (visivel) acordar(); });
    o.observe(el);
    return () => { o.disconnect(); cancelAnimationFrame(pedido); };
  }, [sim, nos, ligs, vizinhos, maxL, L, H, centro]);
  // Um nó novo aceso, ou o movimento retomado, pede um quadro (com o movimento parado não há nenhum a correr)
  useEffect(() => { (tela.current as (HTMLCanvasElement & { acordar?: () => void }) | null)?.acordar?.(); }, [foco, ramo, parado]);

  const perto = useCallback((ev: React.PointerEvent) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const [px, py, e, c] = [ev.clientX - r.left, ev.clientY - r.top, estado.current, sim.c];
    let [melhor, d] = [-1, ev.pointerType === "mouse" ? 12 : 26];
    for (let i = 0; i < nos.length; i++) { const q = Math.hypot(c.x[i] * e.esc + e.dx - px, c.y[i] * e.esc + e.dy - py) - c.r[i] * e.esc; if (q < d) { d = q; melhor = i; } }
    return melhor < 0 ? null : melhor;
  }, [nos, sim]);
  return (
    <div className="rd-campo" ref={caixa}>
      <canvas ref={tela} style={{ width: L, height: H }} role="img" aria-label={rotulo}
        onPointerMove={(ev) => { if (ev.pointerType === "mouse") onFoco(perto(ev)); }}
        onPointerLeave={(ev) => { if (ev.pointerType === "mouse") onFoco(null); }}
        onClick={(ev) => onEscolher(perto(ev as unknown as React.PointerEvent))} />
      <button type="button" className="rd-parar" onClick={() => setParado(!parado)} data-sem-imagem="">{parado ? "Retomar o movimento" : "Parar o movimento"}</button>
    </div>
  );
}
