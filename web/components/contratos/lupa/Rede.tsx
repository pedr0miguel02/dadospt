"use client";

/**
 * Uma rede de contratos: as entidades públicas a escuro, as empresas com a cor do que vendem, e uma linha por cada par com contratos.
 * As posições vêm de uma simulação de forças (quem partilha ligações fica perto), sempre a mesma para os mesmos dados.
 *
 * Aproxima-se com os botões, com Ctrl e a roda ou com dois dedos; arrasta-se o fundo para andar pela rede e um ponto para o mudar de
 * sítio. Quanto mais perto, mais nomes. O nome e o valor aparecem junto ao cursor, nos pontos e nas linhas.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { euros } from "@/lib/euros";
import { useLargura } from "@/lib/useLargura";

export interface No { k: string | null; nome: string; t: "e" | "m"; n: number; v: number; q: number; cor: number }
export interface Lig { a: number; b: number; n: number; v: number }

const num = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });

/** «Unidade Local de Saúde de Santa Maria, EPE» → «ULS de Santa Maria». */
export function curto(t: string, max = 28): string {
  const s = t.replace(/^Unidade Local de Sa[uú]de/i, "ULS").replace(/^Instituto Portugu[eê]s de Oncologia/i, "IPO").replace(/[,\s-]+(?:S\.?\s?A\.?|E\.?\s?P\.?\s?E\.?|I\.?\s?P\.?|Lda\.?|Unipessoal(?:,?\s*Lda\.?)?|Limitada)\s*$/gi, "").replace(/[,\s-]+(?:S\.?\s?A\.?|Unipessoal)\s*$/gi, "").trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

interface Corpo { x: Float64Array; y: Float64Array; vx: Float64Array; vy: Float64Array; r: Float64Array; alfa: number; preso: number }
function criar(nos: No[], ligs: Lig[], aspeto: number): { c: Corpo; passo: () => void } {
  const n = nos.length;
  const max = Math.max(...nos.map((x) => x.v), 1);
  const c: Corpo = { x: new Float64Array(n), y: new Float64Array(n), vx: new Float64Array(n), vy: new Float64Array(n), r: new Float64Array(n), alfa: 1, preso: -1 };
  const grau = new Array(n).fill(0);
  for (const l of ligs) { grau[l.a]++; grau[l.b]++; }
  const base = n < 80 ? 6 : 3.4;
  for (let i = 0; i < n; i++) {
    const [d, a] = [16 * Math.sqrt(i + 0.5), i * 2.399963];
    c.x[i] = d * Math.cos(a) * Math.sqrt(aspeto); c.y[i] = (d * Math.sin(a)) / Math.sqrt(aspeto);
    c.r[i] = base + Math.sqrt(nos[i].v / max) * (n < 80 ? 22 : 24);
  }
  const carga = n < 80 ? 460 : 170;
  const passo = () => {
    const { x, y, vx, vy, r } = c;
    c.alfa += (0 - c.alfa) * 0.0228;
    const al = c.alfa;
    for (const l of ligs) {
      const { a, b } = l;
      let dx = x[b] + vx[b] - x[a] - vx[a] || 0.01, dy = y[b] + vy[b] - y[a] - vy[a] || 0.01;
      const d = Math.sqrt(dx * dx + dy * dy);
      const f = ((d - (n < 80 ? 80 : 36) - r[a] - r[b]) / d) * al * (1 / Math.min(grau[a], grau[b]));
      dx *= f; dy *= f;
      const p = grau[a] / (grau[a] + grau[b]);
      vx[b] -= dx * p; vy[b] -= dy * p; vx[a] += dx * (1 - p); vy[a] += dy * (1 - p);
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = x[j] - x[i], dy = y[j] - y[i];
      const d2 = dx * dx + dy * dy || 0.01;
      const junto = r[i] + r[j] + 4;
      if (d2 < 160000) { const f = (carga * al) / Math.max(d2, 60); vx[i] -= dx * f; vy[i] -= dy * f; vx[j] += dx * f; vy[j] += dy * f; }
      if (d2 < junto * junto) { const d = Math.sqrt(d2), k = ((junto - d) / d) * 0.32; const m = (r[j] * r[j]) / (r[i] * r[i] + r[j] * r[j]); vx[i] -= dx * k * m; vy[i] -= dy * k * m; vx[j] += dx * k * (1 - m); vy[j] += dy * k * (1 - m); }
    }
    for (let i = 0; i < n; i++) {
      vx[i] -= (x[i] * 0.05 * al) / aspeto; vy[i] -= y[i] * 0.05 * al * aspeto;
      if (i === c.preso) { vx[i] = 0; vy[i] = 0; continue; }
      vx[i] *= 0.6; vy[i] *= 0.6; x[i] += vx[i]; y[i] += vy[i];
    }
  };
  return { c, passo };
}

interface Cores { fundo: string; tinta: string; tinta2: string; linha: string; no: string[] }
function lerCores(el: HTMLElement): Cores {
  const e = getComputedStyle(el), v = (n: string) => e.getPropertyValue(n).trim();
  return { fundo: v("--rd-fundo"), tinta: v("--tinta"), tinta2: v("--tinta-2"), linha: v("--rd-linha"), no: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => v(`--rd-${k}`)) };
}

export function Rede({ nos, ligs, altura, rotulo, foco, fixo = null, onFoco, onEscolher, ramo = null, centro = null }: {
  nos: No[]; ligs: Lig[]; altura: (largura: number) => number; rotulo: string;
  /** O nó aceso (debaixo do cursor ou, sem cursor, o escolhido). */
  foco: number | null;
  /** O nó escolhido: ao mudar, a rede aproxima-se dele e das suas ligações. */
  fixo?: number | null;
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
  const balao = useRef<HTMLDivElement>(null);
  const [limites, setLimites] = useState({ min: true, max: false });
  const largo = L > 760;
  const sim = useMemo(() => criar(nos, ligs, Math.max(0.62, Math.min(L / H, 1.9))), [nos, ligs, largo]); // eslint-disable-line react-hooks/exhaustive-deps
  const maxL = useMemo(() => Math.max(...ligs.map((l) => l.v), 1), [ligs]);
  const vizinhos = useMemo(() => { const m = nos.map(() => new Set<number>()); for (const l of ligs) { m[l.a].add(l.b); m[l.b].add(l.a); } return m; }, [nos, ligs]);
  /** O que o desenho lê a cada imagem: a vista, o que está aceso e o que se está a arrastar. */
  const st = useRef({ k: 1, x: 0, y: 0, base: 1, foco, ramo, linha: null as number | null, livre: false, voo: null as null | { de: number[]; ate: number[]; t0: number } });
  st.current.foco = foco; st.current.ramo = ramo;
  const acordar = useRef<() => void>(() => undefined);
  const voar = useRef<(quais: number[] | null, folga?: number) => void>(() => undefined);
  const aproximar = useRef<(f: number, x?: number, y?: number, anima?: boolean) => void>(() => undefined);

  useEffect(() => {
    const el = tela.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2.5);
    el.width = L * dpr; el.height = H * dpr;
    const letra = getComputedStyle(el).fontFamily;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { c, passo } = sim, e = st.current;
    let cores = lerCores(el);
    const luz = new Float64Array(nos.length).fill(1);
    const caixaDe = (quais: number[]) => {
      let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
      for (const i of quais) { x0 = Math.min(x0, c.x[i] - c.r[i]); x1 = Math.max(x1, c.x[i] + c.r[i]); y0 = Math.min(y0, c.y[i] - c.r[i]); y1 = Math.max(y1, c.y[i] + c.r[i]); }
      return [x0, y0, x1, y1];
    };
    const todos = nos.map((_, i) => i);
    const vistaDe = (quais: number[], folga: number, max: number) => {
      const [x0, y0, x1, y1] = caixaDe(quais), mx = centro !== null ? Math.min(110, L * 0.18) : Math.min(folga, L * 0.14), my = Math.min(folga, 60);
      const k = Math.min((L - 2 * mx) / Math.max(x1 - x0, 1), (H - 2 * my) / Math.max(y1 - y0, 1), max);
      return [k, L / 2 - ((x0 + x1) / 2) * k, H / 2 - ((y0 + y1) / 2) * k];
    };
    const avisar = () => { const n = { min: e.k <= e.base * 1.01, max: e.k >= e.base * 8 * 0.99 }; setLimites((a) => (a.min === n.min && a.max === n.max ? a : n)); };
    const prender = () => {
      const [x0, y0, x1, y1] = caixaDe(todos), f = 60;
      e.x = Math.min(L - f - x0 * e.k, Math.max(f - x1 * e.k, e.x)); e.y = Math.min(H - f - y0 * e.k, Math.max(f - y1 * e.k, e.y));
    };
    const assentar = () => { const v = vistaDe(todos, 30, 1.7); e.base = v[0]; if (!e.livre) [e.k, e.x, e.y] = v; };
    voar.current = (quais, folga = 90) => {
      e.livre = quais !== null;
      const ate = quais ? vistaDe(quais, folga, e.base * 4) : vistaDe(todos, 30, 1.7);
      if (calmo) { [e.k, e.x, e.y] = ate; avisar(); } else e.voo = { de: [e.k, e.x, e.y], ate, t0: performance.now() };
      pedir();
    };
    aproximar.current = (f, x = L / 2, y = H / 2, anima = true) => {
      const de = e.voo?.ate[0] ?? e.k, k = Math.min(e.base * 8, Math.max(e.base, de * f));
      if (k <= e.base * 1.005) { voar.current(null); return; }
      const q = k / e.k, ate = [k, x - (x - e.x) * q, y - (y - e.y) * q];
      e.livre = true;
      if (anima && !calmo) e.voo = { de: [e.k, e.x, e.y], ate, t0: performance.now() }; else { e.voo = null; [e.k, e.x, e.y] = ate; prender(); avisar(); }
      pedir();
    };
    const X = (i: number) => c.x[i] * e.k + e.x, Y = (i: number) => c.y[i] * e.k + e.y;
    // Ao aproximar, os pontos crescem menos do que o espaço entre eles: é isso que os separa
    const R = (i: number) => Math.max(c.r[i] * e.base * (e.k / e.base) ** 0.45, 2.2);
    const curva = (l: Lig, s: number) => {
      const ax = X(l.a), ay = Y(l.a), bx = X(l.b), by = Y(l.b), d = s % 2 ? 0.1 : -0.1;
      return [ax, ay, (ax + bx) / 2 - (by - ay) * d, (ay + by) / 2 + (bx - ax) * d, bx, by] as const;
    };
    const aceso = (i: number) => (e.foco !== null ? i === e.foco || vizinhos[e.foco].has(i) : e.ramo !== null ? (nos[i].t === "m" ? nos[i].cor === e.ramo : [...vizinhos[i]].some((j) => nos[j].cor === e.ramo)) : true);
    const ligAcesa = (l: Lig) => (e.foco !== null ? l.a === e.foco || l.b === e.foco : e.ramo !== null ? nos[l.b].cor === e.ramo : false);
    const ordem = todos.slice().sort((a, b) => c.r[b] - c.r[a]);
    const posto = new Int32Array(nos.length); todos.slice().sort((a, b) => nos[b].v - nos[a].v).forEach((i, k) => { posto[i] = k; });
    const pintar = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, L, H);
      const destacar = e.foco !== null || e.ramo !== null, cresce = (e.k / e.base) ** 0.45;
      for (const forte of [false, true]) ligs.forEach((l, s) => {
        const ac = ligAcesa(l) || s === e.linha;
        if (ac !== forte) return;
        const q = Math.sqrt(l.v / maxL), p = curva(l, s);
        if (Math.max(p[0], p[4]) < -40 || Math.min(p[0], p[4]) > L + 40 || Math.max(p[1], p[5]) < -40 || Math.min(p[1], p[5]) > H + 40) return;
        ctx.globalAlpha = ac ? 0.9 : destacar ? 0.16 : 0.34 + 0.5 * q;
        ctx.strokeStyle = ac ? cores.no[nos[l.b].cor] : cores.linha; ctx.lineWidth = (0.7 + q * (nos.length < 80 ? 6 : 4.5)) * (ac ? 1.15 : 1) * cresce;
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[2], p[3], p[4], p[5]); ctx.stroke();
      });
      let muda = false;
      for (const i of ordem) {
        const alvo = aceso(i) ? 1 : 0.2;
        if (Math.abs(luz[i] - alvo) > 0.01) { luz[i] += (alvo - luz[i]) * (calmo ? 1 : 0.24); muda = true; } else luz[i] = alvo;
        const x = X(i), y = Y(i), r = R(i);
        if (x < -r || y < -r || x > L + r || y > H + r) continue;
        ctx.globalAlpha = 1; ctx.fillStyle = cores.fundo; ctx.beginPath(); ctx.arc(x, y, r + 1.4, 0, 7); ctx.fill();
        ctx.globalAlpha = luz[i]; ctx.fillStyle = nos[i].t === "e" ? cores.no[7] : cores.no[nos[i].cor];
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        if (i === e.foco || i === centro) { ctx.strokeStyle = cores.tinta; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7); ctx.stroke(); }
      }
      // Os nomes: os maiores (ou os vizinhos do nó aceso), sem se taparem uns aos outros; mais, quanto mais perto se está
      const perto = e.k / e.base;
      const quais = ordem.filter((i) => (destacar ? aceso(i) : centro !== null || R(i) > (perto > 2.4 ? 3 : perto > 1.5 ? 5 : 8.5) || posto[i] < 16)).sort((a, b) => Number(b === e.foco || b === centro) - Number(a === e.foco || a === centro) || nos[b].v - nos[a].v);
      const limite = Math.round((destacar || centro !== null ? (L > 760 ? 34 : 16) : L > 760 ? 24 : 10) * Math.min(2.4, perto));
      const postos: [number, number, number, number][] = [];
      const pontos = todos.flatMap((i) => { const x = X(i), y = Y(i), r = R(i); return x < -30 || y < -30 || x > L + 30 || y > H + 30 || (destacar && !aceso(i)) || (r < 5 && nos.length > 80 && perto < 2) ? [] : [[x, y, r, i] as const]; });
      let escritos = 0;
      ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      for (const i of quais) {
        if (escritos >= limite) break;
        const px = X(i), py = Y(i);
        if (px < 0 || py < 0 || px > L || py > H) continue;
        const forte = i === e.foco || i === centro, t = curto(nos[i].nome, L > 760 ? (perto > 2 ? 40 : 28) : 20), tam = forte ? 14.5 : L > 760 ? 12.5 : 11.5;
        ctx.font = `${forte ? 720 : nos[i].t === "e" ? 640 : 520} ${tam}px ${letra}`;
        const w = ctx.measureText(t).width, r = R(i) + (forte ? 9 : 5);
        const lugares: [number, number][] = [[px + r, py], [px - r - w, py], [px - w / 2, py + r + tam / 2], [px - w / 2, py - r - tam / 2]];
        for (const [lx, ly] of lugares) {
          const cx: [number, number, number, number] = [lx - 3, ly - tam * 0.62, lx + w + 3, ly + tam * 0.62];
          if (cx[0] < 4 || cx[2] > L - 4 || cx[1] < 4 || cx[3] > H - 4) continue;
          if (postos.some((p) => cx[0] < p[2] && cx[2] > p[0] && cx[1] < p[3] && cx[3] > p[1])) continue;
          if (pontos.some(([qx, qy, qr, j]) => j !== i && Math.hypot(Math.max(cx[0] - qx, 0, qx - cx[2]), Math.max(cx[1] - qy, 0, qy - cx[3])) < qr)) continue;
          postos.push(cx); escritos++;
          ctx.globalAlpha = 0.92; ctx.strokeStyle = cores.fundo; ctx.lineWidth = 4; ctx.strokeText(t, lx, ly);
          ctx.globalAlpha = 1; ctx.fillStyle = nos[i].t === "e" || forte ? cores.tinta : cores.tinta2; ctx.fillText(t, lx, ly);
          break;
        }
      }
      ctx.globalAlpha = 1;
      return muda;
    };
    if (calmo) { while (c.alfa > 0.004) passo(); assentar(); }
    // O grosso da arrumação faz-se antes do primeiro desenho; vê-se só o fim, a assentar
    else if (c.alfa > 0.5) { const ate = performance.now() + 420; while (c.alfa > 0.12 && performance.now() < ate) passo(); }
    assentar();
    let pedido = 0, visivel = false;
    const quadro = (agora: number) => {
      pedido = 0;
      if (!visivel) return;
      let mais = false;
      if (c.alfa > 0.004) { const fim = performance.now() + 9; let z = 0; while (c.alfa > 0.004 && z++ < 3 && performance.now() < fim) passo(); if (c.preso < 0 || !e.livre) assentar(); mais = true; }
      if (e.voo) {
        const t = Math.min(1, (agora - e.voo.t0) / 520), s = 1 - (1 - t) ** 4, { de, ate } = e.voo, k = de[0] * (ate[0] / de[0]) ** s;
        const q = Math.abs(ate[0] / de[0] - 1) < 0.002 ? s : (k - de[0]) / (ate[0] - de[0]);
        e.k = k; e.x = de[1] + (ate[1] - de[1]) * q; e.y = de[2] + (ate[2] - de[2]) * q;
        if (t >= 1) e.voo = null; else mais = true;
        avisar();
      }
      if (pintar()) mais = true;
      if (mais) pedido = requestAnimationFrame(quadro);
    };
    const pedir = () => { if (!pedido && visivel) pedido = requestAnimationFrame(quadro); };
    acordar.current = pedir;
    const o = new IntersectionObserver(([x]) => { visivel = x.isIntersecting; if (visivel) pedir(); });
    o.observe(el);
    const tema = () => { cores = lerCores(el); pedir(); };
    const mt = new MutationObserver(tema), mq = window.matchMedia("(prefers-color-scheme: dark)");
    mt.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    mq.addEventListener("change", tema);

    // Rato e dedos
    const perto = (px: number, py: number, folga: number) => {
      let [melhor, d] = [-1, folga];
      for (let i = 0; i < nos.length; i++) { const q = Math.hypot(X(i) - px, Y(i) - py) - R(i); if (q < d) { d = q; melhor = i; } }
      return melhor < 0 ? null : melhor;
    };
    const linhaPerto = (px: number, py: number) => {
      let [melhor, d] = [-1, 5];
      ligs.forEach((l, s) => {
        if ((e.foco !== null || e.ramo !== null) && !ligAcesa(l)) return;
        const p = curva(l, s);
        for (let j = 1; j < 16; j++) { const t = j / 16, u = 1 - t, q = Math.hypot(u * u * p[0] + 2 * u * t * p[2] + t * t * p[4] - px, u * u * p[1] + 2 * u * t * p[3] + t * t * p[5] - py); if (q < d) { d = q; melhor = s; } }
      });
      return melhor < 0 ? null : melhor;
    };
    const dizer = (px: number, py: number, i: number | null, s: number | null) => {
      const b = balao.current;
      if (!b) return;
      if (i === null && s === null) { b.removeAttribute("data-visivel"); return; }
      const [a, z] = b.children as unknown as [HTMLElement, HTMLElement];
      if (i !== null) { a.textContent = nos[i].nome; z.textContent = `${nos[i].t === "e" ? "Contratou" : "Recebeu"} ${euros(nos[i].v)} em ${num(nos[i].n)} ${nos[i].n === 1 ? "contrato" : "contratos"}`; }
      else { const l = ligs[s!]; a.textContent = `${curto(nos[l.a].nome, 44)} a ${curto(nos[l.b].nome, 44)}`; z.textContent = `${euros(l.v)} em ${num(l.n)} ${l.n === 1 ? "contrato" : "contratos"}`; }
      b.setAttribute("data-visivel", "");
      const w = b.offsetWidth, h = b.offsetHeight;
      b.style.transform = `translate(${Math.min(L - w - 6, Math.max(6, px - w / 2))}px, ${py < h + 26 ? py + 20 : py - h - 14}px)`;
    };
    const dedos = new Map<number, [number, number]>();
    let gesto: { x: number; y: number; no: number | null; mexeu: boolean; d: number } | null = null;
    const local = (ev: PointerEvent | WheelEvent | MouseEvent): [number, number] => { const r = el.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    const dist = () => { const p = [...dedos.values()]; return p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0; };
    const baixar = (ev: PointerEvent) => {
      if (ev.button) return;
      const p = local(ev); dedos.set(ev.pointerId, p); e.voo = null;
      gesto = { x: p[0], y: p[1], no: dedos.size > 1 ? null : perto(p[0], p[1], ev.pointerType === "mouse" ? 4 : 14), mexeu: dedos.size > 1, d: dist() };
      if (ev.pointerType === "mouse") el.setPointerCapture(ev.pointerId);
    };
    const mexer = (ev: PointerEvent) => {
      const p = local(ev), antes = dedos.get(ev.pointerId);
      if (!antes || !gesto) {
        if (ev.pointerType !== "mouse") return;
        const i = perto(p[0], p[1], 8), s = i === null ? linhaPerto(p[0], p[1]) : null;
        if (i !== e.foco) onFocoRef.current(i);
        if (s !== e.linha) { e.linha = s; pedir(); }
        el.style.cursor = i !== null ? "pointer" : "grab";
        dizer(p[0], p[1], i, s);
        return;
      }
      if (!gesto.mexeu && Math.hypot(p[0] - gesto.x, p[1] - gesto.y) < 5) return;
      if (!gesto.mexeu) { gesto.mexeu = true; if (ev.pointerType !== "mouse") el.setPointerCapture(ev.pointerId); dizer(0, 0, null, null); }
      dedos.set(ev.pointerId, p);
      if (dedos.size > 1) {
        const d = dist(), q = [...dedos.values()];
        e.x += (p[0] - antes[0]) / 2; e.y += (p[1] - antes[1]) / 2;
        if (gesto.d > 0) aproximar.current(d / gesto.d, (q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2, false);
        gesto.d = d;
      } else if (gesto.no !== null && ev.pointerType === "mouse") {
        const i = gesto.no; c.preso = i; e.livre = true; c.x[i] += (p[0] - antes[0]) / e.k; c.y[i] += (p[1] - antes[1]) / e.k; c.alfa = Math.max(c.alfa, 0.16); el.style.cursor = "grabbing";
      } else { e.livre = true; e.x += p[0] - antes[0]; e.y += p[1] - antes[1]; prender(); avisar(); el.style.cursor = "grabbing"; }
      pedir();
    };
    const largar = (ev: PointerEvent) => {
      const era = dedos.delete(ev.pointerId), g = gesto;
      if (!era || !g) return;
      c.preso = -1;
      if (dedos.size) { g.d = dist(); return; }
      gesto = null; el.style.cursor = "grab";
      if (g.mexeu || ev.type !== "pointerup") return;
      const p = local(ev), i = perto(p[0], p[1], ev.pointerType === "mouse" ? 8 : 22);
      if (ev.pointerType !== "mouse") dizer(p[0], p[1], i, null);
      onEscolherRef.current(i);
    };
    const sair = (ev: PointerEvent) => { if (ev.pointerType !== "mouse" || gesto) return; onFocoRef.current(null); e.linha = null; dizer(0, 0, null, null); pedir(); };
    const roda = (ev: WheelEvent) => { if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault(); const [x, y] = local(ev); aproximar.current(Math.exp(-Math.max(-60, Math.min(60, ev.deltaY)) * (Math.abs(ev.deltaY) < 40 ? 0.012 : 0.006)), x, y, false); };
    const duplo = (ev: MouseEvent) => { const [x, y] = local(ev); if (perto(x, y, 8) === null) aproximar.current(2, x, y); };
    // Com a rede toda à vista, o dedo desce a página; aproximada, arrasta a rede
    const toque = (ev: TouchEvent) => { if (ev.touches.length > 1 || e.k > e.base * 1.05) ev.preventDefault(); };
    el.addEventListener("pointerdown", baixar); el.addEventListener("pointermove", mexer); el.addEventListener("pointerup", largar); el.addEventListener("pointercancel", largar); el.addEventListener("pointerleave", sair);
    el.addEventListener("wheel", roda, { passive: false }); el.addEventListener("dblclick", duplo); el.addEventListener("touchmove", toque, { passive: false });
    return () => {
      o.disconnect(); mt.disconnect(); mq.removeEventListener("change", tema); cancelAnimationFrame(pedido);
      el.removeEventListener("pointerdown", baixar); el.removeEventListener("pointermove", mexer); el.removeEventListener("pointerup", largar); el.removeEventListener("pointercancel", largar); el.removeEventListener("pointerleave", sair);
      el.removeEventListener("wheel", roda); el.removeEventListener("dblclick", duplo); el.removeEventListener("touchmove", toque);
    };
  }, [sim, nos, ligs, vizinhos, maxL, L, H, centro]);
  const onFocoRef = useRef(onFoco), onEscolherRef = useRef(onEscolher);
  onFocoRef.current = onFoco; onEscolherRef.current = onEscolher;
  useEffect(() => { acordar.current(); }, [foco, ramo]);
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    if (fixo !== null && fixo < nos.length) voar.current([fixo, ...vizinhos[fixo]]);
  }, [fixo, nos, vizinhos]);
  const tecla = useCallback((e: React.KeyboardEvent) => {
    const f: Record<string, () => void> = { "+": () => aproximar.current(1.6), "-": () => aproximar.current(1 / 1.6), "0": () => voar.current(null) };
    if (f[e.key]) { e.preventDefault(); f[e.key](); }
  }, []);
  return (
    <div className="rd-campo" ref={caixa} data-sem-movimento>
      <canvas ref={tela} style={{ width: L, height: H, touchAction: limites.min ? "pan-y" : "none" }} role="img" aria-label={rotulo} tabIndex={0} onKeyDown={tecla} />
      <div className="rd-balao" ref={balao} role="status"><b /><span /></div>
      <div className="mapa-zoom-botoes rd-zoom" role="group" aria-label="Aproximar ou afastar a rede">
        <button type="button" onClick={() => aproximar.current(1.7)} disabled={limites.max} aria-label="Aproximar"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2.500v11M2.500 8h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
        <button type="button" onClick={() => aproximar.current(1 / 1.7)} disabled={limites.min} aria-label="Afastar"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2.500 8h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
      </div>
      {!limites.min && <button type="button" className="rd-tudo" onClick={() => voar.current(null)}>Ver a rede toda</button>}
    </div>
  );
}
