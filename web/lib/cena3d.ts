"use client";

/**
 * A cena dos gráficos a três dimensões (Relevo3D, Colunas3D e a nuvem 3D): projeção paralela sem ponto de fuga, para as alturas se poderem
 * comparar em qualquer sítio; arrastar na horizontal roda, com balanço ao largar; e só se desenha quando algo muda e está à vista.
 * O chão vai de -1 a 1 nos dois sentidos e a altura de 0 a 1.
 */
import { useEffect, useRef } from "react";

export interface Projecao {
  L: number; A: number;
  /** Um ponto do chão e a altura → píxeis. */
  p: (x: number, y: number, z: number) => [number, number];
  /** Quanto maior, mais perto de quem vê: desenha-se por ordem crescente. */
  fundo: (x: number, y: number) => number;
  roda: number;
  /** Tempo desde que ficou à vista, em segundos (para as entradas). */
  t: number;
  css: (nome: string) => string;
}
export interface Cena { desenhar: (c: CanvasRenderingContext2D, q: Projecao) => void; /** O que está debaixo do ponteiro (para a etiqueta). */ apontar?: (x: number, y: number, q: Projecao, dedo: boolean) => void; tocar?: (x: number, y: number, q: Projecao) => void }

export function useCena3D(cena: Cena, { roda = -0.6, inclina = 0.5, alto = 0.62, escala = 1, margem = 8, limite = Infinity, entrada = 1.8, extremos, justo = false }: { /** Ângulo inicial. */ roda?: number; /** Seno da inclinação: 1 é visto de cima. */ inclina?: number; /** Altura máxima, em parte da escala. */ alto?: number; escala?: number; /** Folga dos lados, para as letras. */ margem?: number; /** Quanto se pode afastar do ângulo inicial. */ limite?: number; entrada?: number; /** Os pontos do desenho, para o pôr a meio da tela em vez de reservar a altura toda. */ extremos?: () => [number, number, number][]; /** Com os pontos dados: enche a tela com eles, sem guardar os cantos do quadrado para as letras. */ justo?: boolean } = {}) {
  const caixa = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), atual = useRef(cena), pontos = useRef(extremos), sujo = useRef(true), acordar = useRef<() => void>(() => {});
  atual.current = cena; pontos.current = extremos;
  useEffect(() => { sujo.current = true; acordar.current(); });
  useEffect(() => {
    const cx = caixa.current, c = tela.current, g = c?.getContext("2d");
    if (!cx || !c || !g) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let L = 0, A = 0, dpr = 1, alvo = roda, r = roda, vel = 0, visivel = false, quadro = 0, t0 = -1, estilo = getComputedStyle(cx), arrasto: { x: number; t: number; andou: number } | null = null, mexeu = false, ultimo: Projecao | null = null;
    const medir = () => { L = cx.clientWidth; A = cx.clientHeight; dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(L * dpr); c.height = Math.round(A * dpr); sujo.current = true; };
    const projecao = (agora: number): Projecao => {
      // Num telemóvel manda a largura: inclina-se mais e as alturas crescem, para aproveitar o ecrã ao alto
      const pe = L < 600, inc = pe ? Math.min(0.66, inclina * 1.22) : inclina, al = pe ? alto * 1.5 : alto, cos = Math.sqrt(1 - inc * inc);
      const s = Math.sin(r), k = Math.cos(r), sobe = al * cos;
      // O tamanho: a largura do chão a rodar e a altura; com os pontos dados, a maior altura que eles ocupam em qualquer ângulo
      const dentro = pontos.current?.(), todos = dentro?.length ? justo ? dentro : [...dentro, [1.12, 1.12, 0], [-1.12, 1.12, 0], [1.12, -1.12, 0], [-1.12, -1.12, 0]] as [number, number, number][] : null;
      const alcance = (a: number): [number, number] => { const sa = Math.sin(a), ka = Math.cos(a); let m = Infinity, M = -Infinity; for (const [x, y, z] of todos!) { const v = (x * sa + y * ka) * inc - z * sobe; if (v < m) m = v; if (v > M) M = v; } return [m, M]; };
      const precisa = todos ? Math.max(...Array.from({ length: 24 }, (_, i) => { const [m, M] = alcance((i / 24) * Math.PI * 2); return M - m; })) : 2.56 * inc + sobe * 0.86;
      const raio = justo && dentro?.length ? Math.max(0.4, ...dentro.map(([x, y]) => Math.hypot(x, y))) : pe ? 1.32 : 1.4;
      const E = Math.min((L / 2 - (pe ? margem * 0.4 : margem)) / raio, (A - 34) / precisa) * escala, meio_ = todos ? alcance(r) : null, cy = meio_ ? A / 2 - ((meio_[0] + meio_[1]) / 2) * E : A / 2 + (sobe * E * 0.86) / 2;
      return { L, A, roda: r, t: quieto ? 99 : t0 < 0 ? 0 : (agora - t0) / 1000, css: (n) => estilo.getPropertyValue(n).trim(), p: (x, y, z) => [L / 2 + (x * k - y * s) * E, cy + ((x * s + y * k) * inc - z * sobe) * E], fundo: (x, y) => x * s + y * k };
    };
    const passo = (agora: number) => {
      quadro = 0;
      if (!visivel) return;
      if (t0 < 0) t0 = agora;
      if (Math.abs(vel) > 0.0002) { alvo += vel; vel *= 0.93; }
      if (Number.isFinite(limite)) { const a = Math.max(roda - limite, Math.min(roda + limite, alvo)); if (a !== alvo) { alvo += (a - alvo) * 0.2; vel *= 0.5; } }
      const falta = alvo - r, anda = Math.abs(falta) > 0.0004;
      if (anda) r += falta * 0.16;
      const entra = !quieto && agora - t0 < entrada * 1000 + 80;
      if (anda || entra || sujo.current) { sujo.current = false; ultimo = projecao(agora); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L, A); atual.current.desenhar(g, ultimo); }
      if (anda || entra || sujo.current || Math.abs(vel) > 0.0002) quadro = requestAnimationFrame(passo);
    };
    acordar.current = () => { if (visivel && !quadro) quadro = requestAnimationFrame(passo); };
    medir();
    const ro = new ResizeObserver(() => { medir(); acordar.current(); }); ro.observe(cx);
    const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; sujo.current = true; acordar.current(); }, { threshold: 0.15 }); io.observe(cx);
    // Roda um pouco com a página, até alguém lhe pegar
    const rolar = () => { if (mexeu || arrasto) return; const b = cx.getBoundingClientRect(); alvo = roda + ((b.top + b.height / 2) / window.innerHeight - 0.5) * 0.5; acordar.current(); };
    if (!quieto) window.addEventListener("scroll", rolar, { passive: true });
    const tema = new MutationObserver(() => { estilo = getComputedStyle(cx); sujo.current = true; acordar.current(); }); tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const onde = (e: PointerEvent): [number, number] => { const b = cx.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const baixo = (e: PointerEvent) => { arrasto = { x: e.clientX, t: performance.now(), andou: 0 }; vel = 0; if (e.pointerType === "mouse") cx.setPointerCapture(e.pointerId); };
    const mover = (e: PointerEvent) => {
      if (arrasto) {
        const dx = e.clientX - arrasto.x; arrasto.andou += Math.abs(dx);
        if (arrasto.andou > 5) { mexeu = true; alvo -= dx * 0.0062; vel = -dx * 0.0014; cx.dataset.arrasta = ""; acordar.current(); }
        arrasto.x = e.clientX; arrasto.t = performance.now();
      } else if (e.pointerType === "mouse" && ultimo) atual.current.apontar?.(...onde(e), ultimo, false);
    };
    const cima = (e: PointerEvent) => {
      const a = arrasto; arrasto = null; delete cx.dataset.arrasta;
      if (!a || !ultimo) return;
      if (performance.now() - a.t > 90) vel = 0;
      if (a.andou < 6) { if (e.pointerType !== "mouse") atual.current.apontar?.(...onde(e), ultimo, true); atual.current.tocar?.(...onde(e), ultimo); }
    };
    const larga = () => { arrasto = null; delete cx.dataset.arrasta; };
    const sair = (e: PointerEvent) => { if (!arrasto && e.pointerType === "mouse" && ultimo) atual.current.apontar?.(-1e4, -1e4, ultimo, false); };
    cx.addEventListener("pointerdown", baixo); cx.addEventListener("pointermove", mover); cx.addEventListener("pointerup", cima); cx.addEventListener("pointercancel", larga); cx.addEventListener("pointerleave", sair);
    return () => { cancelAnimationFrame(quadro); ro.disconnect(); io.disconnect(); tema.disconnect(); window.removeEventListener("scroll", rolar); cx.removeEventListener("pointerdown", baixo); cx.removeEventListener("pointermove", mover); cx.removeEventListener("pointerup", cima); cx.removeEventListener("pointercancel", larga); cx.removeEventListener("pointerleave", sair); };
  }, [roda, inclina, alto, escala, margem, limite, entrada, justo]);
  return { caixa, tela, redesenhar: () => { sujo.current = true; acordar.current(); } };
}

/** Mistura duas cores «#rrggbb»; `t` de 0 a 1. */
export function mistura(a: string, b: string, t: number): string {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16), m = (i: number) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * Math.max(0, Math.min(1, t)));
  return `rgb(${m(0)},${m(1)},${m(2)})`;
}
/** Uma escala de várias cores, de 0 a 1. */
export function rampa(cores: string[], t: number): string {
  const u = Math.max(0, Math.min(0.99999, t)) * (cores.length - 1), i = Math.floor(u);
  return mistura(cores[i], cores[i + 1], u - i);
}
/** Escreve ao centro de um ponto, mas sem sair da tela (e não escreve se tivesse de fugir muito do sítio). */
export function letraDentro(c: CanvasRenderingContext2D, texto: string, x: number, y: number, L: number): void {
  const m = c.measureText(texto).width / 2 + 2, dentro = Math.max(m, Math.min(L - m, x));
  if (Math.abs(dentro - x) < 11) c.fillText(texto, dentro, y);
}
export const suave = (t: number) => { const u = Math.max(0, Math.min(1, t)); return 1 - (1 - u) ** 3; };
