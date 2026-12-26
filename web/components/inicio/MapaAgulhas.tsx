"use client";

/**
 * O país em agulhas: Portugal deitado, em perspetiva, com uma agulha por concelho, tão alta como o valor. Desenhado em canvas
 * para as 308 agulhas subirem e descerem sem saltos quando muda o indicador, de norte para sul. Arrastar na horizontal roda o
 * país; passar por uma agulha mostra o concelho e o valor; carregar abre a página dele. Os valores negativos (concelhos que
 * perdem gente) ficam a coral, com a altura do que perdem.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import type { Geometria } from "@/lib/mapaTerritorio";

interface Agulha { x: number; y: number; codigo: string; nome: string }

const INCLINA = 0.7; // seno da inclinação: 1 seria o mapa visto de cima
const mola = (p: number) => (p >= 1 ? 1 : 1 - Math.exp(-6.4 * p) * Math.cos(5 * p));

export function MapaAgulhas({ geo, valores, dizer, destaque, aoAbrir }: {
  geo: Geometria;
  /** O valor de cada concelho, por código. */
  valores: Map<string, number>;
  dizer: (v: number) => string;
  /** O concelho com a etiqueta sempre à vista (o do valor mais alto). */
  destaque: string;
  aoAbrir: (codigo: string) => void;
}) {
  const tela = useRef<HTMLCanvasElement>(null), caixa = useRef<HTMLDivElement>(null), etiqueta = useRef<HTMLDivElement>(null);
  const [em, setEm] = useState<string | null>(null);
  const estado = useRef({ roda: -0.2, alvo: -0.2, vel: 0, de: new Float32Array(0), para: new Float32Array(0), t0: 0, em: null as string | null, sujo: true });

  const agulhas = useMemo((): Agulha[] => geo.formas.map((f) => {
    // O centro da maior parte do concelho (há concelhos com ilhas)
    let melhor: [number, number, number] = [0, 0, -1];
    for (const parte of f.d.split("M").filter(Boolean)) {
      const p = [...parte.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      if (p.length < 3) continue;
      let a = 0, cx = 0, cy = 0;
      p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length], c = x * v - u * y; a += c; cx += (x + u) * c; cy += (y + v) * c; });
      if (Math.abs(a) > melhor[2]) melhor = [cx / (3 * a), cy / (3 * a), Math.abs(a)];
    }
    return { x: melhor[0], y: melhor[1], codigo: f.codigo, nome: f.nome };
  }), [geo]);
  const chao = useMemo(() => new Path2D(geo.formas.map((f) => f.d).join("")), [geo]);
  const formas = useMemo(() => new Map(geo.formas.map((f) => [f.codigo, new Path2D(f.d)])), [geo]);

  // Os valores novos: as agulhas partem da altura em que estão
  useEffect(() => {
    const e = estado.current, vs = [...valores.values()].map(Math.abs), max = Math.max(...vs, 1e-9);
    const agora = performance.now();
    e.de = Float32Array.from(agulhas, (_, i) => (e.de.length === agulhas.length ? alturaEm(e, i, agulhas[i].y, geo, agora) : 0));
    // (a raiz junta os muito altos aos outros: em «Médicos», Coimbra deixava o resto do país rente ao chão)
    e.para = Float32Array.from(agulhas, (a) => { const v = valores.get(a.codigo); return v === undefined ? 0 : Math.max(0.018, Math.abs(v) / max); });
    e.t0 = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? -1e6 : agora;
    e.sujo = true;
  }, [valores, agulhas, geo]);

  useEffect(() => { estado.current.em = em; estado.current.sujo = true; }, [em]);

  useEffect(() => {
    const c = tela.current, cx = caixa.current;
    if (!c || !cx) return;
    const g = c.getContext("2d");
    if (!g) return;
    const e = estado.current;
    let L = 0, A = 0, quadro = 0, visivel = false, dpr = 1;
    const [vx, vy, vw, vh] = geo.vista;
    const css = () => getComputedStyle(cx);
    let cor = lerCores(css());
    const medir = () => {
      const r = cx.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1); L = r.width; A = r.height;
      c.width = Math.round(L * dpr); c.height = Math.round(A * dpr); e.sujo = true;
    };
    /** A largura ocupada pelas agulhas em cada rotação e o meio dela: com o mapa rodado, as Flores e o Corvo saíam do quadro. */
    const extremos = (r: number) => {
      const co = Math.cos(r), si = Math.sin(r); let de = Infinity, ate = -Infinity;
      for (const a of agulhas) { const x = (a.x - (vx + vw / 2)) * co - (a.y - (vy + vh / 2)) * si; if (x < de) de = x; if (x > ate) ate = x; }
      return [de, ate] as const;
    };
    const maisLargo = Math.max(...[-0.37, -0.2, -0.03].map((r) => { const [de, ate] = extremos(r); return ate - de; }));
    const escala = () => { const [de, ate] = extremos(e.roda); return Math.min((L * 0.91) / Math.max(maisLargo, ate - de), (A * 0.79) / (vh * INCLINA)); };
    const centro = () => { const [de, ate] = extremos(e.roda); return L / 2 - (escala() * (de + ate)) / 2; };
    const altura = () => Math.min(A * 0.168, L * 0.24);
    // A escala e o meio de cada quadro: calculados uma vez, e não por agulha
    let s = 1, meio = 0;
    /** Do mapa para o ecrã. */
    const ponto = (x: number, y: number) => {
      const dx = x - (vx + vw / 2), dy = y - (vy + vh / 2), co = Math.cos(e.roda), si = Math.sin(e.roda);
      return [meio + s * (dx * co - dy * si), A * 0.585 + s * (dx * si + dy * co) * INCLINA] as const;
    };
    const desenhar = (agora: number) => {
      s = escala(); meio = centro();
      const k = s * dpr, co = Math.cos(e.roda), si = Math.sin(e.roda), H = altura();
      const [ox, oy] = ponto(vx + vw / 2, vy + vh / 2);
      const plano = (desce: number) => g.setTransform(k * co, k * si * INCLINA, -k * si, k * co * INCLINA, (ox - (((vx + vw / 2) * co - (vy + vh / 2) * si) * k) / dpr) * dpr, (oy + desce - (((vx + vw / 2) * si + (vy + vh / 2) * co) * INCLINA * k) / dpr) * dpr);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      // A espessura do país: a mesma forma, uns píxeis abaixo
      g.fillStyle = cor.lado;
      for (let d = 11; d > 0; d -= 2.2) { plano(d); g.fill(chao); }
      plano(0); g.fillStyle = cor.chao; g.fill(chao); g.strokeStyle = cor.junta; g.lineWidth = (1 / k) * dpr; g.stroke(chao);
      const aceso = e.em ?? destaque, forma = formas.get(aceso);
      if (forma) { g.fillStyle = cor.aceso; g.fill(forma); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.lineCap = "round";
      const grossura = Math.max(2.2, Math.min(4.8, L / 190));
      const ordem = agulhas.map((a, i) => { const [X, Y] = ponto(a.x, a.y); return { a, i, X, Y, h: alturaEm(e, i, a.y, geo, agora) }; }).sort((a, b) => a.Y - b.Y);
      let rotulo: { X: number; Y: number } | null = null;
      for (const { a, X, Y, h } of ordem) {
        if (h <= 0.001) continue;
        const topo = Y - h * H, v = valores.get(a.codigo) ?? 0, on = a.codigo === aceso;
        const grad = g.createLinearGradient(0, Y, 0, topo - 1);
        const alto = v < 0 ? cor.menos : on ? cor.pino : h > 0.62 ? cor.a3 : h > 0.3 ? cor.a2 : cor.a1;
        grad.addColorStop(0, v < 0 ? cor.menos0 : cor.a0); grad.addColorStop(Math.min(1, 0.55), alto); grad.addColorStop(1, alto);
        g.strokeStyle = grad; g.lineWidth = on ? grossura * 1.5 : grossura;
        g.beginPath(); g.moveTo(X, Y - grossura / 2); g.lineTo(X, topo); g.stroke();
        if (on) rotulo = { X, Y: topo };
      }
      if (etiqueta.current) {
        if (rotulo) {
          const w = etiqueta.current.offsetWidth, x = Math.max(6, Math.min(L - w - 6, rotulo.X - w / 2));
          etiqueta.current.style.transform = `translate(${x}px, ${Math.max(4, rotulo.Y - etiqueta.current.offsetHeight - 14)}px)`; etiqueta.current.style.opacity = "1";
        } else etiqueta.current.style.opacity = "0";
      }
    };
    const passo = (t: number) => {
      quadro = 0;
      if (!visivel) return;
      if (Math.abs(e.vel) > 0.0002) { e.alvo += e.vel; e.vel *= 0.94; }
      const falta = e.alvo - e.roda;
      const anda = Math.abs(falta) > 0.0004;
      if (anda) e.roda += falta * 0.14;
      const sobe = t - e.t0 < 2300;
      if (anda || sobe || e.sujo) { e.sujo = false; desenhar(t); }
      quadro = requestAnimationFrame(passo);
    };
    const acordar = () => { if (visivel && !quadro) quadro = requestAnimationFrame(passo); };
    const ro = new ResizeObserver(() => { medir(); acordar(); });
    ro.observe(cx);
    let primeira = true;
    const io = new IntersectionObserver(([x]) => { visivel = x.isIntersecting; if (visivel && primeira) { primeira = false; if (e.t0 > 0) e.t0 = performance.now(); } acordar(); }, { threshold: 0.12 });
    io.observe(cx);
    // O país roda um pouco com a página
    const rolar = () => { if (arrasto || mexeu) return; const r = cx.getBoundingClientRect(), p = (r.top + r.height / 2) / window.innerHeight; e.alvo = -0.2 + (p - 0.5) * 0.34; };
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!quieto) window.addEventListener("scroll", rolar, { passive: true });
    const tema = new MutationObserver(() => { cor = lerCores(css()); e.sujo = true; });
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    let arrasto: { x: number; t: number; andou: number } | null = null, mexeu = false;
    const perto = (ev: PointerEvent): string | null => {
      const r = cx.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, H = altura();
      let melhor: string | null = null, dm = ev.pointerType === "mouse" ? 13 : 24;
      agulhas.forEach((a, i) => {
        if (!valores.has(a.codigo)) return;
        const [X, Y] = ponto(a.x, a.y), topo = Y - e.para[i] * H;
        const d = Math.hypot(x - X, y < topo ? y - topo : y > Y ? y - Y : 0);
        if (d < dm) { dm = d; melhor = a.codigo; }
      });
      return melhor;
    };
    const baixo = (ev: PointerEvent) => { arrasto = { x: ev.clientX, t: performance.now(), andou: 0 }; e.vel = 0; if (ev.pointerType === "mouse") cx.setPointerCapture(ev.pointerId); else setEm(perto(ev)); };
    const mover = (ev: PointerEvent) => {
      if (arrasto) {
        const dx = ev.clientX - arrasto.x; arrasto.andou += Math.abs(dx);
        if (arrasto.andou > 5) { mexeu = true; e.alvo -= dx * 0.0052; e.vel = -dx * 0.0011; cx.dataset.arrasta = ""; }
        arrasto.x = ev.clientX; arrasto.t = performance.now();
      } else if (ev.pointerType === "mouse") { const p = perto(ev); setEm(p); cx.style.cursor = p ? "pointer" : "grab"; }
    };
    const cima = (ev: PointerEvent) => {
      const a = arrasto; arrasto = null; delete cx.dataset.arrasta;
      if (!a) return;
      if (performance.now() - a.t > 90) e.vel = 0;
      if (a.andou < 6 && ev.pointerType === "mouse") { const p = perto(ev); if (p) aoAbrir(p); }
    };
    const sair = () => { if (!arrasto) setEm(null); };
    cx.addEventListener("pointerdown", baixo); cx.addEventListener("pointermove", mover); cx.addEventListener("pointerup", cima); cx.addEventListener("pointercancel", cima); cx.addEventListener("pointerleave", sair);
    return () => {
      cancelAnimationFrame(quadro); ro.disconnect(); io.disconnect(); tema.disconnect(); window.removeEventListener("scroll", rolar);
      cx.removeEventListener("pointerdown", baixo); cx.removeEventListener("pointermove", mover); cx.removeEventListener("pointerup", cima); cx.removeEventListener("pointercancel", cima); cx.removeEventListener("pointerleave", sair);
    };
  }, [geo, agulhas, chao, formas, valores, destaque, aoAbrir]);

  const alvo = em ?? destaque, nome = agulhas.find((a) => a.codigo === alvo)?.nome, v = valores.get(alvo);
  return (
    <div className="mag" ref={caixa}>
      <canvas ref={tela} aria-hidden="true" />
      <div className="mag-etiqueta" ref={etiqueta} aria-hidden="true">{nome}<b>{v === undefined ? "sem valor" : dizer(v)}</b></div>
    </div>
  );
}

function alturaEm(e: { de: Float32Array; para: Float32Array; t0: number }, i: number, y: number, geo: Geometria, agora: number): number {
  const atraso = ((y - geo.vista[1]) / geo.vista[3]) * 700;
  const p = Math.max(0, (agora - e.t0 - atraso) / 1300);
  return Math.max(0, (e.de[i] ?? 0) + ((e.para[i] ?? 0) - (e.de[i] ?? 0)) * mola(p));
}
function lerCores(s: CSSStyleDeclaration) {
  const v = (n: string) => s.getPropertyValue(n).trim();
  return { chao: v("--mag-chao"), lado: v("--mag-lado"), junta: v("--mag-junta"), aceso: v("--mag-aceso"), a0: v("--mag-a0"), a1: v("--mag-a1"), a2: v("--mag-a2"), a3: v("--mag-a3"), pino: v("--mag-pino"), menos: v("--mag-menos"), menos0: v("--mag-menos0") };
}
